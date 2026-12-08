import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, Info } from 'lucide-react';
import type { RiskLevel, SalaryStatus } from '../../types/domain';

export function RiskIndicator({ level, label }: { level: RiskLevel; label?: string }) {
  if (level === 'GREEN') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>{label ?? 'GREEN · Covered'}</span>
      </span>
    );
  }
  if (level === 'AMBER') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>{label ?? 'AMBER · At Risk'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <span>{label ?? 'RED · Critical'}</span>
    </span>
  );
}

export function SalaryStatusText({ status }: { status: SalaryStatus }) {
  const map: Record<SalaryStatus, string> = {
    Paid: 'text-emerald-700 dark:text-emerald-400',
    Scheduled: 'text-sky-700 dark:text-sky-400',
    Processing: 'text-indigo-700 dark:text-indigo-400',
    'Partially Paid': 'text-amber-700 dark:text-amber-400',
    Delayed: 'text-red-700 dark:text-red-400',
    Failed: 'text-red-700 dark:text-red-400',
  };
  return <span className={`font-semibold text-sm whitespace-nowrap ${map[status]}`}>{status}</span>;
}

export function KpiCard({
  label,
  value,
  subtext,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  subtext?: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'critical';
}) {
  const valueTone =
    tone === 'positive'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'warning'
      ? 'text-amber-700 dark:text-amber-400'
      : tone === 'critical'
      ? 'text-red-700 dark:text-red-400'
      : 'text-slate-900 dark:text-white';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-5">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${valueTone}`}>
        {value}
      </p>
      {subtext && (
        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{subtext}</p>
      )}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-3xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

export function NoticeBanner({
  tone = 'info',
  title,
  message,
}: {
  tone?: 'info' | 'warning' | 'critical' | 'positive';
  title: string;
  message: string;
}) {
  const styles = {
    info: 'bg-slate-50 dark:bg-[#10233E] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200',
    warning:
      'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-200',
    critical:
      'bg-red-50/80 dark:bg-red-950/30 border-red-200 dark:border-red-800/70 text-red-950 dark:text-red-200',
    positive:
      'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-200',
  }[tone];

  const Icon =
    tone === 'critical'
      ? ShieldAlert
      : tone === 'warning'
      ? AlertTriangle
      : tone === 'positive'
      ? CheckCircle2
      : Info;

  return (
    <div className={`rounded-xl border p-4 flex items-start gap-3 ${styles}`}>
      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
      <div className="text-sm leading-relaxed">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 opacity-90">{message}</p>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-10 text-center">
      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
