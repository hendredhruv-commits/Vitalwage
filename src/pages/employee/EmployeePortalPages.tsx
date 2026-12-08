import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, CheckCircle2, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { requestAiAnalysis } from '../../services/aiService';
import {
  EmptyState,
  KpiCard,
  NoticeBanner,
  SalaryStatusText,
  SectionHeader,
} from '../../components/common/UiPrimitives';
import { formatDate, formatDateTime, formatINR } from '../../utils/formatters';
import type { Grievance } from '../../types/domain';

function useOwnEmployeeRecords() {
  const { user } = useAuth();
  const data = useCompanyData();
  const empId = user?.employeeId ?? 'emp-001';
  const employee =
    data.dataset.employees.find((e) => e.employeeId === empId) ?? data.dataset.employees[0];
  const department = data.dataset.departments.find(
    (d) => d.departmentId === employee.departmentId
  );
  const myPayments = data.dataset.salaryPayments.filter((p) => p.employeeId === employee.employeeId);
  const latestPayment =
    myPayments.find((p) => p.payrollId === data.currentPayroll.payrollId) ?? myPayments[0];
  const myHistory = data.dataset.salaryHistory.filter((h) => h.employeeId === employee.employeeId);
  const myGrievances = data.dataset.grievances.filter((g) => g.employeeId === employee.employeeId);
  const myAnnouncements = data.dataset.announcements.filter(
    (a) => a.scope === 'company' || a.departmentId === employee.departmentId
  );
  const myNotifications = data.dataset.notifications.filter(
    (n) =>
      n.recipientUid === user?.uid ||
      n.recipientUid === employee.employeeId ||
      n.recipientUid === 'all' ||
      (n.targetDepartmentId && n.targetDepartmentId === employee.departmentId && n.type === 'announcement')
  );

  return {
    user,
    employee,
    department,
    myPayments,
    latestPayment,
    myHistory,
    myGrievances,
    myAnnouncements,
    myNotifications,
    ...data,
  };
}

