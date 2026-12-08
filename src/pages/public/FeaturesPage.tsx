import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Factory,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';

const MODULES = [
  {
    num: '01',
    title: 'Smart Salary Protection Mechanism',
    icon: ShieldCheck,
    summary:
      'Computes liquid cash minus essential expenses and committed obligations to reveal immediate payroll coverage and funding gaps.',
    highlights: [
      'Separates collected, expected, overdue, and uncertain receivables',
      'Distinguishes segregated cash reserves from planned reserve targets',
      'Instant GREEN / AMBER / RED risk classification on every edit',
    ],
  },
  {
    num: '02',
    title: 'AI-Powered Emergency Business Recovery Plan',
    icon: Activity,
    summary:
      'Combines deterministic financial rules with Gemini AI to prioritize collections, postponable expenses, and margin recovery.',
    highlights: [
      'Accept or reject recommendations into an assigned Recovery Action Tracker',
      'Separates estimated financial improvement from actual cash collected / saved',
      'Grounded strictly in authorized company records—never fabricates figures',
    ],
  },
  {
    num: '03',
    title: 'Production-Aware Salary Protection',
    icon: Factory,
    summary:
      'Connects shop-floor capacity, confirmed OEM orders, and spec-compatible finished goods inventory directly to payroll funding.',
    highlights: [
      'Compares Current, Demand-Based, Inventory Utilization, and Cost-Control plans',
      'Flags supplier contract minimums and non-compatible legacy stock',
      'Labels deferred purchases honestly as deferred cash outflow, not guaranteed savings',
    ],
  },
  {
    num: '04',
    title: 'Employee Early Warning & Salary Transparency Portal',
    icon: Users,
    summary:
      'Mobile-friendly personal workspace showing exact paid, pending, arrears, verified payment dates, and salary revision history.',
    highlights: [
      'Strict own-record isolation—employees never see peer salaries',
      'End-to-end grievance workflow with manager response and CEO escalation',
      'Employee AI Assistant grounded strictly in personal records and official notices',
    ],
  },
  {
    num: '05',
    title: 'Automatic Payroll Risk Detection',
    icon: AlertTriangle,
    summary:
      'Evaluates pre-payday liquidity at 30-day, 15-day, and 7-day horizons to detect impending shortages weeks ahead.',
    highlights: [
      'Deterministic shortage calculation factoring overdue invoices and prior delays',
      'Actionable management alert log with Gemini explanation support',
      'Shields employees from speculative internal risk alerts',
    ],
  },
  {
    num: '06',
    title: 'Six-Month Financial Health & Workforce Forecasting Engine',
    icon: TrendingUp,
    summary:
      'Full 17-metric month-by-month projection for Months 1–6 with an interactive Financial Future & What-If Simulator.',
    highlights: [
      'Models hiring, separations, salary increments, revenue shocks, and collection delays',
      'Applies workforce changes strictly from their effective month (never retroactively)',
      'Compares Optimistic, Realistic, Pessimistic, and saved custom scenarios with AI Consultant',
    ],
  },
];

export function FeaturesPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="max-w-3xl border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-semibold text-[#A67C23] dark:text-[#E0B95A]">Platform Capabilities</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
          Six integrated modules engineered for industrial cash-flow resilience
        </h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Every module consumes the same unified financial, payroll, and production dataset.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.num}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6"
            >
              <div className="flex items-center gap-2.5 text-[#0B1F3A] dark:text-[#E0B95A]">
                <Icon className="h-5 w-5 shrink-0" />
                <h2 className="font-display text-lg font-semibold">
                  {m.num}. {m.title}
                </h2>
              </div>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {m.summary}
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                {m.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex justify-end">
        <Link
          to="/demo"
          className="inline-flex items-center justify-center h-11 px-6 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold"
        >
          Test Modules in Interactive Demo
        </Link>
      </div>
    </div>
  );
}
