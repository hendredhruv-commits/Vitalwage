import type { ForecastScenarioAssumptions } from '../types/domain';
import { formatINR } from '../utils/formatters';

export interface ConsultantInstructionParseResult {
  isResetCommand: boolean;
  presetOverride: 'optimistic' | 'realistic' | 'pessimistic' | null;
  mergeWithCurrent: boolean;
  patch: Partial<ForecastScenarioAssumptions>;
  scenarioLabel: string;
  hasParameterChanges: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Parses Indian & standard currency expressions:
 * - "₹2,50,000", "250000", "2.5 lakh", "3 lakhs", "1.5L", "50k", "1 crore"
 */
export function parseInrAmount(rawNum: string, unit?: string): number {
  const cleaned = rawNum.replace(/,/g, '').trim();
  const base = Number(cleaned);
  if (!Number.isFinite(base) || base < 0) return 0;

  const u = (unit ?? '').toLowerCase().trim();
  if (u === 'crore' || u === 'crores' || u === 'cr') return Math.round(base * 10000000);
  if (u === 'lakh' || u === 'lakhs' || u === 'lac' || u === 'lacs' || u === 'l') {
    return Math.round(base * 100000);
  }
  if (u === 'k' || u === 'thousand') return Math.round(base * 1000);
  return Math.round(base);
}

function extractMonthNear(segment: string, fallbackMonth: number): number {
  const match =
    segment.match(/(?:from|in|starting|start|by|at|effective)\s+month\s*([1-6])\b/i) ??
    segment.match(/\bmonth\s*([1-6])\b/i);
  if (match) {
    return clamp(Number(match[1]), 1, 6);
  }
  const afterMatch = segment.match(/after\s+([1-5])\s+months?\b/i);
  if (afterMatch) {
    return clamp(Number(afterMatch[1]) + 1, 1, 6);
  }
  return fallbackMonth;
}

/**
 * Deterministically extracts financial simulation parameter overrides from a CEO's natural-language prompt.
 * Guarantees accurate parsing even when offline or paired with Gemini structured extraction.
 */
export function parseConsultantInstruction(
  prompt: string,
  baseEmployeeCount: number
): ConsultantInstructionParseResult {
  const text = prompt.trim();
  const lower = text.toLowerCase();

  // 1. Check explicit reset commands
  if (
    /\b(reset|restore|clear|revert)\b/.test(lower) &&
    /\b(all|graph|chart|baseline|current|default|simulation|scenario|back)\b/.test(lower)
  ) {
    return {
      isResetCommand: true,
      presetOverride: 'realistic',
      mergeWithCurrent: false,
      patch: {},
      scenarioLabel: 'Current Baseline',
      hasParameterChanges: true,
    };
  }
  if (/^(reset|reset all|show current graph|current graph|baseline)$/i.test(text)) {
    return {
      isResetCommand: true,
      presetOverride: 'realistic',
      mergeWithCurrent: false,
      patch: {},
      scenarioLabel: 'Current Baseline',
      hasParameterChanges: true,
    };
  }

  // 2. Determine whether user is layering on top of current simulation or asking a standalone scenario
  const mergeWithCurrent =
    /\b(also|additionally|on top of|keep current|plus also|furthermore|now also)\b/i.test(lower);

  // 3. Detect preset mentions
  let presetOverride: 'optimistic' | 'realistic' | 'pessimistic' | null = null;
  if (/\boptimistic\b/i.test(lower)) presetOverride = 'optimistic';
  else if (/\bpessimistic\b|\bworst[\s-]?case\b|\bstress\s+test\b/i.test(lower)) {
    presetOverride = 'pessimistic';
  } else if (/\brealistic\s+(?:baseline|preset|scenario)\b/i.test(lower)) {
    presetOverride = 'realistic';
  }

  const patch: Partial<ForecastScenarioAssumptions> = {};
  const globalMonth = extractMonthNear(lower, 1);

  // 4. Workforce hiring ("hire 10 more employees", "add 15 workers in month 3", "recruit 8 staff")
  const hireMatch =
    text.match(
      /\b(?:hire|hiring|add|recruit|employ|onboard)\s+(?:about\s+)?(\d{1,3})\s*(?:more\s+|new\s+|additional\s+)?(?:employees?|workers?|staff|operators?|people|engineers?|heads?|headcount)\b([^.;,]*)/i
    ) ??
    text.match(
      /\b(?:increase|expand|grow)\s+(?:the\s+)?(?:workforce|headcount|team|staff)\s+by\s+(\d{1,3})\b([^.;,]*)/i
    );
  if (hireMatch) {
    const count = clamp(Number(hireMatch[1]), 0, 200);
    if (count > 0) {
      patch.newHiresCount = count;
      patch.workforceReductionCount = 0;
      patch.workforceChangeEffectiveMonth = extractMonthNear(
        hireMatch[0],
        globalMonth === 1 && !/\bmonth\s*1\b/i.test(lower) ? 2 : globalMonth
      );
    }
  }

  // 5. Workforce reduction ("reduce workforce by 10", "lay off 8 employees", "cut 12 workers")
  const reduceWfMatch =
    text.match(
      /\b(?:lay\s*off|layoff|fire|remove|cut|reduce|downsize|separate)\s+(?:about\s+)?(\d{1,3})\s*(?:employees?|workers?|staff|operators?|people|heads?)\b([^.;,]*)/i
    ) ??
    text.match(
      /\b(?:reduce|cut|downsize|decrease)\s+(?:the\s+)?(?:workforce|headcount|staff|team)\s+by\s+(\d{1,3})(?!\s*%)\b([^.;,]*)/i
    );
  if (reduceWfMatch) {
    const count = clamp(Number(reduceWfMatch[1]), 0, Math.max(0, baseEmployeeCount));
    if (count > 0) {
      patch.workforceReductionCount = count;
      patch.newHiresCount = 0;
      patch.workforceChangeEffectiveMonth = extractMonthNear(
        reduceWfMatch[0],
        globalMonth === 1 && !/\bmonth\s*1\b/i.test(lower) ? 2 : globalMonth
      );
    }
  }

  // 6. Salary increment ("increase salaries by 10%", "10% salary hike", "raise wages by 8%")
  const salIncMatch =
    text.match(
      /\b(?:increase|raise|hike|boost|bump|give)\s+(?:all\s+|employee\s+|staff\s+)?(?:salar(?:y|ies)|wages?|pay|payroll)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*%([^.;,]*)/i
    ) ??
    text.match(
      /\b(\d+(?:\.\d+)?)\s*%\s*(?:salar(?:y|ies)|wage|pay)\s*(?:increment|hike|increase|raise|appraisal|bonus)\b([^.;,]*)/i
    ) ??
    text.match(/\b(?:increment|hike|raise)\s+(?:of\s+)?(\d+(?:\.\d+)?)\s*%([^.;,]*)/i);
  if (salIncMatch) {
    const pct = clamp(Number(salIncMatch[1]), 0, 50);
    if (pct > 0) {
      patch.salaryIncrementPct = pct;
      patch.salaryReductionPct = 0;
      patch.salaryChangeEffectiveMonth = extractMonthNear(
        salIncMatch[0],
        globalMonth === 1 && !/\bmonth\s*1\b/i.test(lower) ? 2 : globalMonth
      );
    }
  }

  // 7. Salary reduction ("reduce salaries by 10%", "10% salary cut", "cut wages 5%")
  const salRedMatch =
    text.match(
      /\b(?:reduce|cut|decrease|lower|trim)\s+(?:all\s+|employee\s+|staff\s+)?(?:salar(?:y|ies)|wages?|pay)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*%([^.;,]*)/i
    ) ??
    text.match(
      /\b(\d+(?:\.\d+)?)\s*%\s*(?:salar(?:y|ies)|wage|pay)\s*(?:cut|reduction|decrease)\b([^.;,]*)/i
    );
  if (salRedMatch) {
    const pct = clamp(Number(salRedMatch[1]), 0, 30);
    if (pct > 0) {
      patch.salaryReductionPct = pct;
      patch.salaryIncrementPct = 0;
      patch.salaryChangeEffectiveMonth = extractMonthNear(
        salRedMatch[0],
        globalMonth === 1 && !/\bmonth\s*1\b/i.test(lower) ? 2 : globalMonth
      );
    }
  }

  // 8. Revenue decline or growth (distinguish monthly compounded rate vs one-time level shift!)
  const revDropMatch =
    text.match(
      /\b(?:revenue|sales|turnover|income)\s+(?:declines?|drops?|falls?|decreases?|shrinks?|dips?|slumps?)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*%([^.;,]*)/i
    ) ??
    text.match(
      /\b(\d+(?:\.\d+)?)\s*%\s*(?:revenue|sales)\s*(?:decline|drop|fall|decrease|dip|loss|slump)\b([^.;,]*)/i
    );
  if (revDropMatch) {
    const pct = Number(revDropMatch[1]);
    const ctx = revDropMatch[0].toLowerCase();
    const isPerMonth = /\b(per\s+month|monthly|every\s+month|each\s+month|\/mo|\/month|mom)\b/i.test(
      ctx
    );
    if (isPerMonth) {
      patch.monthlyRevenueGrowthPct = clamp(-pct, -40, 40);
      patch.revenueLevelShiftPct = 0;
    } else {
      patch.revenueLevelShiftPct = clamp(-pct, -90, 200);
      patch.revenueLevelShiftEffectiveMonth = extractMonthNear(ctx, 1);
      patch.monthlyRevenueGrowthPct = 0;
    }
  }

  const revGrowMatch =
    text.match(
      /\b(?:revenue|sales|turnover|income)\s+(?:grows?|increases?|rises?|jumps?|improves?|expands?|goes\s+up)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*%([^.;,]*)/i
    ) ??
    text.match(
      /\b(\d+(?:\.\d+)?)\s*%\s*(?:monthly\s+)?(?:revenue|sales)\s*(?:growth|increase|rise|jump|boost|gain)\b([^.;,]*)/i
    );
  if (revGrowMatch) {
    const pct = Number(revGrowMatch[1]);
    const ctx = revGrowMatch[0].toLowerCase();
    const isPerMonth = /\b(per\s+month|monthly|every\s+month|each\s+month|\/mo|\/month|mom)\b/i.test(
      ctx
    );
    if (isPerMonth) {
      patch.monthlyRevenueGrowthPct = clamp(pct, -40, 40);
      patch.revenueLevelShiftPct = 0;
    } else {
      patch.revenueLevelShiftPct = clamp(pct, -90, 200);
      patch.revenueLevelShiftEffectiveMonth = extractMonthNear(ctx, 1);
      patch.monthlyRevenueGrowthPct = 0;
    }
  }

  // 9. Collection efficiency ("collection efficiency to 95%", "collections at 70%")
  const collMatch = text.match(
    /\b(?:collection(?:\s+efficiency|\s+rate)?|collections?|receivables?\s+collection)\s*(?:to|at|of|is|reaches?|improves?\s+to|drops?\s+to|=)?\s*(\d{2,3})\s*%/i
  );
  if (collMatch) {
    patch.collectionEfficiencyPct = clamp(Number(collMatch[1]), 25, 100);
  }

  // 10. Customer payment delay ("payment delay of 2 months", "customers delay payments by 1 month")
  const delayMatch =
    text.match(
      /\b(?:payment\s+delay|payments?\s+(?:are\s+)?delayed|customer\s+delay|delay\s+(?:customer\s+)?payments?)\s*(?:by|of|to)?\s*([0-2])\s*months?\b/i
    ) ?? text.match(/\b([0-2])\s*[-\s]?months?\s+(?:customer\s+)?payment\s+delay\b/i);
  if (delayMatch) {
    patch.customerPaymentDelayMonths = clamp(Number(delayMatch[1]), 0, 2);
  } else if (/\b(?:no|zero)\s+payment\s+delay\b/i.test(lower)) {
    patch.customerPaymentDelayMonths = 0;
  }

  // 11. Raw material cost change
  const rmMatch = text.match(
    /\braw\s+materials?\s*(?:costs?|prices?|expenses?)?\s*(rises?|increases?|goes\s+up|up|jumps?|inflates?|drops?|falls?|decreases?|reduces?|down|cuts?)\s*(?:by\s+)?(\d+(?:\.\d+)?)\s*%/i
  );
  if (rmMatch) {
    const dir = /drop|fall|decrease|reduce|down|cut/i.test(rmMatch[1]) ? -1 : 1;
    patch.rawMaterialCostChangePct = clamp(dir * Number(rmMatch[2]), -20, 25);
  }

  // 12. Production overhead cost change
  const prodMatch = text.match(
    /\bproduction\s+(?:costs?|overhead|expenses?)\s*(rises?|increases?|goes\s+up|up|drops?|falls?|decreases?|reduces?|down|cuts?)\s*(?:by\s+)?(\d+(?:\.\d+)?)\s*%/i
  );
  if (prodMatch) {
    const dir = /drop|fall|decrease|reduce|down|cut/i.test(prodMatch[1]) ? -1 : 1;
    patch.productionCostChangePct = clamp(dir * Number(prodMatch[2]), -20, 25);
  }

  // 13. Admin expense change
  const adminMatch = text.match(
    /\b(?:admin|administrative)\s+(?:costs?|overhead|expenses?)\s*(rises?|increases?|goes\s+up|up|drops?|falls?|decreases?|reduces?|down|cuts?)\s*(?:by\s+)?(\d+(?:\.\d+)?)\s*%/i
  );
  if (adminMatch) {
    const dir = /drop|fall|decrease|reduce|down|cut/i.test(adminMatch[1]) ? -1 : 1;
    patch.adminExpenseChangePct = clamp(dir * Number(adminMatch[2]), -20, 25);
  }

  // 14. New monthly order revenue ("new order of ₹2,50,000", "win ₹3 lakh monthly order")
  const newOrderMatch = text.match(
    /\b(?:new|additional|extra|win|won|secure|add)\s+(?:monthly\s+)?orders?\s*(?:worth|of|for)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|k|thousand)?\b([^.;,]*)/i
  );
  if (newOrderMatch) {
    const amount = parseInrAmount(newOrderMatch[1], newOrderMatch[2]);
    if (amount > 0) {
      patch.newOrderMonthlyRevenueInr = amount;
      patch.newOrderEffectiveMonth = extractMonthNear(newOrderMatch[0], 1);
    }
  }

