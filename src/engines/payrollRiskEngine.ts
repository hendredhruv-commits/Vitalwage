import type { FinancialRecord, PayrollAlert, PayrollCycle, Receivable, RiskLevel } from '../types/domain';
import type { PayrollRiskHorizonResult } from '../types/engines';
import { clampNonNegative } from '../utils/formatters';

export interface PayrollRiskEngineInput {
  companyId: string;
  payrollCycle: PayrollCycle;
  financialRecord: FinancialRecord;
  receivables: Receivable[];
  previousDelayCount: number;
}

export function evaluatePayrollRiskHorizons(
  input: PayrollRiskEngineInput
): PayrollRiskHorizonResult[] {
  const { payrollCycle, financialRecord, receivables, previousDelayCount } = input;
  const payrollReq = clampNonNegative(payrollCycle.totalLiability);
  const cashNow =
    clampNonNegative(financialRecord.availableCash) +
    clampNonNegative(financialRecord.segregatedPayrollReserve);

  const expectedReceivables = receivables
    .filter((r) => r.bucket === 'expected')
    .reduce((sum, r) => sum + clampNonNegative(r.amount), 0);

  const overdueReceivables = receivables
    .filter((r) => r.bucket === 'overdue')
    .reduce((sum, r) => sum + clampNonNegative(r.amount), 0);

  const essentialOutflows =
    clampNonNegative(financialRecord.essentialOpEx) +
    clampNonNegative(financialRecord.otherCommitments);

  // Deterministic liquidity trajectory before payday:
  // 30d: includes high-confidence expected inflows minus partial monthly essentials
  // 15d: reflects mid-month vendor/utility bills + realistic 60% collection realization
  // 7d: conservative near-payday cash position (cash + 25% expected near-term clearings - full essentials)
  const horizons: Array<{
    days: 30 | 15 | 7;
    collectionFactor: number;
    outflowFactor: number;
  }> = [
    { days: 30, collectionFactor: 1.0, outflowFactor: 0.45 },
    { days: 15, collectionFactor: 0.65, outflowFactor: 0.75 },
    { days: 7, collectionFactor: 0.2, outflowFactor: 1.0 },
  ];

  return horizons.map((h) => {
    const projectedInflow = expectedReceivables * h.collectionFactor;
    const projectedOutflow = essentialOutflows * h.outflowFactor;
    const projectedFunds = Math.max(0, Math.round(cashNow + projectedInflow - projectedOutflow));
    const shortage = Math.max(0, payrollReq - projectedFunds);
    const coveragePct =
      payrollReq === 0 ? 100 : Math.round((projectedFunds / payrollReq) * 1000) / 10;

    let riskLevel: RiskLevel;
    if (shortage > 0) {
      riskLevel = 'RED';
    } else if (coveragePct < 115 || (overdueReceivables > payrollReq * 0.2 && h.days <= 15)) {
      riskLevel = 'AMBER';
    } else {
      riskLevel = 'GREEN';
    }

    let mainReason: string;
    let recommendedAction: string;

    if (riskLevel === 'RED') {
      mainReason =
        overdueReceivables > 0
          ? `Projected cash falls ₹${shortage.toLocaleString('en-IN')} short of payroll with ₹${overdueReceivables.toLocaleString('en-IN')} locked in overdue customer invoices.`
          : `Essential operating commitments reduce projected liquidity ₹${shortage.toLocaleString('en-IN')} below monthly payroll liability.`;
      recommendedAction =
        'Escalate overdue receivable collections immediately, defer non-essential raw material orders, and lock a segregated payroll cash reserve.';
    } else if (riskLevel === 'AMBER') {
      mainReason =
        previousDelayCount > 0
          ? `Thin liquidity margin (${coveragePct.toFixed(1)}% coverage) combined with ${previousDelayCount} prior delayed cycle(s) and overdue receivables.`
          : `Coverage margin (${coveragePct.toFixed(1)}%) depends heavily on timely realization of expected customer receivables.`;
      recommendedAction =
        'Confirm exact settlement dates on expected invoices and hold discretionary administrative outlays until payroll funds are ring-fenced.';
    } else {
      mainReason = `Projected liquidity provides ${coveragePct.toFixed(1)}% coverage for upcoming payroll obligations at the ${h.days}-day horizon.`;
      recommendedAction =
        'Maintain weekly receivable tracking and ring-fence payroll funds 10 days before disbursement.';
    }

    return {
      horizonDays: h.days,
      salaryPaymentDate: payrollCycle.paydayDate,
      payrollRequirement: payrollReq,
      projectedAvailableFunds: projectedFunds,
      potentialShortage: shortage,
      coveragePct,
      riskLevel,
      mainReason,
      recommendedAction,
    };
  });
}

export function buildPayrollAlertsFromHorizons(
  companyId: string,
  payrollId: string,
  horizons: PayrollRiskHorizonResult[]
): PayrollAlert[] {
  const now = new Date().toISOString();
  return horizons.map((h) => ({
    alertId: `alert-${payrollId}-${h.horizonDays}d`,
    companyId,
    payrollId,
    horizonDays: h.horizonDays,
    riskLevel: h.riskLevel,
    salaryPaymentDate: h.salaryPaymentDate,
    daysRemaining: h.horizonDays,
    payrollRequirement: h.payrollRequirement,
    projectedAvailableFunds: h.projectedAvailableFunds,
    potentialShortage: h.potentialShortage,
    mainReason: h.mainReason,
    recommendedAction: h.recommendedAction,
    createdAt: now,
  }));
}
