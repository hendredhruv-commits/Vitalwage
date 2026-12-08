import type { PayrollCycle } from '../types/domain';
import type { PayrollComparisonResult } from '../types/engines';

export function calculatePayrollComparison(
  previous: PayrollCycle,
  current: PayrollCycle
): PayrollComparisonResult {
  const prevTotal = Math.max(0, previous.totalLiability);
  const currTotal = Math.max(0, current.totalLiability);
  const diff = currTotal - prevTotal;
  const pct = prevTotal > 0 ? Math.round((diff / prevTotal) * 1000) / 10 : 0;

  const direction: 'increase' | 'decrease' | 'unchanged' =
    diff > 0 ? 'increase' : diff < 0 ? 'decrease' : 'unchanged';

  const unpaidArrearsChange = current.totalArrears - previous.totalArrears;

  let interpretationNotice: string;
  if (direction === 'decrease') {
    if (current.individualReductionsCount === 0 && current.separationsCount > 0) {
      interpretationNotice = `Total payroll decreased by ${Math.abs(pct).toFixed(1)}% due to ${current.separationsCount} workforce separation(s), not individual employee wage reductions.`;
    } else if (current.individualReductionsCount > 0) {
      interpretationNotice = `Total payroll decreased by ${Math.abs(pct).toFixed(1)}%, reflecting ${current.separationsCount} separation(s) and ${current.individualReductionsCount} formally approved salary revision(s) recorded in audit logs.`;
    } else {
      interpretationNotice = `Total payroll decreased by ${Math.abs(pct).toFixed(1)}%. Verify unpaid arrears and headcount changes separately—lower total payroll does not automatically imply individual salary cuts.`;
    }
  } else if (direction === 'increase') {
    interpretationNotice = `Total payroll increased by ${pct.toFixed(1)}%, driven by ${current.newHiresCount} new hire(s) and approved salary increments.`;
  } else {
    interpretationNotice =
      'Total monthly payroll liability remained unchanged compared to the prior cycle.';
  }

  return {
    previousMonthLabel: previous.monthLabel,
    currentMonthLabel: current.monthLabel,
    previousPayroll: prevTotal,
    currentPayroll: currTotal,
    differenceInr: diff,
    percentageChange: pct,
    direction,
    drivers: {
      newHiresCount: current.newHiresCount,
      newHiresImpact: current.newHiresPayrollImpact,
      separationsCount: current.separationsCount,
      separationsImpact: current.separationsPayrollImpact,
      individualIncrementsImpact: current.individualIncrementsImpact,
      individualReductionsCount: current.individualReductionsCount,
      individualReductionsImpact: current.individualReductionsImpact,
      unpaidArrearsChange,
    },
    interpretationNotice,
  };
}