  // 15. Cancelled / lost order ("cancel order of ₹1.5 lakh", "lose ₹2,00,000 order")
  const cancelOrderMatch = text.match(
    /\b(?:cancel(?:led)?|lost|lose|losing)\s+(?:a\s+|an\s+|monthly\s+)?(?:client\s+|customer\s+)?orders?\s*(?:worth|of|for)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|k|thousand)?\b([^.;,]*)/i
  );
  if (cancelOrderMatch) {
    const amount = parseInrAmount(cancelOrderMatch[1], cancelOrderMatch[2]);
    if (amount > 0) {
      patch.cancelledOrderMonthlyRevenueInr = amount;
      patch.cancelledOrderEffectiveMonth = extractMonthNear(cancelOrderMatch[0], 1);
    }
  }

  // 16. Additional monthly commitments / loan EMI
  const commitMatch = text.match(
    /\b(?:extra|additional|new)\s+(?:monthly\s+)?(?:loan|emi|commitment|debt|repayment|expense|lease)\s*(?:of|worth)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|k|thousand)?\b([^.;,]*)/i
  );
  if (commitMatch) {
    const amount = parseInrAmount(commitMatch[1], commitMatch[2]);
    if (amount > 0) {
      patch.additionalMonthlyCommitmentsInr = amount;
      patch.additionalCommitmentEffectiveMonth = extractMonthNear(commitMatch[0], 1);
    }
  }

  const hasParameterChanges = Boolean(presetOverride || Object.keys(patch).length > 0);
  const scenarioLabel = hasParameterChanges
    ? `AI Scenario: ${text.slice(0, 48)}${text.length > 48 ? '...' : ''}`
    : 'Current Baseline';

  return {
    isResetCommand: false,
    presetOverride,
    mergeWithCurrent,
    patch,
    scenarioLabel,
    hasParameterChanges,
  };
}

