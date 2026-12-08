import type { RiskLevel } from '../types/domain';
import type { SalaryProtectionInput, SalaryProtectionResult } from '../types/engines';
import { clampNonNegative } from '../utils/formatters';

export function calculateSalaryProtection(input: SalaryProtectionInput): SalaryProtectionResult {
  const payroll = clampNonNegative(input.totalMonthlyPayroll);
  const availableCash = clampNonNegative(input.availableCash);
  const segregatedReserve = clampNonNegative(input.segregatedPayrollReserve);
  const plannedReserve = clampNonNegative(input.plannedPayrollReserve);
  const essentialOpEx = clampNonNegative(input.essentialOperationalExpenses);
  const otherCommitments = clampNonNegative(input.otherCommittedObligations);

  const collected = clampNonNegative(input.collectedReceivables);
  const expected = clampNonNegative(input.expectedReceivables);
  const overdue = clampNonNegative(input.overdueReceivables);
  const uncertain = clampNonNegative(input.uncertainReceivables);

  // Only actual available cash + genuinely segregated cash reserve counts as liquid cash.
  // Planned payroll reserve and uncollected receivables are NEVER auto-counted as cash on hand.
  const immediateLiquidCash = availableCash + segregatedReserve;
  const totalEssentialCommitments = essentialOpEx + otherCommitments;
  const availableFundsForPayroll = immediateLiquidCash - totalEssentialCommitments;
  const effectiveAllocatedPayrollFunds = Math.max(0, availableFundsForPayroll);

  const salaryFundingGap = payroll > 0 ? Math.max(0, payroll - effectiveAllocatedPayrollFunds) : 0;
  const surplusAfterPayroll = Math.max(0, availableFundsForPayroll - payroll);

  const payrollCoveragePct =
    payroll === 0 ? 100 : Math.min(999, Math.round((effectiveAllocatedPayrollFunds / payroll) * 1000) / 10);

  const projectedWithExpectedReceivables = effectiveAllocatedPayrollFunds + expected;
  const gapEvenWithExpectedReceivables =
    payroll > 0 ? Math.max(0, payroll - projectedWithExpectedReceivables) : 0;

  let riskLevel: RiskLevel;
  let riskHeadline: string;
  let riskSummary: string;

  if (payroll === 0) {
    riskLevel = 'GREEN';
    riskHeadline = 'No Active Payroll Obligation';
    riskSummary = 'Monthly payroll liability is ₹0. Verify payroll cycle records before disbursement.';
  } else if (availableFundsForPayroll >= payroll) {
    riskLevel = 'GREEN';
    riskHeadline = 'Salary Obligations Covered';
    riskSummary = `Available liquid funds cover ${payrollCoveragePct.toFixed(1)}% of upcoming payroll without relying on uncollected receivables.`;
  } else if (
    effectiveAllocatedPayrollFunds >= payroll * 0.85 ||
    (effectiveAllocatedPayrollFunds >= payroll * 0.75 && projectedWithExpectedReceivables >= payroll)
  ) {
    riskLevel = 'AMBER';
    riskHeadline = 'Salary Funding at Risk — Dependent on Collections';
    riskSummary = `Cash on hand leaves a gap of ₹${Math.round(salaryFundingGap).toLocaleString('en-IN')}. Timely customer collections before ${input.upcomingSalaryDate || 'payday'} are critical.`;
  } else {
    riskLevel = 'RED';
    riskHeadline = 'Critical Salary Funding Shortage Detected';
    riskSummary =
      availableFundsForPayroll < 0
        ? `Essential expenses and commitments exceed immediate cash by ₹${Math.round(Math.abs(availableFundsForPayroll)).toLocaleString('en-IN')}, leaving zero verified cash for payroll.`
        : `Projected available funds cover only ${payrollCoveragePct.toFixed(1)}% of monthly payroll, creating a potential funding gap of ₹${Math.round(salaryFundingGap).toLocaleString('en-IN')}.`;
  }

  const plannedReserveNote =
    plannedReserve > 0
      ? `Planned payroll reserve of ₹${Math.round(plannedReserve).toLocaleString('en-IN')} is tracked as a target only and excluded from liquid cash until physically segregated.`
      : 'No unsegregated planned payroll reserve recorded.';

  return {
    totalMonthlyPayroll: payroll,
    immediateLiquidCash,
    totalEssentialCommitments,
    availableFundsForPayroll,
    effectiveAllocatedPayrollFunds,
    salaryFundingGap,
    surplusAfterPayroll,
    payrollCoveragePct,
    projectedWithExpectedReceivables,
    gapEvenWithExpectedReceivables,
    receivableBreakdown: {
      collected,
      expected,
      overdue,
      uncertain,
    },
    plannedReserveNote,
    riskLevel,
    riskHeadline,
    riskSummary,
  };
}
