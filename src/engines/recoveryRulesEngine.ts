import type {
  Expense,
  FinancialRecord,
  InventoryItem,
  PayrollCycle,
  ProductionRecord,
  Receivable,
  RecoveryRecommendation,
} from '../types/domain';
import { clampNonNegative } from '../utils/formatters';

export interface RecoveryDiagnosticInput {
  companyId: string;
  financialRecord: FinancialRecord;
  payrollCycle: PayrollCycle;
  receivables: Receivable[];
  expenses: Expense[];
  inventory: InventoryItem[];
  productionRecord: ProductionRecord;
}

export function generateDeterministicRecoveryRecommendations(
  input: RecoveryDiagnosticInput
): RecoveryRecommendation[] {
  const { companyId, receivables, expenses, inventory, productionRecord, financialRecord, payrollCycle } =
    input;
  const now = new Date().toISOString();
  const recs: RecoveryRecommendation[] = [];

  // 1. Overdue receivables
  const overdueList = receivables.filter((r) => r.bucket === 'overdue');
  const overdueTotal = overdueList.reduce((s, r) => s + clampNonNegative(r.amount), 0);
  if (overdueTotal > 0) {
    recs.push({
      recId: 'rec-rule-overdue-inv',
      companyId,
      source: 'rule_engine',
      problem: `${overdueList.length} customer invoice(s) totaling ₹${overdueTotal.toLocaleString('en-IN')} are overdue.`,
      action:
        'Initiate senior-level payment follow-up and structured 7-day settlement schedules with overdue OEM accounts.',
      reason:
        'Collecting overdue receivables is the fastest zero-debt lever to close the immediate payroll funding gap.',
      priority: 'Critical',
      estimatedImpactInr: Math.round(overdueTotal * 0.75),
      suggestedTimeline: '7 days',
      departmentId: 'dept-finance',
      assignedPerson: 'Priya Nair (Finance Manager)',
      status: 'pending',
      createdAt: now,
    });
  }

  // 2. Postponable expenses
  const postponable = expenses.filter((e) => e.isPostponable && e.status === 'due');
  const postponableTotal = postponable.reduce((s, e) => s + clampNonNegative(e.amount), 0);
  if (postponableTotal > 0) {
    recs.push({
      recId: 'rec-rule-postponable-exp',
      companyId,
      source: 'rule_engine',
      problem: `₹${postponableTotal.toLocaleString('en-IN')} in due non-essential expenses can be rescheduled.`,
      action:
        'Defer non-urgent administrative upgrades and non-critical maintenance until payroll coverage exceeds 110%.',
      reason:
        'Preserving immediate cash protects employee salaries without disrupting confirmed customer dispatches.',
      priority: 'High',
      estimatedImpactInr: postponableTotal,
      suggestedTimeline: '5 days',
      departmentId: 'dept-finance',
      assignedPerson: 'Priya Nair (Finance Manager)',
      status: 'pending',
      createdAt: now,
    });
  }

  // 3. Overproduction vs confirmed demand & excess finished goods inventory
  const finishedGoodsValue = inventory
    .filter((i) => i.type === 'finished_goods')
    .reduce((s, i) => s + i.quantityUnits * i.unitCost, 0);
  if (
    productionRecord.currentProductionUnits > productionRecord.confirmedDemandUnits ||
    productionRecord.finishedGoodsInventoryUnits > productionRecord.confirmedDemandUnits * 0.35
  ) {
    const excessUnits = Math.max(
      0,
      productionRecord.currentProductionUnits - productionRecord.confirmedDemandUnits
    );
    const cashRelief = Math.max(
      0,
      Math.min(
        productionRecord.plannedRawMaterialPurchases - productionRecord.supplierCommitmentMinimum,
        excessUnits * productionRecord.rawMaterialCostPerUnit +
          productionRecord.usableFinishedGoodsUnits * productionRecord.rawMaterialCostPerUnit * 0.5
      )
    );
    recs.push({
      recId: 'rec-rule-prod-inventory',
      companyId,
      source: 'rule_engine',
      problem: `Shop floor is producing ${productionRecord.currentProductionUnits.toLocaleString('en-IN')} units against ${productionRecord.confirmedDemandUnits.toLocaleString('en-IN')} confirmed orders while holding ₹${Math.round(finishedGoodsValue).toLocaleString('en-IN')} in finished stock.`,
      action:
        'Switch to the Inventory Utilization Plan for spec-compatible stock and stagger non-contracted raw material procurement.',
      reason:
        'Aligning output to confirmed demand prevents further cash lockup in unsold automotive parts (note: deferred purchases preserve liquidity now and are not permanent cost savings).',
      priority: 'Critical',
      estimatedImpactInr: Math.round(Math.max(cashRelief, 120000)),
      suggestedTimeline: '10 days',
      departmentId: 'dept-production',
      assignedPerson: 'Vikram Deshmukh (Production Manager)',
      status: 'pending',
      createdAt: now,
    });
  }

  // 4. Low revenue / high cost ratio check
  const nonPayrollOps =
    financialRecord.rawMaterialCost +
    financialRecord.productionOverhead +
    financialRecord.adminExpenses +
    financialRecord.rentAndUtilities +
    financialRecord.loanRepayments +
    financialRecord.otherCommitments;
  const totalOutflow = nonPayrollOps + payrollCycle.totalLiability;
  if (totalOutflow > financialRecord.monthlyRevenue) {
    const deficit = totalOutflow - financialRecord.monthlyRevenue;
    recs.push({
      recId: 'rec-rule-margin-review',
      companyId,
      source: 'rule_engine',
      problem: `Monthly operating commitments (₹${totalOutflow.toLocaleString('en-IN')}) exceed billed revenue (₹${financialRecord.monthlyRevenue.toLocaleString('en-IN')}) by ₹${deficit.toLocaleString('en-IN')}.`,
      action:
        'Audit low-margin SKU lines, negotiate 15-day extended credit terms with Tier-1 steel suppliers, and improve machining batch efficiency.',
      reason:
        'Restoring positive monthly operating margin is essential to prevent recurring payroll liquidity crises.',
      priority: 'High',
      estimatedImpactInr: Math.round(Math.min(deficit, financialRecord.productionOverhead * 0.35 + 65000)),
      suggestedTimeline: '21 days',
      departmentId: 'dept-production',
      assignedPerson: 'Vikram Deshmukh (Production Manager)',
      status: 'pending',
      createdAt: now,
    });
  }

  return recs;
}