/**
 * Safely sanitizes and clamps any partial assumptions object returned by Gemini or user input.
 */
export function sanitizeSimulationPatch(
  raw: Partial<ForecastScenarioAssumptions> | undefined,
  baseEmployeeCount: number
): Partial<ForecastScenarioAssumptions> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Partial<ForecastScenarioAssumptions> = {};

  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;

  if (num(raw.newHiresCount) !== null) {
    clean.newHiresCount = Math.round(clamp(raw.newHiresCount!, 0, 200));
  }
  if (num(raw.workforceReductionCount) !== null) {
    clean.workforceReductionCount = Math.round(
      clamp(raw.workforceReductionCount!, 0, Math.max(0, baseEmployeeCount))
    );
  }
  if (num(raw.workforceChangeEffectiveMonth) !== null) {
    clean.workforceChangeEffectiveMonth = Math.round(
      clamp(raw.workforceChangeEffectiveMonth!, 1, 6)
    );
  }
  if (num(raw.salaryIncrementPct) !== null) {
    clean.salaryIncrementPct = clamp(raw.salaryIncrementPct!, 0, 50);
  }
  if (num(raw.salaryReductionPct) !== null) {
    clean.salaryReductionPct = clamp(raw.salaryReductionPct!, 0, 30);
  }
  if (num(raw.salaryChangeEffectiveMonth) !== null) {
    clean.salaryChangeEffectiveMonth = Math.round(clamp(raw.salaryChangeEffectiveMonth!, 1, 6));
  }
  if (num(raw.monthlyRevenueGrowthPct) !== null) {
    clean.monthlyRevenueGrowthPct = clamp(raw.monthlyRevenueGrowthPct!, -40, 40);
  }
  if (num(raw.revenueLevelShiftPct) !== null) {
    clean.revenueLevelShiftPct = clamp(raw.revenueLevelShiftPct!, -90, 200);
  }
  if (num(raw.revenueLevelShiftEffectiveMonth) !== null) {
    clean.revenueLevelShiftEffectiveMonth = Math.round(
      clamp(raw.revenueLevelShiftEffectiveMonth!, 1, 6)
    );
  }
  if (num(raw.collectionEfficiencyPct) !== null) {
    clean.collectionEfficiencyPct = clamp(raw.collectionEfficiencyPct!, 25, 100);
  }
  if (num(raw.customerPaymentDelayMonths) !== null) {
    clean.customerPaymentDelayMonths = Math.round(clamp(raw.customerPaymentDelayMonths!, 0, 2));
  }
  if (num(raw.rawMaterialCostChangePct) !== null) {
    clean.rawMaterialCostChangePct = clamp(raw.rawMaterialCostChangePct!, -20, 25);
  }
  if (num(raw.productionCostChangePct) !== null) {
    clean.productionCostChangePct = clamp(raw.productionCostChangePct!, -20, 25);
  }
  if (num(raw.adminExpenseChangePct) !== null) {
    clean.adminExpenseChangePct = clamp(raw.adminExpenseChangePct!, -20, 25);
  }
  if (num(raw.newOrderMonthlyRevenueInr) !== null) {
    clean.newOrderMonthlyRevenueInr = Math.round(clamp(raw.newOrderMonthlyRevenueInr!, 0, 50000000));
  }
  if (num(raw.newOrderEffectiveMonth) !== null) {
    clean.newOrderEffectiveMonth = Math.round(clamp(raw.newOrderEffectiveMonth!, 1, 6));
  }
  if (num(raw.cancelledOrderMonthlyRevenueInr) !== null) {
    clean.cancelledOrderMonthlyRevenueInr = Math.round(
      clamp(raw.cancelledOrderMonthlyRevenueInr!, 0, 50000000)
    );
  }
  if (num(raw.cancelledOrderEffectiveMonth) !== null) {
    clean.cancelledOrderEffectiveMonth = Math.round(
      clamp(raw.cancelledOrderEffectiveMonth!, 1, 6)
    );
  }
  if (num(raw.additionalMonthlyCommitmentsInr) !== null) {
    clean.additionalMonthlyCommitmentsInr = Math.round(
      clamp(raw.additionalMonthlyCommitmentsInr!, 0, 50000000)
    );
  }
  if (num(raw.additionalCommitmentEffectiveMonth) !== null) {
    clean.additionalCommitmentEffectiveMonth = Math.round(
      clamp(raw.additionalCommitmentEffectiveMonth!, 1, 6)
    );
  }

  return clean;
}

