import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { requestAiAnalysis } from '../../services/aiService';
import { NoticeBanner, RiskIndicator, SectionHeader } from '../../components/common/UiPrimitives';
import { formatINR, formatINRCompact, formatNumber, formatPct } from '../../utils/formatters';

export function ProductionAnalysisPage() {
  const { user } = useAuth();
  const { dataset, productionScenarios, updateProductionRecord } = useCompanyData();
  const prod = dataset.productionRecord;

  const [aiLoading, setAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<{ configured: boolean; text: string } | null>(null);

  const chartData = productionScenarios.map((s) => ({
    name: s.name.replace(' Production Plan', '').replace(' Plan', ''),
    cashForPayroll: Math.max(0, s.projectedCashLeftForPayroll),
    rmPurchases: s.additionalRawMaterialPurchases,
  }));

  const askProductionAi = async () => {
    setAiLoading(true);
    const res = await requestAiAnalysis({
      task: 'production_advice',
      contextData: {
        productionRecord: prod,
        scenarios: productionScenarios,
      },
    });
    setAiAdvice({ configured: res.configured, text: res.text });
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Production-Aware Salary Protection"
        description="Module 3 · Connects manufacturing output, spec-compatible finished goods inventory, supplier minimums, and raw material outlays directly to employee salary affordability."
        actions={
          <button
            type="button"
            disabled={aiLoading}
            onClick={askProductionAi}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Bot className="h-4 w-4" />
            <span>{aiLoading ? 'Reviewing...' : 'AI Production Advisor'}</span>
          </button>
        }
      />

      {aiAdvice && (
        <NoticeBanner
          tone={aiAdvice.configured ? 'info' : 'warning'}
          title={
            aiAdvice.configured
              ? 'Gemini AI Production Efficiency & Payroll Guidance'
              : 'Deterministic Scenario Comparison Active'
          }
          message={aiAdvice.text}
        />
      )}

      {/* Live Editable Production Parameters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Live Plant Inputs (Recalculates All 4 Scenarios Immediately)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              ['capacityUnits', 'Monthly Capacity (Units)'],
              ['confirmedDemandUnits', 'Confirmed Demand (Units)'],
              ['currentProductionUnits', 'Current Planned Output (Units)'],
              ['finishedGoodsInventoryUnits', 'Finished Goods Stock (Units)'],
              ['usableFinishedGoodsUnits', 'Spec-Compatible Usable Stock (Units)'],
              ['plannedRawMaterialPurchases', 'Planned RM Purchases (₹)'],
              ['supplierCommitmentMinimum', 'Supplier Contract Minimum (₹)'],
              ['rawMaterialCostPerUnit', 'Raw Material Cost / Unit (₹)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {label}
              </label>
              <input
                type="number"
                min={0}
                value={prod[key]}
                onChange={(e) =>
                  user &&
                  updateProductionRecord({ [key]: Math.max(0, Number(e.target.value) || 0) }, user)
                }
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 font-mono text-sm tabular-nums"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 4 Production Scenarios Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {productionScenarios.map((s) => (
          <div
            key={s.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
                    {s.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{s.description}</p>
                </div>
                <RiskIndicator level={s.riskLevel} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs pt-3 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Planned Production</dt>
                  <dd className="font-mono font-semibold text-sm tabular-nums">
                    {formatNumber(s.plannedProductionUnits)} units
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Inventory Utilized</dt>
                  <dd className="font-mono font-semibold text-sm tabular-nums">
                    {formatNumber(s.inventoryUtilizedUnits)} units
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Additional RM Purchases</dt>
                  <dd className="font-mono font-semibold text-sm tabular-nums">
                    {formatINR(s.additionalRawMaterialPurchases)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Expected Production Cost</dt>
                  <dd className="font-mono font-semibold text-sm tabular-nums">
                    {formatINR(s.expectedProductionCosts)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Expected Revenue</dt>
                  <dd className="font-mono font-semibold text-sm tabular-nums">
                    {formatINR(s.expectedRevenue)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Payroll Coverage Effect</dt>
                  <dd className="font-mono font-semibold text-sm tabular-nums">
                    {formatPct(s.payrollCoveragePct)} (
                    {s.payrollFundingImpactVsCurrent >= 0 ? '+' : ''}
                    {formatINRCompact(s.payrollFundingImpactVsCurrent)})
                  </dd>
                </div>
              </dl>
            </div>

            {s.feasibilityWarnings.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                {s.feasibilityWarnings.map((w, i) => (
                  <p
                    key={i}
                    className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1.5"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Comparison Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Cash Remaining for Payroll vs Raw Material Purchases by Scenario
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 12 }} />
              <YAxis
                tickFormatter={(v) => formatINRCompact(Number(v))}
                stroke="#64748b"
                tick={{ fontSize: 11 }}
              />
              <Tooltip formatter={(val) => formatINR(Number(val))} />
              <Bar dataKey="cashForPayroll" name="Cash Available for Payroll" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="rmPurchases" name="Additional RM Outlay" fill="#C89B3C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
