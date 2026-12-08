import type { RiskLevel } from './domain';

export interface SalaryProtectionInput {
  totalMonthlyPayroll: number;
  availableCash: number;
  segregatedPayrollReserve: number;
  plannedPayrollReserve: number;
  essentialOperationalExpenses: number;
  otherCommittedObligations: number;
  collectedReceivables: number;
  expectedReceivables: number;
  overdueReceivables: number;
  uncertainReceivables: number;
  upcomingSalaryDate: string;
}

export interface SalaryProtectionResult {
  totalMonthlyPayroll: number;
  immediateLiquidCash: number; // availableCash + segregatedPayrollReserve
  totalEssentialCommitments: number;
  availableFundsForPayroll: number; // immediateLiquidCash - commitments (can be negative before clamping display)
  effectiveAllocatedPayrollFunds: number; // Math.max(0, availableFundsForPayroll)
  salaryFundingGap: number; // Math.max(0, payroll - effectiveAllocatedPayrollFunds)
  surplusAfterPayroll: number; // Math.max(0, availableFundsForPayroll - payroll)
  payrollCoveragePct: number;
  projectedWithExpectedReceivables: number;
  gapEvenWithExpectedReceivables: number;
  receivableBreakdown: {
    collected: number;
    expected: number;
    overdue: number;
    uncertain: number;
  };
  plannedReserveNote: string;
  riskLevel: RiskLevel;
  riskHeadline: string;
  riskSummary: string;
}

export interface PayrollComparisonResult {
  previousMonthLabel: string;
  currentMonthLabel: string;
  previousPayroll: number;
  currentPayroll: number;
  differenceInr: number;
  percentageChange: number;
  direction: 'increase' | 'decrease' | 'unchanged';
  drivers: {
    newHiresCount: number;
    newHiresImpact: number;
    separationsCount: number;
    separationsImpact: number;
    individualIncrementsImpact: number;
    individualReductionsCount: number;
    individualReductionsImpact: number;
    unpaidArrearsChange: number;
  };
  interpretationNotice: string;
}

export interface ProductionScenarioInput {
  capacityUnits: number;
  confirmedDemandUnits: number;
  currentProductionUnits: number;
  finishedGoodsInventoryUnits: number;
  usableFinishedGoodsUnits: number;
  rawMaterialInventoryValue: number;
  rawMaterialCostPerUnit: number;
  productionOverheadPerUnit: number;
  sellingPricePerUnit: number;
  plannedRawMaterialPurchases: number;
  supplierCommitmentMinimum: number;
  monthlyPayroll: number;
  availableCash: number;
  essentialNonProductionCommitments: number;
}

export interface ProductionScenarioOutcome {
  id: 'current' | 'demand_based' | 'inventory_utilization' | 'cost_control';
  name: string;
  description: string;
  plannedProductionUnits: number;
  inventoryUtilizedUnits: number;
  requiredRawMaterialsValue: number;
  additionalRawMaterialPurchases: number;
  deferredPurchaseAmount: number;
  expectedProductionCosts: number;
  expectedRevenue: number;
  totalCashRequiredBeforePayroll: number;
  projectedCashLeftForPayroll: number;
  payrollCoveragePct: number;
  payrollFundingImpactVsCurrent: number;
  feasibilityWarnings: string[];
  riskLevel: RiskLevel;
}

export interface PayrollRiskHorizonResult {
  horizonDays: 30 | 15 | 7;
  salaryPaymentDate: string;
  payrollRequirement: number;
  projectedAvailableFunds: number;
  potentialShortage: number;
  coveragePct: number;
  riskLevel: RiskLevel;
  mainReason: string;
  recommendedAction: string;
}
