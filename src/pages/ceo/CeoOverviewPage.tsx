import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { useCompanyData } from '../../context/CompanyDataContext';
import {
  KpiCard,
  NoticeBanner,
  RiskIndicator,
  SectionHeader,
} from '../../components/common/UiPrimitives';
import { formatINR, formatINRCompact, formatPct } from '../../utils/formatters';

export function CeoOverviewPage() {
  const {
    dataset,
    currentPayroll,
    salaryProtection,
    payrollComparison,
    payrollRiskHorizons,
  } = useCompanyData();

  const fin = dataset.financialRecord;
  const nonPayrollExpenses =
    fin.rawMaterialCost +
    fin.productionOverhead +
    fin.adminExpenses +
    fin.rentAndUtilities +
    fin.loanRepayments +
    fin.otherCommitments;
  const totalMonthlyExpenses = nonPayrollExpenses + currentPayroll.totalLiability;
  const operatingSurplus = fin.monthlyRevenue - totalMonthlyExpenses;
  const openReceivables = dataset.receivables
    .filter((r) => r.bucket !== 'collected')
    .reduce((s, r) => s + r.amount, 0);

  const payrollCompletionPct =
    currentPayroll.totalLiability > 0
      ? (currentPayroll.totalPaid / currentPayroll.totalLiability) * 100
      : 100;

  const deptChartData = dataset.departments.map((d) => ({
    name: d.name.split(' ')[0],
    Paid: d.monthlyPayrollPaid,
    Pending: d.monthlyPayrollPending,
    Arrears: d.salaryArrears,
  }));

  const escalatedGrievances = dataset.grievances.filter((g) => g.escalatedToCeo && g.status !== 'resolved');

  return (
    <div className="space-y-6">
      <SectionHeader
        title="CEO Executive Overview"
        description={`${dataset.company.name} · ${currentPayroll.monthLabel} · Company-wide liquidity, payroll protection, and operational summary`}
        actions={
          <>
            <Link
              to="/ceo/salary-protection"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold whitespace-nowrap"
            >
              <span>Salary Protection</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/ceo/what-if"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1B30] text-sm font-medium whitespace-nowrap"
            >
              What-If Simulator
            </Link>
          </>
        }
      />

      <NoticeBanner
        tone={
          salaryProtection.riskLevel === 'RED'
            ? 'critical'
            : salaryProtection.riskLevel === 'AMBER'
            ? 'warning'
            : 'positive'
        }
        title={`Salary Protection Status: ${salaryProtection.riskLevel} — ${salaryProtection.riskHeadline}`}
        message={salaryProtection.riskSummary}
      />

      {/* Financial Overview KPIs */}
      <div>
        <h2 className="font-display text-sm font-semibold text-slate-600 dark:text-slate-400 mb-3">
          Financial Position
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Monthly Revenue"
            value={formatINR(fin.monthlyRevenue)}
            subtext={`Cash collected: ${formatINR(fin.actualCashCollected)}`}
          />
          <KpiCard
            label="Available Cash"
            value={formatINR(fin.availableCash)}
            subtext={`Segregated reserve: ${formatINR(fin.segregatedPayrollReserve)}`}
            tone={fin.availableCash < currentPayroll.totalLiability ? 'warning' : 'positive'}
          />
          <KpiCard
            label="Open Customer Receivables"
            value={formatINR(openReceivables)}
            subtext="Excludes collected; not auto-counted as cash"
          />
          <KpiCard
            label="Operating Surplus / Deficit"
            value={formatINR(operatingSurplus)}
            subtext={`Total expenses (incl. payroll): ${formatINRCompact(totalMonthlyExpenses)}`}
            tone={operatingSurplus >= 0 ? 'positive' : 'critical'}
          />
        </div>
      </div>

      {/* Employee & Salary Overview KPIs */}
      <div>
        <h2 className="font-display text-sm font-semibold text-slate-600 dark:text-slate-400 mb-3">
          Workforce & Salary Obligations
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Monthly Payroll Liability"
            value={formatINR(currentPayroll.totalLiability)}
            subtext={`${currentPayroll.employeeCount} employees · Payday: ${currentPayroll.paydayDate}`}
          />
          <KpiCard
            label="Salary Paid / Pending"
            value={formatINR(currentPayroll.totalPaid)}
            subtext={`Pending: ${formatINR(currentPayroll.totalPending)} (${formatPct(payrollCompletionPct)} completed)`}
            tone={payrollCompletionPct < 80 ? 'warning' : 'positive'}
          />
          <KpiCard
            label="Salary Funding Gap"
            value={formatINR(salaryProtection.salaryFundingGap)}
            subtext={`Immediate coverage: ${formatPct(salaryProtection.payrollCoveragePct)}`}
            tone={
              salaryProtection.riskLevel === 'RED'
                ? 'critical'
                : salaryProtection.riskLevel === 'AMBER'
                ? 'warning'
                : 'positive'
            }
          />
          <KpiCard
            label="Delayed Employees & Arrears"
            value={`${currentPayroll.affectedDelayedCount} Workers`}
            subtext={`Outstanding arrears: ${formatINR(currentPayroll.totalArrears)}`}
            tone={currentPayroll.affectedDelayedCount > 0 ? 'warning' : 'positive'}
          />
        </div>
      </div>

      {/* MoM Payroll Comparison + Department Progress Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Monthly Payroll Comparison
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {payrollComparison.previousMonthLabel} vs {payrollComparison.currentMonthLabel}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Previous Month</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {formatINR(payrollComparison.previousPayroll)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Current Month</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {formatINR(payrollComparison.currentPayroll)}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Net Payroll Change</span>
              <span className="font-mono font-semibold tabular-nums">
                {payrollComparison.differenceInr >= 0 ? '+' : ''}
                {formatINR(payrollComparison.differenceInr)} ({payrollComparison.percentageChange}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Workforce Separations</span>
              <span className="font-mono tabular-nums">
                {payrollComparison.drivers.separationsCount} ({formatINR(payrollComparison.drivers.separationsImpact)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">New Employee Additions</span>
              <span className="font-mono tabular-nums">
                {payrollComparison.drivers.newHiresCount} ({formatINR(payrollComparison.drivers.newHiresImpact)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Individual Salary Reductions</span>
              <span className="font-mono tabular-nums">
                {payrollComparison.drivers.individualReductionsCount} ({formatINR(payrollComparison.drivers.individualReductionsImpact)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Individual Salary Increments</span>
              <span className="font-mono tabular-nums">
                {formatINR(payrollComparison.drivers.individualIncrementsImpact)}
              </span>
            </div>
          </div>

          <p className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {payrollComparison.interpretationNotice}
          </p>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Department-Wise Salary Payment Progress
            </h2>
            <Link
              to="/ceo/employee-salaries"
              className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] hover:underline"
            >
              Inspect Records →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                  tick={{ fontSize: 11 }}
                  stroke="#64748b"
                />
                <Tooltip formatter={(value) => formatINR(Number(value))} />
                <Bar dataKey="Paid" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pending" fill="#D97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Arrears" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 30/15/7-Day Risk Preview + Escalated Grievances */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Pre-Payday Risk Horizons (30 / 15 / 7 Days)
            </h2>
            <Link
              to="/ceo/risk-alerts"
              className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] hover:underline"
            >
              Full Alert Engine →
            </Link>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {payrollRiskHorizons.map((h) => (
              <div key={h.horizonDays} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {h.horizonDays} Days Before Payday
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Projected Funds: <span className="font-mono tabular-nums">{formatINR(h.projectedAvailableFunds)}</span>
                    {h.potentialShortage > 0 && (
                      <>
                        {' · '}Shortage:{' '}
                        <span className="font-mono text-red-700 dark:text-red-400 tabular-nums">
                          {formatINR(h.potentialShortage)}
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <RiskIndicator level={h.riskLevel} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Escalated Employee Grievances ({escalatedGrievances.length})
            </h2>
            <Link
              to="/ceo/grievances"
              className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] hover:underline"
            >
              Manage Grievances →
            </Link>
          </div>
          {escalatedGrievances.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No unresolved escalated grievances at this time.
            </p>
          ) : (
            <div className="space-y-3">
              {escalatedGrievances.map((g) => (
                <div
                  key={g.grievanceId}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{g.subject}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {g.employeeName} · {g.category} · Status: {g.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
