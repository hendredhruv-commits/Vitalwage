import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot } from 'lucide-react';
import { useCompanyData } from '../../context/CompanyDataContext';
import { requestAiAnalysis } from '../../services/aiService';
import { NoticeBanner, RiskIndicator, SectionHeader } from '../../components/common/UiPrimitives';
import { formatINR, formatINRCompact, formatPct } from '../../utils/formatters';

export function PayrollRiskAlertsPage() {
  const { dataset, currentPayroll, payrollRiskHorizons } = useCompanyData();
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<{ configured: boolean; text: string } | null>(null);

  const chartData = payrollRiskHorizons.map((h) => ({
    horizon: `${h.horizonDays}d Before Payday`,
    projectedFunds: h.projectedAvailableFunds,
    shortage: h.potentialShortage,
  }));

  const explainWithGemini = async () => {
    setAiLoading(true);
    const res = await requestAiAnalysis({
      task: 'risk_explain',
      contextData: {
        company: dataset.company.name,
        paydayDate: currentPayroll.paydayDate,
        payrollRequirement: currentPayroll.totalLiability,
        horizons: payrollRiskHorizons,
        overdueReceivables: dataset.receivables.filter((r) => r.bucket === 'overdue'),
      },
    });
    setAiResponse({ configured: res.configured, text: res.text });
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Automatic Payroll Risk Detection"
        description="Module 5 · Rule-based liquidity engine projecting salary shortages at 30, 15, and 7 days before payday. Management-only alerts; workers receive verified announcements only."
        actions={
          <button
            type="button"
            disabled={aiLoading}
            onClick={explainWithGemini}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Bot className="h-4 w-4" />
            <span>{aiLoading ? 'Analyzing Alerts...' : 'Explain Risk with Gemini AI'}</span>
          </button>
        }
      />

      {aiResponse && (
        <NoticeBanner
          tone={aiResponse.configured ? 'info' : 'warning'}
          title={
            aiResponse.configured
              ? 'Gemini AI Executive Risk Explanation'
              : 'Deterministic Mode Notice (Gemini Not Configured)'
          }
          message={aiResponse.text}
        />
      )}

      {/* 3 Horizon Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {payrollRiskHorizons.map((h) => (
          <div
            key={h.horizonDays}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {h.horizonDays} Days Remaining · Payday {h.salaryPaymentDate}
              </p>
              <RiskIndicator level={h.riskLevel} />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Projected Funds</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {formatINR(h.projectedAvailableFunds)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Potential Shortage</p>
                <p
                  className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                    h.potentialShortage > 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatINR(h.potentialShortage)}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 pt-2">
              <p>
                <span className="font-semibold">Coverage:</span>{' '}
                <span className="font-mono tabular-nums">{formatPct(h.coveragePct)}</span> of{' '}
                <span className="font-mono tabular-nums">{formatINR(h.payrollRequirement)}</span>
              </p>
              <p>
                <span className="font-semibold">Root Cause:</span> {h.mainReason}
              </p>
              <p>
                <span className="font-semibold">Recommended Action:</span> {h.recommendedAction}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Trajectory Visualization */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Projected Cash Availability vs Monthly Payroll Threshold ({formatINR(currentPayroll.totalLiability)})
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="horizon" stroke="#64748b" tick={{ fontSize: 12 }} />
              <YAxis
                tickFormatter={(v) => formatINRCompact(Number(v))}
                stroke="#64748b"
                tick={{ fontSize: 11 }}
              />
              <Tooltip formatter={(val) => formatINR(Number(val))} />
              <ReferenceLine
                y={currentPayroll.totalLiability}
                stroke="#DC2626"
                strokeDasharray="4 4"
                label={{ value: 'Payroll Requirement', fill: '#DC2626', fontSize: 11 }}
              />
              <Bar dataKey="projectedFunds" name="Projected Available Funds" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="shortage" name="Potential Shortage" fill="#DC2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
