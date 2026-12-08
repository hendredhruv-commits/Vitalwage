import { Link } from 'react-router-dom';
import { ShieldCheck, Scale, Layers } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-semibold text-[#A67C23] dark:text-[#E0B95A]">About VITALWAGE</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
          Built for manufacturing enterprises balancing operational recovery and workforce trust.
        </h1>
        <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Manufacturing businesses frequently face liquidity crunches triggered by delayed OEM
          payments, raw material price volatility, overproduction, and unplanned commitments. When
          traditional accounting and payroll tools operate in silos, management discovers a salary
          shortage days before payday—eroding employee trust and disrupting shop-floor output.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <ShieldCheck className="h-5 w-5 text-[#C89B3C]" />
          <h2 className="mt-3 font-display text-base font-semibold text-[#0B1F3A] dark:text-white">
            Deterministic Math First
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Every rupee of salary funding coverage, production cash outflow, and 6-month cash
            projection is computed by transparent TypeScript formulas—never guessed by an LLM.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <Layers className="h-5 w-5 text-[#C89B3C]" />
          <h2 className="mt-3 font-display text-base font-semibold text-[#0B1F3A] dark:text-white">
            One Shared Data Model
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Payroll liabilities, customer receivables, inventory, and production schedules flow
            across all three portals without double-counting expenses or exposing confidential data.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <Scale className="h-5 w-5 text-[#C89B3C]" />
          <h2 className="mt-3 font-display text-base font-semibold text-[#0B1F3A] dark:text-white">
            Governance & Honesty
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            VITALWAGE is a decision-support platform. It cannot guarantee salaries, prevent
            bankruptcy, or legally determine insolvency, and all salary changes require formal
            management approval and audit logging.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0B1F3A] dark:text-white">
            Explore the live Shree Industries Pvt. Ltd. demonstration
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Test every module across CEO, Middle Management, and Employee accounts right now.
          </p>
        </div>
        <Link
          to="/demo"
          className="inline-flex items-center justify-center h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold whitespace-nowrap"
        >
          Open Demo Access
        </Link>
      </div>
    </div>
  );
}
