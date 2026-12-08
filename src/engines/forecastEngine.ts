import type {
  FinancialRecord,
  ForecastMonthProjection,
  ForecastResult,
  ForecastScenarioAssumptions,
  RiskLevel,
} from '../types/domain';
import { clampNonNegative } from '../utils/formatters';

export interface ForecastBaselineInput {
  companyId: string;
  startMonthIndex?: number; // 0 = Jan, default next month from Dec 2026 -> Jan 2027
  startYear?: number;
  financialRecord: FinancialRecord;
  initialReceivablesTotal: number;
  currentEmployees: number;
  currentMonthlyPayroll: number;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getMonthLabel(startMonth: number, startYear: number, offset: number): string {
  const total = startMonth + offset;
  const m = total % 12;
  const y = startYear + Math.floor(total / 12);
  return `${MONTH_NAMES[m]} ${y}`;
}

export function createScenarioPresets(
  companyId: string,
  baseEmployees: number,
  baseMonthlyPayroll: number
): ForecastScenarioAssumptions[] {
  const avgSalary = baseEmployees > 0 ? Math.round(baseMonthlyPayroll / baseEmployees) : 7000;
  const now = new Date().toISOString();

  return [
    {
      scenarioId: 'scenario-realistic',
      companyId,
      name: 'Realistic Baseline',
      presetType: 'realistic',
      isSimulation: true,
      baseEmployeeCount: baseEmployees,
      baseAverageSalary: avgSalary,
      newHiresCount: 0,
      workforceReductionCount: 0,
      salaryIncrementPct: 0,
      salaryReductionPct: 0,
      workforceChangeEffectiveMonth: 2,
      salaryChangeEffectiveMonth: 3,
      recruitmentCostPerHire: 12000,
      trainingAndOnboardingCostPerHire: 8000,
      separationNoticeCostPerEmployee: 14000,
      monthlyRevenueGrowthPct: 1.5,
      revenueLevelShiftPct: 0,
      revenueLevelShiftEffectiveMonth: 1,
      collectionEfficiencyPct: 82,
      customerPaymentDelayMonths: 0,
      rawMaterialCostChangePct: 1.0,
      productionCostChangePct: 0.5,
      adminExpenseChangePct: 0,
      newOrderMonthlyRevenueInr: 0,
      newOrderEffectiveMonth: 2,
      cancelledOrderMonthlyRevenueInr: 0,
      cancelledOrderEffectiveMonth: 2,
      additionalMonthlyCommitmentsInr: 0,
      additionalCommitmentEffectiveMonth: 2,
      createdBy: 'System Preset',
      createdAt: now,
    },
    {
      scenarioId: 'scenario-optimistic',
      companyId,
      name: 'Optimistic Recovery',
      presetType: 'optimistic',
      isSimulation: true,
      baseEmployeeCount: baseEmployees,
      baseAverageSalary: avgSalary,
      newHiresCount: 5,
      workforceReductionCount: 0,
      salaryIncrementPct: 5,
      salaryReductionPct: 0,
      workforceChangeEffectiveMonth: 4,
      salaryChangeEffectiveMonth: 5,
      recruitmentCostPerHire: 10000,
      trainingAndOnboardingCostPerHire: 6000,
      separationNoticeCostPerEmployee: 14000,
      monthlyRevenueGrowthPct: 6.5,
      revenueLevelShiftPct: 0,
      revenueLevelShiftEffectiveMonth: 1,
      collectionEfficiencyPct: 92,
      customerPaymentDelayMonths: 0,
      rawMaterialCostChangePct: -1.5,
      productionCostChangePct: -2.0,
      adminExpenseChangePct: -3.0,
      newOrderMonthlyRevenueInr: 180000,
      newOrderEffectiveMonth: 2,
      cancelledOrderMonthlyRevenueInr: 0,
      cancelledOrderEffectiveMonth: 2,
      additionalMonthlyCommitmentsInr: 0,
      additionalCommitmentEffectiveMonth: 2,
      createdBy: 'System Preset',
      createdAt: now,
    },
    {
      scenarioId: 'scenario-pessimistic',
      companyId,
      name: 'Pessimistic Stress Test',
      presetType: 'pessimistic',
      isSimulation: true,
      baseEmployeeCount: baseEmployees,
      baseAverageSalary: avgSalary,
      newHiresCount: 0,
      workforceReductionCount: 0,
      salaryIncrementPct: 0,
      salaryReductionPct: 0,
      workforceChangeEffectiveMonth: 2,
      salaryChangeEffectiveMonth: 3,
      recruitmentCostPerHire: 12000,
      trainingAndOnboardingCostPerHire: 8000,
      separationNoticeCostPerEmployee: 14000,
      monthlyRevenueGrowthPct: -5.0,
      revenueLevelShiftPct: 0,
      revenueLevelShiftEffectiveMonth: 1,
      collectionEfficiencyPct: 68,
      customerPaymentDelayMonths: 1,
      rawMaterialCostChangePct: 3.5,
      productionCostChangePct: 2.5,
      adminExpenseChangePct: 1.5,
      newOrderMonthlyRevenueInr: 0,
      newOrderEffectiveMonth: 2,
      cancelledOrderMonthlyRevenueInr: 120000,
      cancelledOrderEffectiveMonth: 2,
      additionalMonthlyCommitmentsInr: 45000,
      additionalCommitmentEffectiveMonth: 3,
      createdBy: 'System Preset',
      createdAt: now,
    },
  ];
}

export function runSixMonthForecast(
  baseline: ForecastBaselineInput,
  assumptions: ForecastScenarioAssumptions
): ForecastResult {
  const startMonth = baseline.startMonthIndex ?? 0; // Jan
  const startYear = baseline.startYear ?? 2027;
  const fin = baseline.financialRecord;

  const baseEmployees = Math.max(0, Math.round(assumptions.baseEmployeeCount));
  const baseAvgSalary = clampNonNegative(assumptions.baseAverageSalary);
  const newHires = Math.max(0, Math.round(assumptions.newHiresCount));
  const reductions = Math.max(0, Math.round(assumptions.workforceReductionCount));
  const incPct = clampNonNegative(assumptions.salaryIncrementPct);
  const redPct = Math.min(50, clampNonNegative(assumptions.salaryReductionPct));
  const wfMonth = Math.min(6, Math.max(1, Math.round(assumptions.workforceChangeEffectiveMonth)));
  const salMonth = Math.min(6, Math.max(1, Math.round(assumptions.salaryChangeEffectiveMonth)));

  const revShiftPct = Math.max(-90, Math.min(200, assumptions.revenueLevelShiftPct ?? 0));
  const revShiftMonth = Math.min(
    6,
    Math.max(1, Math.round(assumptions.revenueLevelShiftEffectiveMonth ?? 1))
  );

  let openingCash =
    clampNonNegative(fin.availableCash) + clampNonNegative(fin.segregatedPayrollReserve);
  let receivablesPool = clampNonNegative(baseline.initialReceivablesTotal);

  const months: ForecastMonthProjection[] = [];
  const revenueHistory: number[] = [];

  for (let m = 1; m <= 6; m++) {
    // 1. Revenue projection with growth/decline, one-time level shift & new/cancelled orders
    const growthFactor = Math.pow(1 + assumptions.monthlyRevenueGrowthPct / 100, m);
    const levelShiftFactor = m >= revShiftMonth ? Math.max(0, 1 + revShiftPct / 100) : 1;
    let projectedRevenue = fin.monthlyRevenue * growthFactor * levelShiftFactor;
    if (m >= assumptions.newOrderEffectiveMonth) {
      projectedRevenue += clampNonNegative(assumptions.newOrderMonthlyRevenueInr);
    }
    if (m >= assumptions.cancelledOrderEffectiveMonth) {
      projectedRevenue -= clampNonNegative(assumptions.cancelledOrderMonthlyRevenueInr);
    }
    projectedRevenue = Math.max(0, Math.round(projectedRevenue));
    revenueHistory.push(projectedRevenue);

    // 2. Cash collections (accounting for collection efficiency & customer payment delay)
    const collEff = Math.min(100, Math.max(20, assumptions.collectionEfficiencyPct)) / 100;
    const delay = Math.max(0, Math.min(2, Math.round(assumptions.customerPaymentDelayMonths)));
    const sourceRevenue = m - delay >= 1 ? revenueHistory[m - delay - 1] : fin.monthlyRevenue;
    const currentMonthCollections = sourceRevenue * collEff;
    // Recover a portion of existing receivables pool each month (slower if payment delays exist)
    const priorRecoveryRate = delay === 0 ? 0.35 : delay === 1 ? 0.18 : 0.1;
    const receivablesCollected = receivablesPool * priorRecoveryRate;
    const expectedCashCollections = Math.round(currentMonthCollections + receivablesCollected);

    receivablesPool = Math.max(
      0,
      Math.round(receivablesPool - receivablesCollected + Math.max(0, projectedRevenue - currentMonthCollections))
    );

    // 3. Workforce & Salary (applied ONLY from effective month — never retroactively)
    const effectiveEmployees =
      m >= wfMonth ? Math.max(0, baseEmployees + newHires - reductions) : baseEmployees;

    const salaryMultiplier =
      m >= salMonth ? (1 + incPct / 100) * (1 - redPct / 100) : 1;

    const averageEmployeeSalary = Math.round(baseAvgSalary * salaryMultiplier);
    const totalMonthlyPayroll = Math.round(effectiveEmployees * baseAvgSalary * salaryMultiplier);

    // 4. Separate one-time recruitment/onboarding and separation/notice costs in effective month only
    let oneTimeWorkforceCosts = 0;
    if (m === wfMonth) {
      oneTimeWorkforceCosts =
        newHires *
          (clampNonNegative(assumptions.recruitmentCostPerHire) +
            clampNonNegative(assumptions.trainingAndOnboardingCostPerHire)) +
        reductions * clampNonNegative(assumptions.separationNoticeCostPerEmployee);
    }

    // 5. Operating expenses (payroll kept strictly separate to prevent double counting)
    const rmFactor = Math.pow(1 + assumptions.rawMaterialCostChangePct / 100, m);
    const prodFactor = Math.pow(1 + assumptions.productionCostChangePct / 100, m);
    const adminFactor = Math.pow(1 + assumptions.adminExpenseChangePct / 100, m);

    const rawMaterialExpenses = Math.round(clampNonNegative(fin.rawMaterialCost) * rmFactor);
    const productionExpenses = Math.round(clampNonNegative(fin.productionOverhead) * prodFactor);
    const administrativeExpenses = Math.round(clampNonNegative(fin.adminExpenses) * adminFactor);
    const rentAndUtilities = Math.round(clampNonNegative(fin.rentAndUtilities));
    const loanRepayments = Math.round(clampNonNegative(fin.loanRepayments));
    const otherCommitments = Math.round(
      clampNonNegative(fin.otherCommitments) +
        (m >= assumptions.additionalCommitmentEffectiveMonth
          ? clampNonNegative(assumptions.additionalMonthlyCommitmentsInr)
          : 0)
    );

    const nonPayrollExpenses =
      rawMaterialExpenses +
      productionExpenses +
      administrativeExpenses +
      rentAndUtilities +
      loanRepayments +
      otherCommitments +
      oneTimeWorkforceCosts;

    const totalExpenses = nonPayrollExpenses + totalMonthlyPayroll;
    const operatingSurplusOrDeficit = projectedRevenue - totalExpenses;

    // Available cash before paying this month's payroll
    const cashAvailableForPayroll = openingCash + expectedCashCollections - nonPayrollExpenses;
    const effectiveCashForPayroll = Math.max(0, cashAvailableForPayroll);
    const projectedSalaryFundingGap =
      totalMonthlyPayroll > 0 ? Math.max(0, totalMonthlyPayroll - effectiveCashForPayroll) : 0;
    const payrollCoveragePct =
      totalMonthlyPayroll === 0
        ? 100
        : Math.min(999, Math.round((effectiveCashForPayroll / totalMonthlyPayroll) * 1000) / 10);

    const closingCashBalance = Math.round(
      openingCash + expectedCashCollections - totalExpenses
    );

    let financialRiskLevel: RiskLevel;
    if (projectedSalaryFundingGap > 0 || closingCashBalance < 0) {
      financialRiskLevel = 'RED';
    } else if (payrollCoveragePct < 120 || operatingSurplusOrDeficit < 0) {
      financialRiskLevel = 'AMBER';
    } else {
      financialRiskLevel = 'GREEN';
    }

    months.push({
      monthIndex: m,
      monthLabel: getMonthLabel(startMonth, startYear, m - 1),
      projectedRevenue,
      expectedCashCollections,
      workforceStrength: effectiveEmployees,
      totalMonthlyPayroll,
      averageEmployeeSalary,
      oneTimeWorkforceCosts,
      rawMaterialExpenses,
      productionExpenses,
      administrativeExpenses,
      rentAndUtilities,
      loanRepayments,
      otherCommitments,
      totalExpenses,
      operatingSurplusOrDeficit,
      openingCashBalance: Math.round(openingCash),
      closingCashBalance,
      projectedReceivablesBalance: receivablesPool,
      payrollCoveragePct,
      projectedSalaryFundingGap,
      financialRiskLevel,
    });

    openingCash = closingCashBalance;
  }

  const firstShortageObj = months.find((x) => x.projectedSalaryFundingGap > 0 || x.closingCashBalance < 0);
  const cumulativeOperatingSurplus = months.reduce((s, x) => s + x.operatingSurplusOrDeficit, 0);
  const endingCashBalance = months[months.length - 1]?.closingCashBalance ?? 0;
  const minPayrollCoveragePct = Math.min(...months.map((x) => x.payrollCoveragePct));

  const m1 = months[0];
  const m6 = months[5];
  const revenueChange6mPct =
    fin.monthlyRevenue > 0 ? Math.round(((m6.projectedRevenue - fin.monthlyRevenue) / fin.monthlyRevenue) * 1000) / 10 : 0;
  const expenseChange6mPct =
    m1.totalExpenses > 0 ? Math.round(((m6.totalExpenses - m1.totalExpenses) / m1.totalExpenses) * 1000) / 10 : 0;
  const basePayroll = baseEmployees * baseAvgSalary;
  const payrollChange6mPct =
    basePayroll > 0 ? Math.round(((m6.totalMonthlyPayroll - basePayroll) / basePayroll) * 1000) / 10 : 0;
  const workforceChange6m = m6.workforceStrength - baseEmployees;

  const hasRed = months.some((x) => x.financialRiskLevel === 'RED');
  const hasAmber = months.some((x) => x.financialRiskLevel === 'AMBER');
  const overallRisk: RiskLevel = hasRed ? 'RED' : hasAmber ? 'AMBER' : 'GREEN';

  let trajectory: 'Improving' | 'Stable' | 'Deteriorating';
  if (cumulativeOperatingSurplus > 0 && endingCashBalance >= fin.availableCash) {
    trajectory = 'Improving';
  } else if (endingCashBalance < 0 || cumulativeOperatingSurplus < -250000) {
    trajectory = 'Deteriorating';
  } else {
    trajectory = 'Stable';
  }

  const distressIndicators: string[] = [];
  if (firstShortageObj) {
    distressIndicators.push(
      `Salary funding gap projected starting in Month ${firstShortageObj.monthIndex} (${firstShortageObj.monthLabel}): potential shortfall of ₹${firstShortageObj.projectedSalaryFundingGap.toLocaleString('en-IN')}.`
    );
  }
  if (endingCashBalance < 0) {
    distressIndicators.push(
      `Cash-flow crisis indicator: projected Month 6 closing cash turns negative (₹${endingCashBalance.toLocaleString('en-IN')}).`
    );
  }
  if (cumulativeOperatingSurplus < 0) {
    distressIndicators.push(
      `Financial distress indicator: cumulative 6-month operating deficit of ₹${Math.abs(cumulativeOperatingSurplus).toLocaleString('en-IN')}.`
    );
  }
  if (m6.projectedReceivablesBalance > m6.projectedRevenue * 0.75) {
    distressIndicators.push(
      `Working capital strain: uncollected receivables rise to ₹${m6.projectedReceivablesBalance.toLocaleString('en-IN')} by Month 6.`
    );
  }
  if (distressIndicators.length === 0) {
    distressIndicators.push(
      'Modeled assumptions maintain positive closing cash and >=100% payroll coverage across all six months.'
    );
  }

  return {
    resultId: `res-${assumptions.scenarioId}`,
    companyId: baseline.companyId,
    scenarioId: assumptions.scenarioId,
    scenarioName: assumptions.name,
    presetType: assumptions.presetType,
    months,
    overallRisk,
    trajectory,
    firstShortageMonth: firstShortageObj ? firstShortageObj.monthIndex : null,
    firstShortageLabel: firstShortageObj ? firstShortageObj.monthLabel : null,
    revenueChange6mPct,
    expenseChange6mPct,
    payrollChange6mPct,
    workforceChange6m,
    cumulativeOperatingSurplus,
    endingCashBalance,
    minPayrollCoveragePct,
    distressIndicators,
    computedAt: new Date().toISOString(),
  };
}
