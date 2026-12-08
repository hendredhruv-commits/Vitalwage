import { useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { useCompanyData } from '../../context/CompanyDataContext';
import { runSixMonthForecast } from '../../engines/forecastEngine';
import { RiskIndicator, SectionHeader } from '../../components/common/UiPrimitives';
import { formatDate, formatINR, formatINRCompact, formatPct } from '../../utils/formatters';

export function ForecastReportsPage() {
  const { dataset, currentPayroll, deleteForecastScenario } = useCompanyData();

  const openReceivablesTotal = useMemo(
    () =>
      dataset.receivables
        .filter((r) => r.bucket !== 'collected')
        .reduce((s, r) => s + r.amount, 0),
    [dataset.receivables]
  );

  const evaluations = useMemo(() => {
    const baseline = {
      companyId: dataset.company.companyId,
      financialRecord: dataset.financialRecord,
      initialReceivablesTotal: openReceivablesTotal,
      currentEmployees: currentPayroll.employeeCount,
      currentMonthlyPayroll: currentPayroll.totalLiability,
    };
    return dataset.forecastScenarios.map((scenario) => ({
      scenario,
      result: runSixMonthForecast(baseline, scenario),
    }));
  }, [dataset.company.companyId, dataset.financialRecord, openReceivablesTotal, currentPayroll, dataset.forecastScenarios]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Saved Forecast Reports & Scenario Comparison"
        description="Compare Optimistic, Realistic, Pessimistic, and custom saved What-If simulations side by side against live company financials."
      />

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <table className="w-full text-sm text-left whitespace-nowrap">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2.5 pr-4">Scenario Name</th>
              <th className="py-2.5 px-3">Type</th>
              <th className="py-2.5 px-3 text-right">Rev Δ/mo</th>
              <th className="py-2.5 px-3 text-right">Hires / Red.</th>
              <th className="py-2.5 px-3 text-right">M6 Cash</th>
              <th className="py-2.5 px-3 text-right">6m Surplus</th>
              <th className="py-2.5 px-3 text-right">Min Coverage</th>
              <th className="py-2.5 px-3">First Shortage</th>
              <th className="py-2.5 px-3">Risk</th>
              <th className="py-2.5 pl-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {evaluations.map(({ scenario, result }) => (
              <tr key={scenario.scenarioId}>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-slate-900 dark:text-white">{scenario.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    By {scenario.createdBy} · {formatDate(scenario.createdAt)}
                  </p>
                </td>
                <td className="py-3 px-3 text-xs capitalize">{scenario.presetType}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {scenario.monthlyRevenueGrowthPct}%
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  +{scenario.newHiresCount} / −{scenario.workforceReductionCount}
                </td>
                <td
                  className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${
                    result.endingCashBalance < 0 ? 'text-red-700 dark:text-red-400' : ''
                  }`}
                >
                  {formatINR(result.endingCashBalance)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINRCompact(result.cumulativeOperatingSurplus)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatPct(result.minPayrollCoveragePct)}
                </td>
                <td className="py-3 px-3 text-xs font-medium">
                  {result.firstShortageLabel ?? 'None'}
                </td>
                <td className="py-3 px-3">
                  <RiskIndicator level={result.overallRisk} label={result.overallRisk} />
                </td>
                <td className="py-3 pl-3 text-right">
                  {scenario.presetType === 'custom' ? (
                    <button
                      type="button"
                      onClick={() => deleteForecastScenario(scenario.scenarioId)}
                      aria-label={`Delete ${scenario.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Preset</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
