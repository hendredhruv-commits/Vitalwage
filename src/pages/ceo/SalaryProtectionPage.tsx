import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { calculateSalaryProtection } from '../../engines/salaryProtectionEngine';
import {
  KpiCard,
  NoticeBanner,
  RiskIndicator,
  SectionHeader,
} from '../../components/common/UiPrimitives';
import { formatINR, formatPct } from '../../utils/formatters';

export function SalaryProtectionPage() {
  const { user } = useAuth();
  const { dataset, currentPayroll, salaryProtection: liveResult, updateFinancialRecord } =
    useCompanyData();

  const [sandboxMode, setSandboxMode] = useState(false);
  const [inputs, setInputs] = useState({
    totalMonthlyPayroll: liveResult.totalMonthlyPayroll,
    availableCash: dataset.financialRecord.availableCash,
    segregatedPayrollReserve: dataset.financialRecord.segregatedPayrollReserve,
    plannedPayrollReserve: dataset.financialRecord.plannedPayrollReserve,
    essentialOperationalExpenses: dataset.financialRecord.essentialOpEx,
    otherCommittedObligations: dataset.financialRecord.otherCommitments,
    collectedReceivables: liveResult.receivableBreakdown.collected,
    expectedReceivables: liveResult.receivableBreakdown.expected,
    overdueReceivables: liveResult.receivableBreakdown.overdue,
    uncertainReceivables: liveResult.receivableBreakdown.uncertain,
    upcomingSalaryDate: currentPayroll.paydayDate,
  });

  const activeResult = sandboxMode ? calculateSalaryProtection(inputs) : liveResult;

  const syncFromLive = () => {
    setInputs({
      totalMonthlyPayroll: liveResult.totalMonthlyPayroll,
      availableCash: dataset.financialRecord.availableCash,
      segregatedPayrollReserve: dataset.financialRecord.segregatedPayrollReserve,
      plannedPayrollReserve: dataset.financialRecord.plannedPayrollReserve,
      essentialOperationalExpenses: dataset.financialRecord.essentialOpEx,
      otherCommittedObligations: dataset.financialRecord.otherCommitments,
      collectedReceivables: liveResult.receivableBreakdown.collected,
      expectedReceivables: liveResult.receivableBreakdown.expected,
      overdueReceivables: liveResult.receivableBreakdown.overdue,
      uncertainReceivables: liveResult.receivableBreakdown.uncertain,
      upcomingSalaryDate: currentPayroll.paydayDate,
    });
  };

  const applyCashChangesToLive = () => {
    if (!user) return;
    updateFinancialRecord(
      {
        availableCash: inputs.availableCash,
        segregatedPayrollReserve: inputs.segregatedPayrollReserve,
        plannedPayrollReserve: inputs.plannedPayrollReserve,
        essentialOpEx: inputs.essentialOperationalExpenses,
        otherCommitments: inputs.otherCommittedObligations,
      },
      user
    );
    setSandboxMode(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Smart Salary Protection Mechanism"
        description="Module 1 · Dynamic calculator determining whether verified liquid cash covers upcoming monthly payroll after essential commitments."
        actions={
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#10233E]">
            <button
              type="button"
              onClick={() => setSandboxMode(false)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                !sandboxMode
                  ? 'bg-white dark:bg-[#C89B3C] text-slate-900 dark:text-[#06101F]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Live Company Data
            </button>
            <button
              type="button"
              onClick={() => {
                syncFromLive();
                setSandboxMode(true);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                sandboxMode
                  ? 'bg-white dark:bg-[#C89B3C] text-slate-900 dark:text-[#06101F]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Interactive Calculator
            </button>
          </div>
        }
      />

      <NoticeBanner
        tone={
          activeResult.riskLevel === 'RED'
            ? 'critical'
            : activeResult.riskLevel === 'AMBER'
            ? 'warning'
            : 'positive'
        }
        title={`${activeResult.riskLevel} · ${activeResult.riskHeadline}`}
        message={activeResult.riskSummary}
      />

      {/* Core Output Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Monthly Payroll Requirement"
          value={formatINR(activeResult.totalMonthlyPayroll)}
          subtext={`Upcoming payday: ${inputs.upcomingSalaryDate}`}
        />
        <KpiCard
          label="Available Funds for Payroll"
          value={formatINR(activeResult.availableFundsForPayroll)}
          subtext={`Liquid Cash (${formatINR(activeResult.immediateLiquidCash)}) − Essentials (${formatINR(activeResult.totalEssentialCommitments)})`}
          tone={activeResult.availableFundsForPayroll < activeResult.totalMonthlyPayroll ? 'warning' : 'positive'}
        />
        <KpiCard
          label="Potential Salary Funding Gap"
          value={formatINR(activeResult.salaryFundingGap)}
          subtext={
            activeResult.surplusAfterPayroll > 0
              ? `Surplus buffer: ${formatINR(activeResult.surplusAfterPayroll)}`
              : 'Shortfall before uncollected receivables'
          }
          tone={activeResult.salaryFundingGap > 0 ? 'critical' : 'positive'}
        />
        <KpiCard
          label="Payroll Coverage Ratio"
          value={formatPct(activeResult.payrollCoveragePct)}
          subtext={`If expected receivables clear: ${formatINR(activeResult.projectedWithExpectedReceivables)}`}
          tone={
            activeResult.riskLevel === 'RED'
              ? 'critical'
              : activeResult.riskLevel === 'AMBER'
              ? 'warning'
              : 'positive'
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inputs Panel */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              {sandboxMode ? 'Interactive Calculator Inputs' : 'Live Financial Inputs'}
            </h2>
            <RiskIndicator level={activeResult.riskLevel} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['totalMonthlyPayroll', 'Total Monthly Payroll (₹)'],
                ['availableCash', 'Available Cash Balance (₹)'],
                ['segregatedPayrollReserve', 'Segregated Cash Payroll Reserve (₹)'],
                ['plannedPayrollReserve', 'Planned Reserve Target — Not Cash (₹)'],
                ['essentialOperationalExpenses', 'Essential Operational Expenses (₹)'],
                ['otherCommittedObligations', 'Other Committed Obligations (₹)'],
                ['expectedReceivables', 'Expected Customer Receivables (₹)'],
                ['overdueReceivables', 'Overdue Receivables (₹)'],
                ['uncertainReceivables', 'Uncertain / Disputed Receivables (₹)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  disabled={!sandboxMode}
                  value={inputs[key]}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] disabled:bg-slate-100 dark:disabled:bg-[#091528] px-3 font-mono text-sm tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>

          {sandboxMode && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={applyCashChangesToLive}
                className="h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer"
              >
                Save Cash & Expense Inputs to Company Records
              </button>
              <button
                type="button"
                onClick={syncFromLive}
                className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Reset to Live Baseline
              </button>
            </div>
          )}
        </div>

        {/* Receivable Segregation & Formula Audit */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Receivables Segregation (Never Auto-Counted as Cash)
            </h2>
            <div className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Collected (Already in Cash)</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatINR(activeResult.receivableBreakdown.collected)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Expected (Not Yet Collected)</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatINR(activeResult.receivableBreakdown.expected)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Overdue Invoices</span>
                <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatINR(activeResult.receivableBreakdown.overdue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Uncertain / Disputed</span>
                <span className="font-mono font-semibold text-red-700 dark:text-red-400 tabular-nums">
                  {formatINR(activeResult.receivableBreakdown.uncertain)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Deterministic Calculation Breakdown
            </h3>
            <dl className="mt-2.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Immediate Liquid Cash</dt>
                <dd className="font-mono tabular-nums">{formatINR(activeResult.immediateLiquidCash)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Less: Essential Expenses & Due Commitments</dt>
                <dd className="font-mono tabular-nums">− {formatINR(activeResult.totalEssentialCommitments)}</dd>
              </div>
              <div className="flex justify-between font-semibold border-t border-slate-200 dark:border-slate-800 pt-2">
                <dt>Available Funds for Payroll</dt>
                <dd className="font-mono tabular-nums">{formatINR(activeResult.availableFundsForPayroll)}</dd>
              </div>
              <div className="flex justify-between font-semibold">
                <dt>Gap vs {formatINR(activeResult.totalMonthlyPayroll)} Payroll</dt>
                <dd className="font-mono text-red-700 dark:text-red-400 tabular-nums">
                  {formatINR(activeResult.salaryFundingGap)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {activeResult.plannedReserveNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