/**
 * Generates human-readable summaries of every assumption changed relative to the Realistic Baseline.
 */
export function describeAppliedChanges(
  baseline: ForecastScenarioAssumptions,
  active: ForecastScenarioAssumptions
): string[] {
  const diffs: string[] = [];

  if (active.newHiresCount !== baseline.newHiresCount && active.newHiresCount > 0) {
    diffs.push(
      `New Hires: +${active.newHiresCount} staff (from Month ${active.workforceChangeEffectiveMonth})`
    );
  }
  if (
    active.workforceReductionCount !== baseline.workforceReductionCount &&
    active.workforceReductionCount > 0
  ) {
    diffs.push(
      `Workforce Reduction: -${active.workforceReductionCount} staff (from Month ${active.workforceChangeEffectiveMonth})`
    );
  }
  if (active.salaryIncrementPct !== baseline.salaryIncrementPct && active.salaryIncrementPct > 0) {
    diffs.push(
      `Salary Increment: +${active.salaryIncrementPct}% (from Month ${active.salaryChangeEffectiveMonth})`
    );
  }
  if (active.salaryReductionPct !== baseline.salaryReductionPct && active.salaryReductionPct > 0) {
    diffs.push(
      `Salary Reduction: -${active.salaryReductionPct}% (from Month ${active.salaryChangeEffectiveMonth})`
    );
  }
  const activeShift = active.revenueLevelShiftPct ?? 0;
  const baseShift = baseline.revenueLevelShiftPct ?? 0;
  if (activeShift !== baseShift) {
    diffs.push(
      `Revenue Level Shift: ${activeShift > 0 ? '+' : ''}${activeShift}% (from Month ${active.revenueLevelShiftEffectiveMonth ?? 1})`
    );
  }
  if (active.monthlyRevenueGrowthPct !== baseline.monthlyRevenueGrowthPct) {
    diffs.push(
      `Monthly Revenue Growth: ${active.monthlyRevenueGrowthPct > 0 ? '+' : ''}${active.monthlyRevenueGrowthPct}%/mo`
    );
  }
  if (active.collectionEfficiencyPct !== baseline.collectionEfficiencyPct) {
    diffs.push(`Collection Efficiency: ${active.collectionEfficiencyPct}%`);
  }
  if (active.customerPaymentDelayMonths !== baseline.customerPaymentDelayMonths) {
    diffs.push(`Customer Payment Delay: ${active.customerPaymentDelayMonths} month(s)`);
  }
  if (active.rawMaterialCostChangePct !== baseline.rawMaterialCostChangePct) {
    diffs.push(
      `Raw Material Cost: ${active.rawMaterialCostChangePct > 0 ? '+' : ''}${active.rawMaterialCostChangePct}%/mo`
    );
  }
  if (active.productionCostChangePct !== baseline.productionCostChangePct) {
    diffs.push(
      `Production Overhead: ${active.productionCostChangePct > 0 ? '+' : ''}${active.productionCostChangePct}%/mo`
    );
  }
  if (active.adminExpenseChangePct !== baseline.adminExpenseChangePct) {
    diffs.push(
      `Admin Expense: ${active.adminExpenseChangePct > 0 ? '+' : ''}${active.adminExpenseChangePct}%/mo`
    );
  }
  if (active.newOrderMonthlyRevenueInr !== baseline.newOrderMonthlyRevenueInr) {
    diffs.push(
      `New Orders: +${formatINR(active.newOrderMonthlyRevenueInr)}/mo (Month ${active.newOrderEffectiveMonth})`
    );
  }
  if (active.cancelledOrderMonthlyRevenueInr !== baseline.cancelledOrderMonthlyRevenueInr) {
    diffs.push(
      `Cancelled Orders: -${formatINR(active.cancelledOrderMonthlyRevenueInr)}/mo (Month ${active.cancelledOrderEffectiveMonth})`
    );
  }
  if (active.additionalMonthlyCommitmentsInr !== baseline.additionalMonthlyCommitmentsInr) {
    diffs.push(
      `Extra Commitments: +${formatINR(active.additionalMonthlyCommitmentsInr)}/mo (Month ${active.additionalCommitmentEffectiveMonth})`
    );
  }

  return diffs;
}