export function EmployeeDashboardPage() {
  const {
    employee,
    department,
    latestPayment,
    myHistory,
    myAnnouncements,
    myGrievances,
    myNotifications,
    markNotificationRead,
  } = useOwnEmployeeRecords();

  const latestRevision = myHistory[0];
  const revisionDelta = latestRevision
    ? latestRevision.newSalary - latestRevision.previousSalary
    : 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`Welcome, ${employee.name}`}
        description={`${employee.empCode} · ${employee.designation} · ${department?.name ?? ''} · Reporting Manager: ${department?.managerName ?? 'Department Manager'}`}
        actions={
          <Link
            to="/employee/submit-grievance"
            className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold whitespace-nowrap"
          >
            Submit Salary Query
          </Link>
        }
      />

      {latestPayment && latestPayment.amountPending > 0 && (
        <NoticeBanner
          tone="warning"
          title={`Current Salary Status: ${latestPayment.status}`}
          message={
            latestPayment.verifiedExpectedDate
              ? `Paid: ${formatINR(latestPayment.amountPaid)} · Pending: ${formatINR(latestPayment.amountPending)} · Verified expected balance date: ${formatDate(latestPayment.verifiedExpectedDate)}.`
              : `Paid: ${formatINR(latestPayment.amountPaid)} · Pending: ${formatINR(latestPayment.amountPending)}. No verified balance date is currently posted.`
          }
        />
      )}

      {/* Prominent Official Salary Revision & Message from Admin + Management Note */}
      {latestRevision && (
        <div className="rounded-xl border border-[#C89B3C]/40 dark:border-[#C89B3C]/50 bg-gradient-to-br from-[#0B1F3A]/[0.03] to-[#C89B3C]/[0.08] dark:from-[#0D1B30] dark:to-[#132642] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A67C23] dark:text-[#E0B95A]">
                Official Authorized Salary Revision ({latestRevision.changeType})
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-[#0B1F3A] dark:text-white font-mono tabular-nums">
                {formatINR(latestRevision.previousSalary)} → {formatINR(latestRevision.newSalary)}{' '}
                <span
                  className={`text-sm font-semibold ${
                    revisionDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  ({revisionDelta >= 0 ? '+' : ''}
                  {formatINR(revisionDelta)} / month)
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Authorized by {latestRevision.approvedBy} · Effective {formatDate(latestRevision.effectiveDate)}
              </p>
            </div>
            <Link
              to="/employee/salary-history"
              className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] hover:underline whitespace-nowrap"
            >
              View Full Revision History →
            </Link>
          </div>

          <div className="rounded-lg bg-white dark:bg-[#081324] border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <p className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
              Official Message from Admin Department
            </p>
            <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
              {latestRevision.employeeMessage || latestRevision.reason}
            </p>
            {latestRevision.employeeMessage &&
              latestRevision.employeeMessage !== latestRevision.reason && (
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  Revision Reference: {latestRevision.reason}
                </p>
              )}
          </div>

          {latestRevision.managerNote && (
            <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-4 space-y-1">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Follow-Up Note from Management Department ({department?.name})
              </p>
              <p className="text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed">
                {latestRevision.managerNote}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Monthly Base Salary" value={formatINR(employee.monthlySalary)} />
        <KpiCard
          label="Amount Paid (Current Cycle)"
          value={formatINR(latestPayment?.amountPaid ?? 0)}
          tone="positive"
        />
        <KpiCard
          label="Amount Pending"
          value={formatINR(latestPayment?.amountPending ?? 0)}
          tone={(latestPayment?.amountPending ?? 0) > 0 ? 'warning' : 'positive'}
        />
        <KpiCard
          label="Outstanding Arrears"
          value={formatINR(latestPayment?.arrearsCarryover ?? 0)}
          subtext={
            latestPayment?.verifiedExpectedDate
              ? `Verified date: ${formatDate(latestPayment.verifiedExpectedDate)}`
              : 'Status: ' + (latestPayment?.status ?? 'Scheduled')
          }
          tone={(latestPayment?.arrearsCarryover ?? 0) > 0 ? 'critical' : 'positive'}
        />
      </div>

      {/* Live Salary & Management Notifications directly on Employee Dashboard */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Recent Salary &amp; Management Messages ({myNotifications.filter((n) => !n.read).length} Unread)
          </h2>
          <Link to="/employee/notifications" className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
            All Notifications →
          </Link>
        </div>
        {myNotifications.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No new messages from Admin or Management.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {myNotifications.slice(0, 4).map((n) => (
              <div key={n.notificationId} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.notificationId)}
                    className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] cursor-pointer whitespace-nowrap"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Official Announcements
            </h2>
            <Link to="/employee/announcements" className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
              View All →
            </Link>
          </div>
          <div className="space-y-3">
            {myAnnouncements.slice(0, 2).map((a) => (
              <div key={a.announcementId} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="text-sm font-semibold">{a.title}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{a.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              My Grievances ({myGrievances.length})
            </h2>
            <Link to="/employee/grievances" className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
              Track Status →
            </Link>
          </div>
          {myGrievances.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">You have no open grievances.</p>
          ) : (
            <div className="space-y-3">
              {myGrievances.map((g) => (
                <div key={g.grievanceId} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <p className="text-sm font-semibold">{g.subject}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 capitalize">
                    Status: {g.status.replace('_', ' ')} · Updated {formatDateTime(g.updatedAt)}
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

export function EmployeeMySalaryPage() {
  const { employee, latestPayment, department, myHistory } = useOwnEmployeeRecords();
  const latestRevision = myHistory[0];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="My Current Salary Breakdown"
        description="Official verified salary details for your personal account only."
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 max-w-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="font-display text-lg font-bold">{latestPayment?.monthLabel ?? 'Current Cycle'}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {employee.name} ({employee.empCode}) · {department?.name}
            </p>
          </div>
          <SalaryStatusText status={latestPayment?.status ?? 'Scheduled'} />
        </div>

        <dl className="space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600 dark:text-slate-400">Monthly Base Salary</dt>
            <dd className="font-mono font-semibold tabular-nums">{formatINR(employee.monthlySalary)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600 dark:text-slate-400">Amount Paid</dt>
            <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {formatINR(latestPayment?.amountPaid ?? 0)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600 dark:text-slate-400">Amount Pending</dt>
            <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
              {formatINR(latestPayment?.amountPending ?? 0)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600 dark:text-slate-400">Previous Cycle Arrears</dt>
            <dd className="font-mono font-semibold text-red-700 dark:text-red-400 tabular-nums">
              {formatINR(latestPayment?.arrearsCarryover ?? 0)}
            </dd>
          </div>
          <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
            <dt className="text-slate-600 dark:text-slate-400">Official Verified Expected Date</dt>
            <dd className="font-semibold">
              {latestPayment?.verifiedExpectedDate
                ? formatDate(latestPayment.verifiedExpectedDate)
                : 'Not yet posted'}
            </dd>
          </div>
        </dl>

        {latestRevision && (
          <div className="rounded-lg bg-slate-50 dark:bg-[#081324] border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
            <p className="font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
              Latest Salary Revision Message ({latestRevision.approvedBy})
            </p>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
              {latestRevision.employeeMessage || latestRevision.reason}
            </p>
            {latestRevision.managerNote && (
              <p className="text-emerald-800 dark:text-emerald-300 pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <span className="font-semibold">Department Manager Note:</span>{' '}
                {latestRevision.managerNote}
              </p>
            )}
          </div>
        )}

        {latestPayment?.remarks && (
          <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            Official Cycle Note: {latestPayment.remarks}
          </p>
        )}
      </div>
    </div>
  );
}

export function EmployeeSalaryHistoryPage() {
  const { myHistory } = useOwnEmployeeRecords();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="My Authorized Salary Revision History"
        description="Every approved increment, adjustment, or revision with effective date, Admin message, and Department Manager notes."
      />
      {myHistory.length === 0 ? (
        <EmptyState
          title="No Salary Revisions Recorded"
          description="Your base salary has remained unchanged since joining."
        />
      ) : (
        <div className="space-y-4">
          {myHistory.map((h) => (
            <div
              key={h.historyId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="font-semibold text-base font-mono tabular-nums">
                  {formatINR(h.previousSalary)} → {formatINR(h.newSalary)}
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                  Effective {formatDate(h.effectiveDate)} · {h.changeType}
                </span>
              </div>

              {h.employeeMessage && (
                <div className="rounded-lg bg-slate-50 dark:bg-[#081324] border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
                    Message from Admin
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {h.employeeMessage}
                  </p>
                </div>
              )}

              <p className="text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold">Authorized Reason:</span> {h.reason}
              </p>

              {h.managerNote && (
                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="font-semibold">Department Manager Note:</span> {h.managerNote}
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Authorized by: {h.approvedBy}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmployeePaymentHistoryPage() {
  const { myPayments } = useOwnEmployeeRecords();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="My Payment History"
        description="Chronological record of your personal salary disbursements."
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2 pr-4">Cycle</th>
              <th className="py-2 px-3 text-right">Salary</th>
              <th className="py-2 px-3 text-right">Paid</th>
              <th className="py-2 px-3 text-right">Pending</th>
              <th className="py-2 px-3">Paid Date</th>
              <th className="py-2 pl-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {myPayments.map((p) => (
              <tr key={p.paymentId}>
                <td className="py-3 pr-4 font-semibold">{p.monthLabel}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(p.grossSalary)}</td>
                <td className="py-3 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatINR(p.amountPaid)}
                </td>
                <td className="py-3 px-3 text-right font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatINR(p.amountPending)}
                </td>
                <td className="py-3 px-3 text-xs">{p.paidAt ? formatDate(p.paidAt) : '—'}</td>
                <td className="py-3 pl-3">
                  <SalaryStatusText status={p.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EmployeeNotificationsPage() {
  const { myNotifications, markNotificationRead } = useOwnEmployeeRecords();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Salary Notifications"
        description="Verified personal payment credits and official company notices."
      />
      {myNotifications.length === 0 ? (
        <EmptyState title="No Notifications" description="You are all caught up." />
      ) : (
        <div className="space-y-3">
          {myNotifications.map((n) => (
            <div
              key={n.notificationId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-5 flex items-start justify-between gap-4"
            >
              <div>
                <p className="font-semibold text-sm">{n.title}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.notificationId)}
                  className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] cursor-pointer whitespace-nowrap"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmployeeAnnouncementsPage() {
  const { user, myAnnouncements, acknowledgeAnnouncement } = useOwnEmployeeRecords();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Company & Department Announcements"
        description="Official notices published by senior management and your department manager."
      />
      <div className="space-y-4">
        {myAnnouncements.map((a) => {
          const acked = user ? a.acknowledgedBy.includes(user.uid) : false;
          return (
            <div
              key={a.announcementId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-2.5"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {a.scope === 'company' ? 'Company-Wide' : 'Department'} · {a.publishedBy} ·{' '}
                {formatDateTime(a.createdAt)}
              </p>
              <h3 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
                {a.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{a.body}</p>
              {a.verifiedPayDate && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Official Verified Payment Date: {formatDate(a.verifiedPayDate)}
                </p>
              )}
              <div className="pt-2">
                {acked ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Acknowledged</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => user && acknowledgeAnnouncement(a.announcementId, user)}
                    className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#132B4D] cursor-pointer"
                  >
                    Acknowledge Notice
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EmployeeSubmitGrievancePage() {
  const { user, employee, department, submitGrievance } = useOwnEmployeeRecords();
  const navigate = useNavigate();
  const [category, setCategory] = useState<Grievance['category']>('Partial Payment');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !subject.trim() || !description.trim()) return;
    submitGrievance(
      {
        employeeId: employee.employeeId,
        employeeName: employee.name,
        departmentId: employee.departmentId,
        subject: subject.trim(),
        category,
        description: description.trim(),
      },
      user
    );
    navigate('/employee/grievances');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Submit Salary Grievance or Clarification"
        description={`Routed directly to your department manager (${department?.managerName ?? 'Department Manager'}) with full timestamp tracking.`}
      />
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 max-w-2xl space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as Grievance['category'])}
            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
          >
            <option value="Salary Delay">Salary Delay</option>
            <option value="Partial Payment">Partial Payment</option>
            <option value="Arrears Clarification">Arrears Clarification</option>
            <option value="Deduction Query">Deduction Query</option>
            <option value="General">General Contact Manager</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Subject
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of your salary query..."
            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Details
          </label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your question, month, and amount in question..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer"
        >
          Submit Grievance to Manager
        </button>
      </form>
    </div>
  );
}

export function EmployeeGrievanceTrackingPage() {
  const { myGrievances } = useOwnEmployeeRecords();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="My Grievance Tracking"
        description="Track responses and escalation status for your submitted salary queries."
      />
      {myGrievances.length === 0 ? (
        <EmptyState
          title="No Submitted Grievances"
          description="You have not submitted any salary grievances."
          action={
            <Link
              to="/employee/submit-grievance"
              className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold"
            >
              Submit a Query
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {myGrievances.map((g) => (
            <div
              key={g.grievanceId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-base">{g.subject}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {g.category} · Submitted {formatDateTime(g.createdAt)}
                    {g.escalatedToCeo ? ' · Escalated to Senior Management' : ''}
                  </p>
                </div>
                <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                  {g.status.replace('_', ' ')}
                </span>
              </div>
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                {g.messages.map((m, idx) => (
                  <p key={idx} className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">{m.senderName}</span>{' '}
                    ({formatDateTime(m.timestamp)}): {m.text}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmployeeAssistantPage() {
  const { employee, latestPayment, myHistory, myAnnouncements } = useOwnEmployeeRecords();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: `Hello ${employee.name}. I can help explain your authorized personal salary record, payment status, arrears, and official company announcements. I will never guess payment dates or share any other employee's information.`,
    },
  ]);

  const ask = async (q: string) => {
    if (!q.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setLoading(true);
    const res = await requestAiAnalysis({
      task: 'employee_assistant',
      question: q,
      contextData: {
        employeeProfile: {
          name: employee.name,
          empCode: employee.empCode,
          designation: employee.designation,
          monthlySalary: employee.monthlySalary,
        },
        currentCyclePayment: latestPayment,
        authorizedSalaryHistory: myHistory,
        officialAnnouncements: myAnnouncements.map((a) => ({
          title: a.title,
          body: a.body,
          verifiedPayDate: a.verifiedPayDate,
          publishedBy: a.publishedBy,
        })),
      },
    });
    setMessages((prev) => [...prev, { role: 'assistant', text: res.text }]);
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Employee Salary Assistant"
        description="Ask questions about your own verified salary record and official company notices."
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 max-w-3xl space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            'Why is my salary status Partially Paid this month?',
            'When is my verified expected balance payment date?',
            'Summarize my authorized salary increments.',
          ].map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => ask(q)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-[#C89B3C] cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-3 max-h-96 overflow-y-auto py-2">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg p-3.5 text-sm ${
                m.role === 'user'
                  ? 'bg-[#0B1F3A] text-white ml-8'
                  : 'bg-slate-100 dark:bg-[#10233E] text-slate-800 dark:text-slate-100 mr-8'
              }`}
            >
              {m.role === 'assistant' && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A67C23] dark:text-[#E0B95A] mb-1">
                  <Bot className="h-3.5 w-3.5" />
                  <span>VITALWAGE Assistant</span>
                </div>
              )}
              <p className="whitespace-pre-line">{m.text}</p>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about your salary, arrears, or official announcements..."
            className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{loading ? '...' : 'Ask'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function EmployeeProfilePage() {
  const { user, employee, department } = useOwnEmployeeRecords();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="My Employment Profile"
        description="Verified personal employment details stored in company payroll records."
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 max-w-xl">
        <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
          {[
            ['Full Name', employee.name],
            ['Employee ID', employee.empCode],
            ['Department', department?.name ?? '—'],
            ['Reporting Manager', department?.managerName ?? '—'],
            ['Designation', employee.designation],
            ['Join Date', formatDate(employee.joinDate)],
            ['Email', user?.email ?? '—'],
            ['Salary Bank Account', employee.bankAccountMasked],
            ['Employment Status', employee.status],
          ].map(([k, v]) => (
            <div key={k} className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
              <dd className="font-medium capitalize">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
