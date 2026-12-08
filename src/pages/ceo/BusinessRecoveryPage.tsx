import { useState } from 'react';
import { Bot, Check, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { requestAiAnalysis } from '../../services/aiService';
import { KpiCard, NoticeBanner, SectionHeader } from '../../components/common/UiPrimitives';
import { formatDate, formatINR } from '../../utils/formatters';
import type { RecoveryRecommendation } from '../../types/domain';

export function BusinessRecoveryPage() {
  const { user } = useAuth();
  const {
    dataset,
    currentPayroll,
    salaryProtection,
    addRecoveryRecommendations,
    decideRecommendation,
    updateRecoveryAction,
  } = useCompanyData();

  const [aiLoading, setAiLoading] = useState(false);
  const [aiBanner, setAiBanner] = useState<{ tone: 'info' | 'warning'; title: string; message: string } | null>(
    null
  );

  const totalEstimatedActionImpact = dataset.recoveryActions.reduce(
    (s, a) => s + a.estimatedImpactInr,
    0
  );
  const totalActualCashCollected = dataset.recoveryActions.reduce(
    (s, a) => s + a.actualCashCollectedInr,
    0
  );
  const totalActualExpensesSaved = dataset.recoveryActions.reduce(
    (s, a) => s + a.actualExpensesSavedInr,
    0
  );

  const handleGenerateAiPlan = async () => {
    if (!user) return;
    setAiLoading(true);
    setAiBanner(null);

    const res = await requestAiAnalysis({
      task: 'recovery_plan',
      contextData: {
        company: dataset.company.name,
        financialRecord: dataset.financialRecord,
        payrollLiability: currentPayroll.totalLiability,
        salaryFundingGap: salaryProtection.salaryFundingGap,
        receivables: dataset.receivables,
        expenses: dataset.expenses,
        productionRecord: dataset.productionRecord,
        inventorySummary: dataset.inventory.map((i) => ({
          name: i.name,
          type: i.type,
          units: i.quantityUnits,
          valueInr: i.quantityUnits * i.unitCost,
        })),
      },
    });

    if (!res.configured) {
      setAiBanner({
        tone: 'warning',
        title: 'Gemini API Key Not Configured — Deterministic Recommendations Active',
        message: res.text,
      });
    } else if (res.recommendations && res.recommendations.length > 0) {
      const now = new Date().toISOString();
      const mapped: RecoveryRecommendation[] = res.recommendations.map((r, idx) => {
        const dept = dataset.departments.find((d) => d.departmentId === r.departmentId);
        return {
          recId: `rec-ai-${Date.now()}-${idx}`,
          companyId: dataset.company.companyId,
          source: 'gemini_ai',
          problem: r.problem,
          action: r.action,
          reason: r.reason,
          priority: r.priority === 'Critical' || r.priority === 'Medium' ? r.priority : 'High',
          estimatedImpactInr: Math.max(0, Math.round(Number(r.estimatedImpactInr) || 0)),
          suggestedTimeline: r.suggestedTimeline || '14 days',
          departmentId: dept ? dept.departmentId : 'dept-finance',
          assignedPerson: dept ? `${dept.managerName} (${dept.name})` : 'Priya Nair (Finance)',
          status: 'pending',
          createdAt: now,
        };
      });
      addRecoveryRecommendations(mapped, user);
      setAiBanner({
        tone: 'info',
        title: `Gemini AI Generated ${mapped.length} Recovery Recommendations`,
        message: res.text,
      });
    } else {
      setAiBanner({
        tone: 'warning',
        title: 'AI Analysis Notice',
        message: res.text || 'No additional recommendations generated.',
      });
    }
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="AI-Powered Emergency Business Recovery Plan"
        description="Module 2 · Prioritized recovery recommendations and action tracker separating estimated improvement from verified actual cash recovered or saved."
        actions={
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleGenerateAiPlan}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Bot className="h-4 w-4" />
            <span>{aiLoading ? 'Generating Plan...' : 'Generate Gemini AI Recovery Plan'}</span>
          </button>
        }
      />

      {aiBanner && <NoticeBanner tone={aiBanner.tone} title={aiBanner.title} message={aiBanner.message} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Active Salary Gap to Close"
          value={formatINR(salaryProtection.salaryFundingGap)}
          tone={salaryProtection.salaryFundingGap > 0 ? 'critical' : 'positive'}
        />
        <KpiCard
          label="Estimated Recovery Impact"
          value={formatINR(totalEstimatedActionImpact)}
          subtext="Projected across accepted actions (not yet cash)"
        />
        <KpiCard
          label="Actual Cash Collected"
          value={formatINR(totalActualCashCollected)}
          subtext="Verified bank realizations from recovery actions"
          tone="positive"
        />
        <KpiCard
          label="Actual Expenses Saved / Deferred"
          value={formatINR(totalActualExpensesSaved)}
          subtext="Verified spend reductions"
          tone="positive"
        />
      </div>

      {/* Recommendations Queue */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Recovery Recommendations Queue ({dataset.recoveryRecommendations.length})
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          All recommendations require management approval before entering the Recovery Action Tracker.
        </p>

        <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {dataset.recoveryRecommendations.map((rec) => (
            <div key={rec.recId} className="py-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-semibold ${
                      rec.priority === 'Critical'
                        ? 'text-red-700 dark:text-red-400'
                        : rec.priority === 'High'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {rec.priority} Priority
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{rec.source === 'gemini_ai' ? 'Gemini AI' : 'Deterministic Engine'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Est. Impact: {formatINR(rec.estimatedImpactInr)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Timeline: {rec.suggestedTimeline}</span>
                  <span aria-hidden="true">·</span>
                  <span>Owner: {rec.assignedPerson}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{rec.action}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Problem:</span> {rec.problem}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold">Rationale:</span> {rec.reason}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {rec.status === 'pending' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => user && decideRecommendation(rec.recId, 'accepted', user)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Accept & Assign</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => user && decideRecommendation(rec.recId, 'rejected', user)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#132B4D] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </>
                ) : (
                  <span
                    className={`text-xs font-semibold capitalize ${
                      rec.status === 'accepted'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {rec.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recovery Action Tracker */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Recovery Action Tracker
        </h2>
        <div className="mt-4 space-y-4">
          {dataset.recoveryActions.map((act) => (
            <div
              key={act.actionId}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{act.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Owner: {act.ownerName} · Deadline: {formatDate(act.deadline)} · Estimated:{' '}
                    <span className="font-mono tabular-nums">{formatINR(act.estimatedImpactInr)}</span>
                  </p>
                </div>
                <select
                  aria-label={`Status for ${act.title}`}
                  value={act.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as 'open' | 'in_progress' | 'completed';
                    if (user) {
                      updateRecoveryAction(
                        act.actionId,
                        {
                          status: nextStatus,
                          progressPct: nextStatus === 'completed' ? 100 : act.progressPct,
                        },
                        user
                      );
                    }
                  }}
                  className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs font-semibold"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">
                    Progress ({act.progressPct}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={act.progressPct}
                    onChange={(e) =>
                      user &&
                      updateRecoveryAction(
                        act.actionId,
                        { progressPct: Number(e.target.value) },
                        user
                      )
                    }
                    className="w-full accent-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">
                    Actual Cash Collected (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={act.actualCashCollectedInr}
                    onChange={(e) =>
                      user &&
                      updateRecoveryAction(
                        act.actionId,
                        { actualCashCollectedInr: Math.max(0, Number(e.target.value) || 0) },
                        user
                      )
                    }
                    className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">
                    Actual Expenses Saved (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={act.actualExpensesSavedInr}
                    onChange={(e) =>
                      user &&
                      updateRecoveryAction(
                        act.actionId,
                        { actualExpensesSavedInr: Math.max(0, Number(e.target.value) || 0) },
                        user
                      )
                    }
                    className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
