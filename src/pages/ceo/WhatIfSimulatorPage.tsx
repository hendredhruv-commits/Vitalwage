import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot, RotateCcw, Save, Send, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { createScenarioPresets, runSixMonthForecast } from '../../engines/forecastEngine';
import {
  describeAppliedChanges,
  parseConsultantInstruction,
  sanitizeSimulationPatch,
} from '../../engines/consultantParser';
import { requestAiAnalysis } from '../../services/aiService';
import {
  KpiCard,
  NoticeBanner,
  RiskIndicator,
  SectionHeader,
} from '../../components/common/UiPrimitives';
import { formatINR, formatINRCompact, formatPct } from '../../utils/formatters';
import type { ForecastScenarioAssumptions } from '../../types/domain';
import type { AiResponsePayload } from '../../types/ai';

const QUICK_CEO_QUESTIONS = [
  'Can we afford to hire 10 more employees from Month 2?',
  'What happens if we increase salaries by 10% from Month 2?',
  'What if revenue declines by 15% and raw material costs rise by 5%?',
  'Win a new order of ₹2.5 lakh from Month 2 and improve collection efficiency to 95%',
  'What if customer payments are delayed by 2 months?',
  'What will our financial condition be after six months?',
];

export function WhatIfSimulatorPage() {
  const { user } = useAuth();
  const { dataset, currentPayroll, saveForecastScenario } = useCompanyData();

  const openReceivablesTotal = useMemo(
    () =>
      dataset.receivables
        .filter((r) => r.bucket !== 'collected')
        .reduce((s, r) => s + r.amount, 0),
    [dataset.receivables]
  );

  const baseline = useMemo(
    () => ({
      companyId: dataset.company.companyId,
      financialRecord: dataset.financialRecord,
      initialReceivablesTotal: openReceivablesTotal,
      currentEmployees: currentPayroll.employeeCount,
      currentMonthlyPayroll: currentPayroll.totalLiability,
    }),
    [dataset.company.companyId, dataset.financialRecord, openReceivablesTotal, currentPayroll]
  );

  const presets = useMemo(
    () =>
      createScenarioPresets(
        dataset.company.companyId,
        currentPayroll.employeeCount,
        currentPayroll.totalLiability
      ),
    [dataset.company.companyId, currentPayroll.employeeCount, currentPayroll.totalLiability]
  );

  const baselineAssumptions = presets[0];

  const [assumptions, setAssumptions] = useState<ForecastScenarioAssumptions>(() => ({
    ...presets[0],
    scenarioId: 'sim-active',
    name: 'Current Baseline',
    presetType: 'realistic',
  }));
  const [scenarioName, setScenarioName] = useState('Current Baseline');
  const [savedNotice, setSavedNotice] = useState('');

  // CEO AI Financial Consultant state
  const [question, setQuestion] = useState('');
  const [activeInstruction, setActiveInstruction] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<AiResponsePayload | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const activeResult = useMemo(
    () => runSixMonthForecast(baseline, assumptions),
    [baseline, assumptions]
  );

  const presetResults = useMemo(
    () => presets.map((p) => runSixMonthForecast(baseline, p)),
    [baseline, presets]
  );

  const currentBaselineResult = presetResults[0];

  const appliedChanges = useMemo(
    () => describeAppliedChanges(baselineAssumptions, assumptions),
    [baselineAssumptions, assumptions]
  );

  const isModified = appliedChanges.length > 0;

  // Deterministic deltas vs Current Baseline
  const cashDeltaM6 =
    activeResult.endingCashBalance - currentBaselineResult.endingCashBalance;
  const payrollDeltaM6 =
    activeResult.months[5].totalMonthlyPayroll -
    currentBaselineResult.months[5].totalMonthlyPayroll;
  const surplusDelta6m =
    activeResult.cumulativeOperatingSurplus -
    currentBaselineResult.cumulativeOperatingSurplus;

  const revenueExpenseChartData = useMemo(
    () =>
      activeResult.months.map((m, i) => ({
        monthLabel: m.monthLabel,
        projectedRevenue: m.projectedRevenue,
        totalExpenses: m.totalExpenses,
        baselineRevenue: currentBaselineResult.months[i].projectedRevenue,
      })),
    [activeResult, currentBaselineResult]
  );

  const threeScenarioChartData = useMemo(() => {
    const realistic = presetResults.find((r) => r.presetType === 'realistic')!;
    const optimistic = presetResults.find((r) => r.presetType === 'optimistic')!;
    const pessimistic = presetResults.find((r) => r.presetType === 'pessimistic')!;
    return realistic.months.map((m, i) => ({
      month: m.monthLabel,
      Optimistic: optimistic.months[i].closingCashBalance,
      CurrentBaseline: m.closingCashBalance,
      Pessimistic: pessimistic.months[i].closingCashBalance,
      Simulated: activeResult.months[i].closingCashBalance,
    }));
  }, [presetResults, activeResult]);

  const payrollChartData = useMemo(
    () =>
      activeResult.months.map((m, i) => ({
        monthLabel: m.monthLabel,
        totalMonthlyPayroll: m.totalMonthlyPayroll,
        baselinePayroll: currentBaselineResult.months[i].totalMonthlyPayroll,
        workforceStrength: m.workforceStrength,
      })),
    [activeResult, currentBaselineResult]
  );

  const coverageChartData = useMemo(
    () =>
      activeResult.months.map((m, i) => ({
        monthLabel: m.monthLabel,
        payrollCoveragePct: m.payrollCoveragePct,
        baselineCoveragePct: currentBaselineResult.months[i].payrollCoveragePct,
      })),
    [activeResult, currentBaselineResult]
  );

  const loadPreset = (type: 'optimistic' | 'realistic' | 'pessimistic') => {
    const found = presets.find((p) => p.presetType === type);
    if (!found) return;
    setAssumptions({ ...found, scenarioId: 'sim-active' });
    setScenarioName(type === 'realistic' ? 'Current Baseline' : `${found.name}`);
    setActiveInstruction(null);
    setStatusNote(null);
  };

  const resetAllToCurrent = () => {
    setAssumptions({
      ...baselineAssumptions,
      scenarioId: 'sim-active',
      name: 'Current Baseline',
      presetType: 'realistic',
    });
    setScenarioName('Current Baseline');
    setQuestion('');
    setActiveInstruction(null);
    setAiAnswer(null);
    setStatusNote('Reset complete — all graphs now display the current baseline 6-month forecast.');
    setTimeout(() => setStatusNote(null), 4000);
  };

  const handleSaveScenario = () => {
    if (!user) return;
    const toSave: ForecastScenarioAssumptions = {
      ...assumptions,
      scenarioId: `scen-${Date.now()}`,
      name: scenarioName.trim() || 'Saved Simulation',
      presetType: 'custom',
      createdBy: user.displayName,
      createdAt: new Date().toISOString(),
    };
    saveForecastScenario(toSave, user);
    setSavedNotice(
      `Saved "${toSave.name}" to Forecast Reports for side-by-side comparison. Official company records were not modified.`
    );
    setTimeout(() => setSavedNotice(''), 4500);
  };

  const askAiConsultant = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setQuestion(trimmed);
    setAiLoading(true);
    setStatusNote(null);

    try {
      // 1. Parse instruction deterministically first (fast, exact, immune to hallucinations)
      const localParse = parseConsultantInstruction(trimmed, baseline.currentEmployees);

      if (localParse.isResetCommand) {
        resetAllToCurrent();
        setAiLoading(false);
        return;
      }

      // 2. Also ask server-side Gemini to extract nuanced instructions if configured
      let mergedPatch: Partial<ForecastScenarioAssumptions> = { ...localParse.patch };
      let presetOverride = localParse.presetOverride;
      let mergeWithCurrent = localParse.mergeWithCurrent;
      let nextLabel = localParse.scenarioLabel;

      const parseResponse = await requestAiAnalysis({
        task: 'parse_simulation',
        question: trimmed,
        contextData: {
          currentBaselineAssumptions: baselineAssumptions,
          currentActiveAssumptions: assumptions,
          monthlyRevenueBaselineInr: dataset.financialRecord.monthlyRevenue,
          baseEmployeeCount: baseline.currentEmployees,
          baseAverageSalary: baselineAssumptions.baseAverageSalary,
        },
      });

      if (parseResponse.configured && parseResponse.simulationDirective) {
        const dir = parseResponse.simulationDirective;
        if (dir.isResetCommand) {
          resetAllToCurrent();
          setAiLoading(false);
          return;
        }
        const aiCleanPatch = sanitizeSimulationPatch(dir.patch, baseline.currentEmployees);
        // Deterministic local parser takes priority on explicitly matched fields, while Gemini fills nuanced phrasing
        mergedPatch = {
          ...aiCleanPatch,
          ...localParse.patch,
        };
        if (!presetOverride && dir.presetOverride) {
          presetOverride = dir.presetOverride;
        }
        if (dir.mergeWithCurrent && !localParse.mergeWithCurrent) {
          mergeWithCurrent = true;
        }
        if (dir.scenarioLabel && !localParse.hasParameterChanges && Object.keys(aiCleanPatch).length > 0) {
          nextLabel = dir.scenarioLabel;
        }
      }

      // 3. Construct updated simulation assumptions and run deterministic forecast IMMEDIATELY
      const hasChanges = Boolean(presetOverride || Object.keys(mergedPatch).length > 0);
      let nextAssumptions: ForecastScenarioAssumptions = assumptions;

      if (hasChanges) {
        const anchor = presetOverride
          ? presets.find((p) => p.presetType === presetOverride) ?? baselineAssumptions
          : mergeWithCurrent
          ? assumptions
          : baselineAssumptions;

        nextAssumptions = {
          ...anchor,
          ...mergedPatch,
          scenarioId: 'sim-active',
          presetType: presetOverride && Object.keys(mergedPatch).length === 0 ? presetOverride : 'custom',
          name: nextLabel,
        };

        setAssumptions(nextAssumptions);
        setScenarioName(nextLabel);
        setActiveInstruction(trimmed);
      } else {
        setActiveInstruction(trimmed);
      }

      // 4. Recompute deterministic 6-month forecast right now so graphs & AI commentary share IDENTICAL numbers
      const updatedResult = runSixMonthForecast(baseline, nextAssumptions);
      const updatedChanges = describeAppliedChanges(baselineAssumptions, nextAssumptions);

      const res = await requestAiAnalysis({
        task: 'forecast_consultant',
        question: trimmed,
        contextData: {
          company: dataset.company.name,
          simulationDisclaimer:
            'The simulation graph has been updated deterministically with the requested instruction. Quote ONLY these exact calculated numbers.',
          appliedChangesToGraph:
            updatedChanges.length > 0
              ? updatedChanges
              : ['No parameter changes requested; evaluated against current baseline.'],
          activeAssumptions: nextAssumptions,
          activeSixMonthForecast: updatedResult,
          baselineVsSimulatedDelta: {
            baselineEndingCashInr: currentBaselineResult.endingCashBalance,
            simulatedEndingCashInr: updatedResult.endingCashBalance,
            endingCashDeltaInr:
              updatedResult.endingCashBalance - currentBaselineResult.endingCashBalance,
            baselineMonth6PayrollInr: currentBaselineResult.months[5].totalMonthlyPayroll,
            simulatedMonth6PayrollInr: updatedResult.months[5].totalMonthlyPayroll,
            month6PayrollDeltaInr:
              updatedResult.months[5].totalMonthlyPayroll -
              currentBaselineResult.months[5].totalMonthlyPayroll,
            baselineFirstShortageMonth: currentBaselineResult.firstShortageLabel ?? 'None',
            simulatedFirstShortageMonth: updatedResult.firstShortageLabel ?? 'None',
            baselineMinCoveragePct: currentBaselineResult.minPayrollCoveragePct,
            simulatedMinCoveragePct: updatedResult.minPayrollCoveragePct,
          },
          optimisticSummary: {
            endingCash: presetResults[1].endingCashBalance,
            firstShortageMonth: presetResults[1].firstShortageLabel,
            overallRisk: presetResults[1].overallRisk,
          },
          realisticSummary: {
            endingCash: presetResults[0].endingCashBalance,
            firstShortageMonth: presetResults[0].firstShortageLabel,
            overallRisk: presetResults[0].overallRisk,
          },
          pessimisticSummary: {
            endingCash: presetResults[2].endingCashBalance,
            firstShortageMonth: presetResults[2].firstShortageLabel,
            overallRisk: presetResults[2].overallRisk,
          },
          departmentPayroll: dataset.departments.map((d) => ({
            name: d.name,
            headcount: d.headcount,
            payroll: d.monthlyPayrollLiability,
            budget: d.monthlyBudget,
          })),
        },
      });

      setAiAnswer(res);
    } finally {
      setAiLoading(false);
    }
  };

  const setNum = (key: keyof ForecastScenarioAssumptions, val: number) => {
    setAssumptions((prev) => ({ ...prev, presetType: 'custom', [key]: val }));
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Financial Future & What-If Simulator"
        description="Module 6 · Six-month financial health, hiring, salary increment, and cash-flow distress simulator. Simulations never alter live company records."
        actions={
          <>
            <button
              type="button"
              onClick={resetAllToCurrent}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1B30] hover:bg-slate-50 dark:hover:bg-[#132B4D] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All &amp; Show Current Graph</span>
            </button>
            <button
              type="button"
              onClick={handleSaveScenario}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Scenario</span>
            </button>
          </>
        }
      />

      {statusNote && (
        <NoticeBanner tone="info" title="Baseline Restored" message={statusNote} />
      )}

      {savedNotice && (
        <NoticeBanner tone="positive" title="Scenario Saved" message={savedNotice} />
      )}

      {/* CEO AI Financial Consultant — Prominently Positioned Above Graphs */}
      <div className="rounded-xl border border-[#C89B3C]/50 dark:border-[#C89B3C]/40 bg-white dark:bg-[#0D1B30] p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[#0B1F3A] dark:text-[#E0B95A]">
            <Bot className="h-5 w-5 shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
                CEO AI Financial Consultant (Grounded in Deterministic Forecast Engine)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter any hiring, salary, revenue, order, or cost instruction below — all 6-month
                graphs and metrics recalculate accurately in real time.
              </p>
            </div>
          </div>
          {isModified && (
            <button
              type="button"
              onClick={resetAllToCurrent}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All</span>
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAiConsultant(question);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., Hire 10 employees from Month 2 and give 10% salary hike, or What if revenue declines by 15%?"
            className="flex-1 h-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#C89B3C]"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={aiLoading || !question.trim()}
              className="inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold hover:bg-[#132E54] dark:hover:bg-[#E0B95A] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>{aiLoading ? 'Calculating...' : 'Consult AI'}</span>
            </button>
            <button
              type="button"
              onClick={resetAllToCurrent}
              className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#081324] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132B4D] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2">
          {QUICK_CEO_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={aiLoading}
              onClick={() => askAiConsultant(q)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:border-[#C89B3C] hover:bg-slate-50 dark:hover:bg-[#132B4D] transition-colors cursor-pointer text-left"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Active Applied Changes + Exact Baseline vs Simulated Delta */}
        {isModified && (
          <div className="rounded-lg border border-[#C89B3C]/40 bg-[#FDF9EE] dark:bg-[#12223C] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-semibold text-[#A67C23] dark:text-[#E0B95A]">
                  Active Graph Simulation:
                </span>{' '}
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  {activeInstruction ? `"${activeInstruction}"` : scenarioName}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Deterministic Engine Verified
              </span>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-mono text-slate-700 dark:text-slate-200">
              {appliedChanges.map((change, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <span className="text-[#C89B3C]" aria-hidden="true">
                    •
                  </span>
                  <span>{change}</span>
                </span>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2.5 border-t border-[#C89B3C]/25 text-xs font-mono tabular-nums">
              <div>
                <p className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Month 6 Cash Impact vs Current
                </p>
                <p
                  className={`font-semibold mt-0.5 ${
                    cashDeltaM6 < 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {cashDeltaM6 >= 0 ? '+' : ''}
                  {formatINR(cashDeltaM6)} (to {formatINR(activeResult.endingCashBalance)})
                </p>
              </div>
              <div>
                <p className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  Month 6 Payroll Impact vs Current
                </p>
                <p className="font-semibold mt-0.5 text-slate-900 dark:text-white">
                  {payrollDeltaM6 >= 0 ? '+' : ''}
                  {formatINR(payrollDeltaM6)}/mo (to{' '}
                  {formatINR(activeResult.months[5].totalMonthlyPayroll)})
                </p>
              </div>
              <div>
                <p className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                  6-Month Surplus/Deficit Delta
                </p>
                <p
                  className={`font-semibold mt-0.5 ${
                    surplusDelta6m < 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {surplusDelta6m >= 0 ? '+' : ''}
                  {formatINR(surplusDelta6m)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Grounded AI Consultation Output */}
        {aiAnswer && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#081324] p-5 space-y-3 text-sm">
            {!aiAnswer.configured || !aiAnswer.structured ? (
              <div className="space-y-3">
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  {aiAnswer.text}
                </p>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs space-y-1.5 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  <p className="font-sans font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
                    Deterministic Forecast Engine Calculation Summary:
                  </p>
                  <p>
                    • Month 6 Closing Cash: {formatINR(activeResult.endingCashBalance)} (Current
                    Baseline: {formatINR(currentBaselineResult.endingCashBalance)})
                  </p>
                  <p>
                    • Month 6 Payroll Liability: {formatINR(activeResult.months[5].totalMonthlyPayroll)}{' '}
                    for {activeResult.months[5].workforceStrength} employees
                  </p>
                  <p>
                    • First Salary Shortage Month: {activeResult.firstShortageLabel ?? 'None Projected'}{' '}
                    | Min Coverage: {formatPct(activeResult.minPayrollCoveragePct)} | Overall Risk:{' '}
                    {activeResult.overallRisk}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <p className="text-xs font-semibold text-[#A67C23] dark:text-[#E0B95A]">
                    1. Direct Answer
                  </p>
                  <p className="mt-1 font-medium text-slate-900 dark:text-white">
                    {aiAnswer.structured.directAnswer}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      2. Relevant Calculated Figures
                    </p>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs font-mono">
                      {aiAnswer.structured.calculatedFigures?.map((f, idx) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      3. Key Assumptions
                    </p>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs">
                      {aiAnswer.structured.assumptions?.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                    4. Risk Assessment
                  </p>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                    {aiAnswer.structured.riskAssessment}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    5. Practical Next Steps
                  </p>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs">
                    {aiAnswer.structured.nextSteps?.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Trajectory Banner */}
      <NoticeBanner
        tone={
          activeResult.overallRisk === 'RED'
            ? 'critical'
            : activeResult.overallRisk === 'AMBER'
            ? 'warning'
            : 'positive'
        }
        title={`${isModified ? 'SIMULATED SCENARIO' : 'CURRENT BASELINE'} · 6-Month Trajectory: ${activeResult.trajectory} (${activeResult.overallRisk})`}
        message={`${activeResult.distressIndicators[0]} Modeled projections are decision-support indicators—not guaranteed outcomes or legal insolvency determinations.`}
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Month 6 Closing Cash"
          value={formatINR(activeResult.endingCashBalance)}
          subtext={
            isModified
              ? `vs Current ${formatINRCompact(currentBaselineResult.endingCashBalance)} (${cashDeltaM6 >= 0 ? '+' : ''}${formatINRCompact(cashDeltaM6)})`
              : `Cumulative 6m surplus/deficit: ${formatINRCompact(activeResult.cumulativeOperatingSurplus)}`
          }
          tone={activeResult.endingCashBalance < 0 ? 'critical' : 'positive'}
        />
        <KpiCard
          label="First Salary Shortage Month"
          value={activeResult.firstShortageLabel ?? 'None Projected'}
          subtext={`Min payroll coverage: ${formatPct(activeResult.minPayrollCoveragePct)}`}
          tone={activeResult.firstShortageMonth ? 'critical' : 'positive'}
        />
        <KpiCard
          label="Month 6 Payroll & Workforce"
          value={formatINR(activeResult.months[5].totalMonthlyPayroll)}
          subtext={`${activeResult.months[5].workforceStrength} employees (${activeResult.payrollChange6mPct >= 0 ? '+' : ''}${activeResult.payrollChange6mPct}%)`}
        />
        <KpiCard
          label="6-Month Revenue vs Expense Trend"
          value={`${activeResult.revenueChange6mPct >= 0 ? '+' : ''}${activeResult.revenueChange6mPct}%`}
          subtext={`Expense Δ: ${activeResult.expenseChange6mPct >= 0 ? '+' : ''}${activeResult.expenseChange6mPct}% · ${activeResult.trajectory}`}
          tone={
            activeResult.trajectory === 'Improving'
              ? 'positive'
              : activeResult.trajectory === 'Deteriorating'
              ? 'critical'
              : 'warning'
          }
        />
      </div>

      {/* Live Interactive Graphs Grid (Directly Responsive to Consult AI Instructions) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-sm font-bold text-[#0B1F3A] dark:text-white">
              6-Month Revenue vs Total Expenses ({isModified ? 'Simulated' : 'Current Baseline'})
            </h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={revenueExpenseChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                  tick={{ fontSize: 11 }}
                  stroke="#64748b"
                />
                <Tooltip formatter={(val) => formatINR(Number(val))} />
                <Legend />
                <Bar
                  dataKey="projectedRevenue"
                  name={isModified ? 'Simulated Revenue' : 'Revenue'}
                  fill="#0B1F3A"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="totalExpenses"
                  name={isModified ? 'Simulated Expenses' : 'Total Expenses'}
                  fill="#C89B3C"
                  radius={[4, 4, 0, 0]}
                />
                {isModified && (
                  <Line
                    type="monotone"
                    dataKey="baselineRevenue"
                    name="Current Baseline Revenue"
                    stroke="#0284C7"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] dark:text-white mb-4">
            Closing Cash: {isModified ? 'Active Simulation vs Current Baseline' : 'Current Baseline vs Presets'}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={threeScenarioChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                  tick={{ fontSize: 11 }}
                  stroke="#64748b"
                />
                <Tooltip formatter={(val) => formatINR(Number(val))} />
                <Legend />
                <ReferenceLine y={0} stroke="#DC2626" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="Optimistic"
                  stroke="#16A34A"
                  strokeWidth={1.75}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="CurrentBaseline"
                  name="Current Baseline"
                  stroke="#0284C7"
                  strokeWidth={isModified ? 2 : 3}
                  strokeDasharray={isModified ? '4 4' : undefined}
                  dot={!isModified}
                />
                <Line
                  type="monotone"
                  dataKey="Pessimistic"
                  stroke="#DC2626"
                  strokeWidth={1.75}
                  dot={false}
                />
                {isModified && (
                  <Line
                    type="monotone"
                    dataKey="Simulated"
                    name="AI / Simulated"
                    stroke="#C89B3C"
                    strokeWidth={3}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] dark:text-white mb-4">
            Monthly Payroll Trajectory ({isModified ? 'Simulated vs Current Baseline' : 'Current Baseline'})
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={payrollChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                  tick={{ fontSize: 11 }}
                  stroke="#64748b"
                />
                <Tooltip formatter={(val) => formatINR(Number(val))} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="totalMonthlyPayroll"
                  name={isModified ? 'Simulated Payroll' : 'Monthly Payroll'}
                  stroke="#0B1F3A"
                  fill="#C89B3C"
                  fillOpacity={0.25}
                />
                {isModified && (
                  <Line
                    type="monotone"
                    dataKey="baselinePayroll"
                    name="Current Baseline Payroll"
                    stroke="#0284C7"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] dark:text-white mb-4">
            Payroll Funding Coverage (%) by Month
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coverageChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis unit="%" tick={{ fontSize: 11 }} stroke="#64748b" />
                <Tooltip formatter={(val) => `${Number(val).toFixed(1)}%`} />
                <Legend />
                <ReferenceLine y={100} stroke="#16A34A" strokeDasharray="3 3" />
                {isModified && (
                  <Bar
                    dataKey="baselineCoveragePct"
                    name="Current Baseline %"
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                  />
                )}
                <Bar
                  dataKey="payrollCoveragePct"
                  name={isModified ? 'Simulated Coverage %' : 'Coverage %'}
                  fill="#0284C7"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Preset Loaders & Save Label */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Load Scenario Preset:</span>
          </span>
          {(
            [
              ['optimistic', 'Optimistic'],
              ['realistic', 'Realistic (Current)'],
              ['pessimistic', 'Pessimistic'],
            ] as const
          ).map(([type, label]) => (
            <button
              key={type}
              type="button"
              onClick={() => loadPreset(type)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                assumptions.presetType === type
                  ? 'bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] border-transparent'
                  : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#132B4D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label
            htmlFor="sim-name"
            className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
          >
            Scenario Label:
          </label>
          <input
            id="sim-name"
            type="text"
            value={scenarioName}
            onChange={(e) => setScenarioName(e.target.value)}
            className="h-9 w-56 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 text-xs"
          />
        </div>
      </div>

      {/* Fine-Tune Manual Simulation Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Workforce & Salary Simulator */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Workforce &amp; Salary Controls (Effective-Month Enforced)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Base Employees</label>
              <input
                type="number"
                min={1}
                value={assumptions.baseEmployeeCount}
                onChange={(e) => setNum('baseEmployeeCount', Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Avg Salary (₹)</label>
              <input
                type="number"
                min={1000}
                step={500}
                value={assumptions.baseAverageSalary}
                onChange={(e) => setNum('baseAverageSalary', Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">New Hires</label>
              <input
                type="number"
                min={0}
                max={200}
                value={assumptions.newHiresCount}
                onChange={(e) => setNum('newHiresCount', Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Workforce Reduction</label>
              <input
                type="number"
                min={0}
                max={assumptions.baseEmployeeCount}
                value={assumptions.workforceReductionCount}
                onChange={(e) =>
                  setNum('workforceReductionCount', Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Workforce Eff. Month</label>
              <select
                value={assumptions.workforceChangeEffectiveMonth}
                onChange={(e) => setNum('workforceChangeEffectiveMonth', Number(e.target.value))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2"
              >
                {[1, 2, 3, 4, 5, 6].map((m) => (
                  <option key={m} value={m}>
                    Month {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Salary Eff. Month</label>
              <select
                value={assumptions.salaryChangeEffectiveMonth}
                onChange={(e) => setNum('salaryChangeEffectiveMonth', Number(e.target.value))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2"
              >
                {[1, 2, 3, 4, 5, 6].map((m) => (
                  <option key={m} value={m}>
                    Month {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Salary Increment (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step={1}
                value={assumptions.salaryIncrementPct}
                onChange={(e) => setNum('salaryIncrementPct', Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Salary Reduction (%)*
              </label>
              <input
                type="number"
                min={0}
                max={30}
                step={1}
                value={assumptions.salaryReductionPct}
                onChange={(e) => setNum('salaryReductionPct', Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Recruit + Onboard / Hire (₹)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={assumptions.recruitmentCostPerHire + assumptions.trainingAndOnboardingCostPerHire}
                onChange={(e) => {
                  const total = Math.max(0, Number(e.target.value) || 0);
                  setAssumptions((prev) => ({
                    ...prev,
                    presetType: 'custom',
                    recruitmentCostPerHire: Math.round(total * 0.6),
                    trainingAndOnboardingCostPerHire: Math.round(total * 0.4),
                  }));
                }}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            *Any actual salary reduction or separation requires formal CEO approval, recorded legal
            review, and audit logging. One-time recruitment and separation costs are modeled
            separately in the effective month.
          </p>
        </div>

        {/* Revenue & Expense Assumptions */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Revenue, Collections &amp; Cost Controls
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Revenue Level Shift (%)
              </label>
              <input
                type="number"
                min={-90}
                max={200}
                step={1}
                value={assumptions.revenueLevelShiftPct ?? 0}
                onChange={(e) => setNum('revenueLevelShiftPct', Number(e.target.value) || 0)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Monthly Revenue Δ (%/mo)
              </label>
              <input
                type="number"
                min={-40}
                max={40}
                step={0.5}
                value={assumptions.monthlyRevenueGrowthPct}
                onChange={(e) => setNum('monthlyRevenueGrowthPct', Number(e.target.value) || 0)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Collection Efficiency (%)
              </label>
              <input
                type="number"
                min={25}
                max={100}
                value={assumptions.collectionEfficiencyPct}
                onChange={(e) => setNum('collectionEfficiencyPct', Number(e.target.value) || 80)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Payment Delay (Months)
              </label>
              <select
                value={assumptions.customerPaymentDelayMonths}
                onChange={(e) => setNum('customerPaymentDelayMonths', Number(e.target.value))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2"
              >
                <option value={0}>0 Months (On Schedule)</option>
                <option value={1}>1 Month Delay</option>
                <option value={2}>2 Months Delay</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Raw Material Δ (%/mo)
              </label>
              <input
                type="number"
                min={-20}
                max={25}
                step={0.5}
                value={assumptions.rawMaterialCostChangePct}
                onChange={(e) => setNum('rawMaterialCostChangePct', Number(e.target.value) || 0)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Production Cost Δ (%/mo)
              </label>
              <input
                type="number"
                min={-20}
                max={25}
                step={0.5}
                value={assumptions.productionCostChangePct}
                onChange={(e) => setNum('productionCostChangePct', Number(e.target.value) || 0)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                New Orders (+₹/mo)
              </label>
              <input
                type="number"
                min={0}
                step={25000}
                value={assumptions.newOrderMonthlyRevenueInr}
                onChange={(e) =>
                  setNum('newOrderMonthlyRevenueInr', Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Cancelled Orders (−₹/mo)
              </label>
              <input
                type="number"
                min={0}
                step={25000}
                value={assumptions.cancelledOrderMonthlyRevenueInr}
                onChange={(e) =>
                  setNum(
                    'cancelledOrderMonthlyRevenueInr',
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                Extra Commitments (₹/mo)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={assumptions.additionalMonthlyCommitmentsInr}
                onChange={(e) =>
                  setNum(
                    'additionalMonthlyCommitmentsInr',
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Month-by-Month 17-Metric Forecast Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-3">
          Month-by-Month 6-Month Financial &amp; Workforce Table (
          {isModified ? 'Simulated' : 'Current Baseline'})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Month</th>
                <th className="py-2.5 px-3 text-right">Revenue</th>
                <th className="py-2.5 px-3 text-right">Cash Coll.</th>
                <th className="py-2.5 px-3 text-right">Staff</th>
                <th className="py-2.5 px-3 text-right">Payroll</th>
                <th className="py-2.5 px-3 text-right">Avg Sal.</th>
                <th className="py-2.5 px-3 text-right">1x WF Cost</th>
                <th className="py-2.5 px-3 text-right">Raw Mat.</th>
                <th className="py-2.5 px-3 text-right">Prod + Admin</th>
                <th className="py-2.5 px-3 text-right">Rent + Loans</th>
                <th className="py-2.5 px-3 text-right">Total Exp.</th>
                <th className="py-2.5 px-3 text-right">Op. Surplus</th>
                <th className="py-2.5 px-3 text-right">Closing Cash</th>
                <th className="py-2.5 px-3 text-right">Coverage</th>
                <th className="py-2.5 px-3 text-right">Salary Gap</th>
                <th className="py-2.5 pl-3">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
              {activeResult.months.map((m) => (
                <tr key={m.monthIndex}>
                  <td className="py-2.5 pr-4 font-sans font-semibold">{m.monthLabel}</td>
                  <td className="py-2.5 px-3 text-right">{formatINRCompact(m.projectedRevenue)}</td>
                  <td className="py-2.5 px-3 text-right">{formatINRCompact(m.expectedCashCollections)}</td>
                  <td className="py-2.5 px-3 text-right">{m.workforceStrength}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatINRCompact(m.totalMonthlyPayroll)}</td>
                  <td className="py-2.5 px-3 text-right">{formatINR(m.averageEmployeeSalary)}</td>
                  <td className="py-2.5 px-3 text-right">{formatINRCompact(m.oneTimeWorkforceCosts)}</td>
                  <td className="py-2.5 px-3 text-right">{formatINRCompact(m.rawMaterialExpenses)}</td>
                  <td className="py-2.5 px-3 text-right">
                    {formatINRCompact(m.productionExpenses + m.administrativeExpenses)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatINRCompact(m.rentAndUtilities + m.loanRepayments + m.otherCommitments)}
                  </td>
                  <td className="py-2.5 px-3 text-right">{formatINRCompact(m.totalExpenses)}</td>
                  <td
                    className={`py-2.5 px-3 text-right ${
                      m.operatingSurplusOrDeficit < 0
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {formatINRCompact(m.operatingSurplusOrDeficit)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold ${
                      m.closingCashBalance < 0 ? 'text-red-700 dark:text-red-400' : ''
                    }`}
                  >
                    {formatINRCompact(m.closingCashBalance)}
                  </td>
                  <td className="py-2.5 px-3 text-right">{formatPct(m.payrollCoveragePct)}</td>
                  <td className="py-2.5 px-3 text-right text-red-700 dark:text-red-400">
                    {formatINRCompact(m.projectedSalaryFundingGap)}
                  </td>
                  <td className="py-2.5 pl-3 font-sans">
                    <RiskIndicator level={m.financialRiskLevel} label={m.financialRiskLevel} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
