import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Calculator, RotateCcw, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { requestAiAnalysis } from '../../services/aiService';
import { simulateProductionScenarios } from '../../engines/productionEngine';
import {
  EmptyState,
  KpiCard,
  NoticeBanner,
  RiskIndicator,
  SalaryStatusText,
  SectionHeader,
} from '../../components/common/UiPrimitives';
import { formatDate, formatDateTime, formatINR, formatNumber, formatPct } from '../../utils/formatters';

function useManagerScope() {
  const { user } = useAuth();
  const data = useCompanyData();
  const deptId = user?.departmentId ?? 'dept-production';
  const department =
    data.dataset.departments.find((d) => d.departmentId === deptId) ?? data.dataset.departments[0];
  const deptEmployees = data.dataset.employees.filter((e) => e.departmentId === deptId);
  const deptEmpIds = new Set(deptEmployees.map((e) => e.employeeId));
  const deptPayments = data.dataset.salaryPayments.filter(
    (p) => p.departmentId === deptId && p.payrollId === data.currentPayroll.payrollId
  );
  const deptSalaryHistory = data.dataset.salaryHistory.filter((h) => deptEmpIds.has(h.employeeId));
  const deptInventory = data.dataset.inventory.filter(
    (i) => i.departmentId === deptId || (deptId === 'dept-production' && i.departmentId === 'dept-dispatch')
  );
  const deptActions = data.dataset.recoveryActions.filter((a) => a.departmentId === deptId);
  const deptInstructions = data.dataset.managementInstructions.filter(
    (i) => i.departmentId === deptId
  );
  const deptGrievances = data.dataset.grievances.filter((g) => g.departmentId === deptId);
  const deptAnnouncements = data.dataset.announcements.filter(
    (a) => a.scope === 'company' || a.departmentId === deptId
  );
  const deptNotifications = data.dataset.notifications.filter(
    (n) =>
      n.recipientUid === user?.uid ||
      (n.targetRole === 'manager' && n.targetDepartmentId === deptId)
  );

  return {
    user,
    deptId,
    department,
    deptEmployees,
    deptPayments,
    deptSalaryHistory,
    deptInventory,
    deptActions,
    deptInstructions,
    deptGrievances,
    deptAnnouncements,
    deptNotifications,
    ...data,
  };
}

export function ManagerOverviewPage() {
  const {
    department,
    dataset,
    deptEmployees,
    deptSalaryHistory,
    deptInstructions,
    deptActions,
    deptGrievances,
    deptNotifications,
    markNotificationRead,
  } = useManagerScope();

  const completionPct =
    department.monthlyPayrollLiability > 0
      ? (department.monthlyPayrollPaid / department.monthlyPayrollLiability) * 100
      : 100;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`${department.name} — Department Overview`}
        description={`Scoped strictly to your assigned department (${department.headcount} employees). Live synced with Admin Department approvals and your team's Employee Salary Portals.`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Department Headcount"
          value={`${department.headcount} Staff`}
          subtext={`Monthly budget: ${formatINR(department.monthlyBudget)}`}
        />
        <KpiCard
          label="Dept Monthly Payroll"
          value={formatINR(department.monthlyPayrollLiability)}
          subtext={`Completion: ${formatPct(completionPct)}`}
        />
        <KpiCard
          label="Salary Paid / Pending"
          value={formatINR(department.monthlyPayrollPaid)}
          subtext={`Pending: ${formatINR(department.monthlyPayrollPending)} · Arrears: ${formatINR(department.salaryArrears)}`}
          tone={department.monthlyPayrollPending > 0 ? 'warning' : 'positive'}
        />
        <KpiCard
          label="Operational Efficiency"
          value={formatPct(department.operationalEfficiencyPct)}
          subtext={
            department.productionTargetUnits > 0
              ? `${formatNumber(department.actualProductionUnits)} / ${formatNumber(department.productionTargetUnits)} units`
              : `Open directives: ${deptInstructions.length}`
          }
        />
      </div>

      {/* Connected Admin Salary Revisions & Department Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Admin Authorized Salary Revisions ({deptSalaryHistory.length})
            </h2>
            <Link
              to="/manager/payroll"
              className="text-xs font-semibold text-[#0B1F3A] dark:text-[#E0B95A] whitespace-nowrap"
            >
              Manage &amp; Add Note →
            </Link>
          </div>
          {deptSalaryHistory.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No Admin-authorized salary revisions recorded for your department yet.
            </p>
          ) : (
            <div className="space-y-3">
              {deptSalaryHistory.slice(0, 3).map((h) => {
                const emp = deptEmployees.find((e) => e.employeeId === h.employeeId);
                return (
                  <div
                    key={h.historyId}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">
                        {emp?.name ?? h.employeeId} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatINR(h.previousSalary)} → {formatINR(h.newSalary)}
                        </span>
                      </p>
                      <span
                        className={`text-[11px] font-semibold ${
                          h.acknowledgedByManager
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {h.acknowledgedByManager ? 'Acknowledged' : 'Action Needed'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">Message to Employee:</span>{' '}
                      {h.employeeMessage || h.reason}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Approved by {h.approvedBy} · Effective {formatDate(h.effectiveDate)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Department Alerts &amp; Portal Feed ({deptNotifications.filter((n) => !n.read).length} Unread)
          </h2>
          {deptNotifications.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No recent cross-portal alerts for your department.
            </p>
          ) : (
            <div className="space-y-2.5">
              {deptNotifications.slice(0, 4).map((n) => (
                <div
                  key={n.notificationId}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.notificationId)}
                      className="text-[11px] font-semibold text-[#0B1F3A] dark:text-[#E0B95A] cursor-pointer whitespace-nowrap"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-3">
            Active CEO Directives ({deptInstructions.length})
          </h2>
          {deptInstructions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No active CEO directives.</p>
          ) : (
            <div className="space-y-3">
              {deptInstructions.map((i) => (
                <div
                  key={i.instructionId}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <p className="text-sm font-semibold">{i.title}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Due {formatDate(i.dueDate)} · Status: {i.status} · Progress: {i.progressPct}%
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-3">
            Department Operations Snapshot
          </h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Assigned Recovery Actions</dt>
              <dd className="font-mono font-semibold tabular-nums">{deptActions.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Department Employee Grievances</dt>
              <dd className="font-mono font-semibold tabular-nums">{deptGrievances.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Plant Confirmed Demand</dt>
              <dd className="font-mono font-semibold tabular-nums">
                {formatNumber(dataset.productionRecord.confirmedDemandUnits)} units
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Delivery Deadline</dt>
              <dd className="font-mono font-semibold">
                {formatDate(dataset.productionRecord.deliveryDeadline)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

export function ManagerEmployeesPage() {
  const { department, deptEmployees } = useManagerScope();
  return (
    <div className="space-y-6">
      <SectionHeader
        title={`${department.name} — Department Employees`}
        description="Showing named sample employees assigned strictly to your department."
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2.5 pr-4">Emp Code</th>
              <th className="py-2.5 px-3">Name</th>
              <th className="py-2.5 px-3">Designation</th>
              <th className="py-2.5 px-3">Join Date</th>
              <th className="py-2.5 pl-3 text-right">Monthly Salary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {deptEmployees.map((emp) => (
              <tr key={emp.employeeId}>
                <td className="py-3 pr-4 font-mono text-xs">{emp.empCode}</td>
                <td className="py-3 px-3 font-semibold">{emp.name}</td>
                <td className="py-3 px-3 text-slate-600 dark:text-slate-400">{emp.designation}</td>
                <td className="py-3 px-3 text-xs">{formatDate(emp.joinDate)}</td>
                <td className="py-3 pl-3 text-right font-mono tabular-nums">
                  {formatINR(emp.monthlySalary)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ManagerPayrollPage() {
  const {
    user,
    deptId,
    department,
    deptEmployees,
    deptPayments,
    deptSalaryHistory,
    addManagerSalaryNote,
    submitWorkforceProposal,
  } = useManagerScope();

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [noteFeedback, setNoteFeedback] = useState('');
  const [recEmpId, setRecEmpId] = useState(deptEmployees[0]?.employeeId ?? '');
  const [recType, setRecType] = useState<'salary_increment' | 'salary_reduction'>('salary_increment');
  const [recProposedSalary, setRecProposedSalary] = useState(
    (deptEmployees[0]?.monthlySalary ?? 20000) + 1500
  );
  const [recJustification, setRecJustification] = useState('');
  const [recFeedback, setRecFeedback] = useState('');

  const completionPct =
    department.monthlyPayrollLiability > 0
      ? (department.monthlyPayrollPaid / department.monthlyPayrollLiability) * 100
      : 100;

  const handleSelectRecEmp = (empId: string) => {
    setRecEmpId(empId);
    const emp = deptEmployees.find((e) => e.employeeId === empId);
    if (emp) setRecProposedSalary(emp.monthlySalary + 1500);
  };

  const handleRecommendRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !recJustification.trim()) return;
    const emp = deptEmployees.find((em) => em.employeeId === recEmpId);
    if (!emp) return;
    const delta = recProposedSalary - emp.monthlySalary;
    submitWorkforceProposal(
      {
        departmentId: deptId,
        submittedBy: `${user.displayName} (${department.name})`,
        type: recType,
        title: `Salary ${recType === 'salary_increment' ? 'Increment' : 'Revision'} Request for ${emp.name} (${emp.empCode})`,
        summary: recJustification.trim(),
        monthlyFinancialImpactInr: delta,
        targetEmployeeId: emp.employeeId,
        proposedSalary: recProposedSalary,
      },
      user
    );
    setRecJustification('');
    setRecFeedback(
      `Recommendation for ${emp.name} (${formatINR(emp.monthlySalary)} → ${formatINR(recProposedSalary)}) sent directly to Admin Department → Employee Salaries for CEO approval.`
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`${department.name} — Department Payroll`}
        description="Department payroll completion, Admin-authorized salary revisions with employee communication, and salary revision recommendations to Admin."
      />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <KpiCard label="Dept Payroll Requirement" value={formatINR(department.monthlyPayrollLiability)} />
        <KpiCard label="Salary Paid" value={formatINR(department.monthlyPayrollPaid)} tone="positive" />
        <KpiCard label="Salary Pending" value={formatINR(department.monthlyPayrollPending)} tone="warning" />
        <KpiCard
          label="Completion / Arrears"
          value={formatPct(completionPct)}
          subtext={`Arrears: ${formatINR(department.salaryArrears)}`}
        />
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Current Cycle Disbursements
        </h2>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2 pr-4">Employee</th>
              <th className="py-2 px-3 text-right">Gross</th>
              <th className="py-2 px-3 text-right">Paid</th>
              <th className="py-2 px-3 text-right">Pending</th>
              <th className="py-2 px-3 text-right">Arrears</th>
              <th className="py-2 pl-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {deptPayments.map((p) => {
              const emp = deptEmployees.find((e) => e.employeeId === p.employeeId);
              return (
                <tr key={p.paymentId}>
                  <td className="py-3 pr-4">
                    <p className="font-medium">{emp?.name ?? p.employeeId}</p>
                    {p.remarks && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md truncate">
                        {p.remarks}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(p.grossSalary)}</td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatINR(p.amountPaid)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                    {formatINR(p.amountPending)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(p.arrearsCarryover)}</td>
                  <td className="py-3 pl-3">
                    <SalaryStatusText status={p.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Authorized Department Salary Change History with Manager Follow-Up Note */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Authorized Department Salary Change History &amp; Employee Sync
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Revisions approved by Admin appear here automatically. Acknowledge and add a follow-up note to display directly on the employee&apos;s Salary Portal Dashboard.
          </p>
        </div>

        {noteFeedback && (
          <NoticeBanner tone="positive" title="Synced to Employee & Admin Portals" message={noteFeedback} />
        )}

        {deptSalaryHistory.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No recent revisions in this department.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {deptSalaryHistory.map((h) => {
              const emp = deptEmployees.find((e) => e.employeeId === h.employeeId);
              return (
                <div key={h.historyId} className="py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {emp?.name ?? h.employeeId} ({emp?.empCode}) ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatINR(h.previousSalary)} → {formatINR(h.newSalary)}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {h.reason} · Approved by {h.approvedBy}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-mono text-slate-500 dark:text-slate-400">
                        Effective {formatDate(h.effectiveDate)}
                      </p>
                      <p
                        className={
                          h.acknowledgedByManager
                            ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                            : 'font-semibold text-amber-700 dark:text-amber-400'
                        }
                      >
                        {h.acknowledgedByManager ? 'Acknowledged by Management' : 'Pending Acknowledgement'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-[#081324] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs">
                    <p className="text-slate-700 dark:text-slate-200">
                      <span className="font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
                        Admin Message to Employee:
                      </span>{' '}
                      {h.employeeMessage || h.reason}
                    </p>
                    {h.managerNote && (
                      <p className="text-emerald-800 dark:text-emerald-300 pt-1 border-t border-slate-200 dark:border-slate-800">
                        <span className="font-semibold">Your Follow-Up Note (Visible to Employee):</span>{' '}
                        {h.managerNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={noteDrafts[h.historyId] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [h.historyId]: e.target.value }))
                      }
                      placeholder={`Write a follow-up message for ${emp?.name ?? 'employee'}'s portal...`}
                      className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) return;
                        addManagerSalaryNote({
                          historyId: h.historyId,
                          managerNote:
                            noteDrafts[h.historyId]?.trim() ||
                            'Acknowledged by Department Management. Congratulations and please reach out if you need any payroll clarification.',
                          actor: user,
                        });
                        setNoteDrafts((prev) => ({ ...prev, [h.historyId]: '' }));
                        setNoteFeedback(
                          `Manager acknowledgement and follow-up note sent to ${emp?.name ?? 'employee'}'s Salary Portal Dashboard.`
                        );
                      }}
                      className="h-9 px-3.5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {h.acknowledgedByManager ? 'Update Employee Note' : 'Acknowledge & Send Note'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recommend Employee Salary Revision to Admin */}
      <form
        onSubmit={handleRecommendRevision}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Recommend Employee Salary Revision to Admin Department
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submit an employee-specific salary revision proposal directly to the Admin Department&apos;s Authorized Salary Revisions queue.
          </p>
        </div>

        {recFeedback && (
          <NoticeBanner tone="info" title="Sent to Admin Department" message={recFeedback} />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Department Employee</label>
            <select
              value={recEmpId}
              onChange={(e) => handleSelectRecEmp(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              {deptEmployees.map((emp) => (
                <option key={emp.employeeId} value={emp.employeeId}>
                  {emp.empCode} — {emp.name} ({formatINR(emp.monthlySalary)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Recommendation Type</label>
            <select
              value={recType}
              onChange={(e) =>
                setRecType(e.target.value as 'salary_increment' | 'salary_reduction')
              }
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              <option value="salary_increment">Salary Increment</option>
              <option value="salary_reduction">Salary Revision / Reduction</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">
              Proposed Monthly Salary (₹)
            </label>
            <input
              type="number"
              min={5000}
              step={500}
              required
              value={recProposedSalary}
              onChange={(e) => setRecProposedSalary(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <textarea
          rows={2}
          required
          value={recJustification}
          onChange={(e) => setRecJustification(e.target.value)}
          placeholder="Explain performance impact, skill grade, or operational reason for Admin review..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
        />

        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          Send Salary Recommendation to Admin
        </button>
      </form>
    </div>
  );
}

export function ManagerProductionPage() {
  const { user, dataset, currentPayroll, productionScenarios, updateProductionRecord } =
    useManagerScope();
  const prod = dataset.productionRecord;

  const [draft, setDraft] = useState({
    capacityUnits: prod.capacityUnits,
    confirmedDemandUnits: prod.confirmedDemandUnits,
    currentProductionUnits: prod.currentProductionUnits,
    plannedRawMaterialPurchases: prod.plannedRawMaterialPurchases,
    rawMaterialCostPerUnit: prod.rawMaterialCostPerUnit,
    efficiencyPct: prod.efficiencyPct,
  });
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setDraft({
      capacityUnits: prod.capacityUnits,
      confirmedDemandUnits: prod.confirmedDemandUnits,
      currentProductionUnits: prod.currentProductionUnits,
      plannedRawMaterialPurchases: prod.plannedRawMaterialPurchases,
      rawMaterialCostPerUnit: prod.rawMaterialCostPerUnit,
      efficiencyPct: prod.efficiencyPct,
    });
  }, [
    prod.capacityUnits,
    prod.confirmedDemandUnits,
    prod.currentProductionUnits,
    prod.plannedRawMaterialPurchases,
    prod.rawMaterialCostPerUnit,
    prod.efficiencyPct,
  ]);

  const hasUnsavedChanges =
    draft.capacityUnits !== prod.capacityUnits ||
    draft.confirmedDemandUnits !== prod.confirmedDemandUnits ||
    draft.currentProductionUnits !== prod.currentProductionUnits ||
    draft.plannedRawMaterialPurchases !== prod.plannedRawMaterialPurchases ||
    draft.rawMaterialCostPerUnit !== prod.rawMaterialCostPerUnit ||
    draft.efficiencyPct !== prod.efficiencyPct;

  const handleResetDraft = () => {
    setDraft({
      capacityUnits: prod.capacityUnits,
      confirmedDemandUnits: prod.confirmedDemandUnits,
      currentProductionUnits: prod.currentProductionUnits,
      plannedRawMaterialPurchases: prod.plannedRawMaterialPurchases,
      rawMaterialCostPerUnit: prod.rawMaterialCostPerUnit,
      efficiencyPct: prod.efficiencyPct,
    });
    setSavedNotice('');
  };

  const handleSaveAndCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const sanitized = {
      capacityUnits: Math.max(0, draft.capacityUnits),
      confirmedDemandUnits: Math.max(0, draft.confirmedDemandUnits),
      currentProductionUnits: Math.max(0, draft.currentProductionUnits),
      plannedRawMaterialPurchases: Math.max(0, draft.plannedRawMaterialPurchases),
      rawMaterialCostPerUnit: Math.max(0, draft.rawMaterialCostPerUnit),
      efficiencyPct: Math.min(100, Math.max(0, draft.efficiencyPct)),
    };
    updateProductionRecord(sanitized, user);
    const recalculated = simulateProductionScenarios({
      capacityUnits: sanitized.capacityUnits,
      confirmedDemandUnits: sanitized.confirmedDemandUnits,
      currentProductionUnits: sanitized.currentProductionUnits,
      finishedGoodsInventoryUnits: prod.finishedGoodsInventoryUnits,
      usableFinishedGoodsUnits: prod.usableFinishedGoodsUnits,
      rawMaterialInventoryValue: prod.rawMaterialInventoryValue,
      rawMaterialCostPerUnit: sanitized.rawMaterialCostPerUnit,
      productionOverheadPerUnit: prod.productionOverheadPerUnit,
      sellingPricePerUnit: prod.sellingPricePerUnit,
      plannedRawMaterialPurchases: sanitized.plannedRawMaterialPurchases,
      supplierCommitmentMinimum: prod.supplierCommitmentMinimum,
      monthlyPayroll: currentPayroll.totalLiability,
      availableCash:
        dataset.financialRecord.availableCash + dataset.financialRecord.segregatedPayrollReserve,
      essentialNonProductionCommitments:
        dataset.financialRecord.essentialOpEx + dataset.financialRecord.otherCommitments,
    });
    const currentOutcome = recalculated[0];
    setSavedNotice(
      `Production plan saved & recalculated. Current Plan Output: ${formatNumber(currentOutcome.plannedProductionUnits)} units · Expected Production Cost: ${formatINR(currentOutcome.expectedProductionCosts)} · Expected Revenue: ${formatINR(currentOutcome.expectedRevenue)} · Payroll Coverage: ${formatPct(currentOutcome.payrollCoveragePct)}. Synced live to Admin Production Analysis & Department Overview.`
    );
  };

  // Calculated metrics based on saved production record (recalculated immediately on Save & Calculate)
  const currentScenario = productionScenarios[0];
  const bestScenario = useMemo(
    () =>
      [...productionScenarios].sort(
        (a, b) => b.projectedCashLeftForPayroll - a.projectedCashLeftForPayroll
      )[0],
    [productionScenarios]
  );

  const capacityUtilizationPct =
    prod.capacityUnits > 0 ? (prod.currentProductionUnits / prod.capacityUnits) * 100 : 0;
  const outputVsDemandDelta = prod.currentProductionUnits - prod.confirmedDemandUnits;
  const effectiveUnitsAtEfficiency = Math.round(
    (prod.currentProductionUnits * prod.efficiencyPct) / 100
  );
  const totalRequiredRawMaterialCost = prod.currentProductionUnits * prod.rawMaterialCostPerUnit;
  const unitGrossMargin =
    prod.sellingPricePerUnit - prod.rawMaterialCostPerUnit - prod.productionOverheadPerUnit;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Production Management"
        description="Edit shop-floor targets, confirmed demand, and raw material purchasing, then click Save & Calculate to compute exact production costs, revenue, and payroll cash impact."
      />

      {savedNotice && (
        <NoticeBanner tone="positive" title="Saved & Recalculated" message={savedNotice} />
      )}

      {hasUnsavedChanges && (
        <NoticeBanner
          tone="warning"
          title="Unsaved Production Inputs"
          message="You have modified production parameters. Click Save & Calculate Production Plan below to commit changes and recalculate all cost, revenue, and payroll impact figures."
        />
      )}

      <form
        onSubmit={handleSaveAndCalculate}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(
            [
              ['capacityUnits', 'Monthly Capacity (Units)'],
              ['confirmedDemandUnits', 'Confirmed Customer Demand (Units)'],
              ['currentProductionUnits', 'Scheduled Production Output (Units)'],
              ['plannedRawMaterialPurchases', 'Planned Raw Material Purchases (₹)'],
              ['rawMaterialCostPerUnit', 'Raw Material Cost / Unit (₹)'],
              ['efficiencyPct', 'Operational Efficiency (%)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {label}
              </label>
              <input
                type="number"
                min={0}
                max={key === 'efficiencyPct' ? 100 : undefined}
                value={draft[key]}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    [key]: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 font-mono text-sm tabular-nums"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Selling Price: <span className="font-mono font-semibold">{formatINR(prod.sellingPricePerUnit)}/unit</span>{' '}
            · Overhead: <span className="font-mono font-semibold">{formatINR(prod.productionOverheadPerUnit)}/unit</span>{' '}
            · Usable Finished Stock: <span className="font-mono font-semibold">{formatNumber(prod.usableFinishedGoodsUnits)} units</span>
          </p>
          <div className="flex items-center gap-2.5">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132B4D] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Changes</span>
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Calculator className="h-4 w-4" />
              <span>Save &amp; Calculate Production Plan</span>
            </button>
          </div>
        </div>
      </form>

      {/* Calculated Production & Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Capacity Utilization"
          value={formatPct(capacityUtilizationPct)}
          subtext={`${formatNumber(prod.currentProductionUnits)} / ${formatNumber(prod.capacityUnits)} units · Effective @ ${prod.efficiencyPct}%: ${formatNumber(effectiveUnitsAtEfficiency)}`}
          tone={capacityUtilizationPct > 100 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Output vs Demand Balance"
          value={`${outputVsDemandDelta >= 0 ? '+' : ''}${formatNumber(outputVsDemandDelta)} units`}
          subtext={
            outputVsDemandDelta > 0
              ? 'Overproduction above confirmed orders'
              : outputVsDemandDelta < 0
              ? 'Net balance covered from usable stock / shortfall'
              : 'Exactly matched to confirmed demand'
          }
          tone={outputVsDemandDelta === 0 ? 'positive' : 'warning'}
        />
        <KpiCard
          label="Calculated Production Cost"
          value={formatINR(currentScenario.expectedProductionCosts)}
          subtext={`RM Required: ${formatINR(totalRequiredRawMaterialCost)} · Unit Margin: ${formatINR(unitGrossMargin)}`}
        />
        <KpiCard
          label="Projected Payroll Coverage"
          value={formatPct(currentScenario.payrollCoveragePct)}
          subtext={`Cash for Payroll: ${formatINR(currentScenario.projectedCashLeftForPayroll)} · Best Plan: ${bestScenario.name}`}
          tone={
            currentScenario.riskLevel === 'GREEN'
              ? 'positive'
              : currentScenario.riskLevel === 'AMBER'
              ? 'warning'
              : 'critical'
          }
        />
      </div>

      {/* Calculated 4-Scenario Production & Cash Impact Comparison */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Calculated Production Scenarios &amp; Payroll Liquidity Impact
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Deterministic calculation using saved production inputs, usable inventory ({formatNumber(prod.usableFinishedGoodsUnits)} units), and supplier minimum floor ({formatINR(prod.supplierCommitmentMinimum)}).
          </p>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2.5 pr-4">Production Scenario</th>
              <th className="py-2.5 px-3 text-right">Build Units</th>
              <th className="py-2.5 px-3 text-right">Stock Used</th>
              <th className="py-2.5 px-3 text-right">RM Purchase</th>
              <th className="py-2.5 px-3 text-right">Expected Revenue</th>
              <th className="py-2.5 px-3 text-right">Cash for Payroll</th>
              <th className="py-2.5 px-3 text-right">Payroll Coverage</th>
              <th className="py-2.5 pl-3">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {productionScenarios.map((sc) => (
              <tr key={sc.id}>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-slate-900 dark:text-white">{sc.name}</p>
                  {sc.payrollFundingImpactVsCurrent !== 0 && (
                    <p
                      className={`text-[11px] font-mono tabular-nums ${
                        sc.payrollFundingImpactVsCurrent > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {sc.payrollFundingImpactVsCurrent > 0 ? '+' : ''}
                      {formatINR(sc.payrollFundingImpactVsCurrent)} vs Current Plan
                    </p>
                  )}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatNumber(sc.plannedProductionUnits)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatNumber(sc.inventoryUtilizedUnits)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINR(sc.additionalRawMaterialPurchases)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINR(sc.expectedRevenue)}
                </td>
                <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                  {formatINR(sc.projectedCashLeftForPayroll)}
                </td>
                <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                  {formatPct(sc.payrollCoveragePct)}
                </td>
                <td className="py-3 pl-3">
                  <RiskIndicator level={sc.riskLevel} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ManagerInventoryPage() {
  const { user, deptInventory, updateInventoryItem } = useManagerScope();
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Inventory Management"
        description="Track raw materials and finished goods stock including spec-compatible usable units for confirmed OEM orders."
      />
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2 pr-4">SKU & Item</th>
              <th className="py-2 px-3">Type</th>
              <th className="py-2 px-3 text-right">Total Units</th>
              <th className="py-2 px-3 text-right">Spec-Usable Units</th>
              <th className="py-2 px-3 text-right">Unit Cost</th>
              <th className="py-2 pl-3 text-right">Stock Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {deptInventory.map((item) => (
              <tr key={item.itemId}>
                <td className="py-3 pr-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{item.sku}</p>
                </td>
                <td className="py-3 px-3 text-xs capitalize">{item.type.replace('_', ' ')}</td>
                <td className="py-3 px-3 text-right">
                  <input
                    type="number"
                    min={0}
                    value={item.quantityUnits}
                    onChange={(e) =>
                      user &&
                      updateInventoryItem(
                        item.itemId,
                        { quantityUnits: Math.max(0, Number(e.target.value) || 0) },
                        user
                      )
                    }
                    className="w-24 h-8 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2 text-right font-mono text-xs tabular-nums"
                  />
                </td>
                <td className="py-3 px-3 text-right">
                  <input
                    type="number"
                    min={0}
                    max={item.quantityUnits}
                    value={item.usableForConfirmedOrdersUnits}
                    onChange={(e) =>
                      user &&
                      updateInventoryItem(
                        item.itemId,
                        {
                          usableForConfirmedOrdersUnits: Math.min(
                            item.quantityUnits,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        },
                        user
                      )
                    }
                    className="w-24 h-8 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2 text-right font-mono text-xs tabular-nums"
                  />
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINR(item.unitCost)}
                </td>
                <td className="py-3 pl-3 text-right font-mono font-semibold tabular-nums">
                  {formatINR(item.quantityUnits * item.unitCost)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type RecoveryActionDraft = {
  status: 'open' | 'in_progress' | 'completed';
  progressPct: number;
  actualCashCollectedInr: number;
  actualExpensesSavedInr: number;
  notes: string;
};

export function ManagerRecoveryPage() {
  const { user, deptActions, salaryProtection, updateRecoveryAction } = useManagerScope();

  const buildDraftMap = () => {
    const map: Record<string, RecoveryActionDraft> = {};
    for (const act of deptActions) {
      map[act.actionId] = {
        status: act.status,
        progressPct: act.progressPct,
        actualCashCollectedInr: act.actualCashCollectedInr,
        actualExpensesSavedInr: act.actualExpensesSavedInr,
        notes: act.notes,
      };
    }
    return map;
  };

  const [drafts, setDrafts] = useState<Record<string, RecoveryActionDraft>>(() => buildDraftMap());
  const [feedback, setFeedback] = useState('');

  // Sync any newly assigned actions into local drafts without clobbering existing edits
  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, RecoveryActionDraft> = { ...prev };
      for (const act of deptActions) {
        if (!next[act.actionId]) {
          next[act.actionId] = {
            status: act.status,
            progressPct: act.progressPct,
            actualCashCollectedInr: act.actualCashCollectedInr,
            actualExpensesSavedInr: act.actualExpensesSavedInr,
            notes: act.notes,
          };
        }
      }
      return next;
    });
  }, [deptActions]);

  const isActionDirty = (actId: string) => {
    const act = deptActions.find((a) => a.actionId === actId);
    const d = drafts[actId];
    if (!act || !d) return false;
    return (
      d.status !== act.status ||
      d.progressPct !== act.progressPct ||
      d.actualCashCollectedInr !== act.actualCashCollectedInr ||
      d.actualExpensesSavedInr !== act.actualExpensesSavedInr ||
      d.notes !== act.notes
    );
  };

  const anyDirty = deptActions.some((a) => isActionDirty(a.actionId));

  const patchDraft = (actionId: string, patch: Partial<RecoveryActionDraft>) => {
    setDrafts((prev) => {
      const current = prev[actionId];
      if (!current) return prev;
      return {
        ...prev,
        [actionId]: { ...current, ...patch },
      };
    });
  };

  const handleSaveSingle = (actionId: string) => {
    if (!user) return;
    const act = deptActions.find((a) => a.actionId === actionId);
    const d = drafts[actionId];
    if (!act || !d) return;

    const cleanCash = Math.max(0, d.actualCashCollectedInr);
    const cleanSavings = Math.max(0, d.actualExpensesSavedInr);
    const totalRecovered = cleanCash + cleanSavings;
    const pctAchieved =
      act.estimatedImpactInr > 0 ? (totalRecovered / act.estimatedImpactInr) * 100 : 100;

    updateRecoveryAction(
      actionId,
      {
        status: d.status,
        progressPct: d.status === 'completed' ? 100 : Math.min(100, Math.max(0, d.progressPct)),
        actualCashCollectedInr: cleanCash,
        actualExpensesSavedInr: cleanSavings,
        notes: d.notes.trim(),
      },
      user
    );

    setFeedback(
      `Saved & calculated "${act.title}": Verified Recovery ${formatINR(totalRecovered)} (${formatPct(pctAchieved)} of ${formatINR(act.estimatedImpactInr)} target). Synced live to CEO Business Recovery.`
    );
  };

  const handleSaveAll = () => {
    if (!user) return;
    let totalSavedCash = 0;
    let totalSavedExp = 0;
    let totalTarget = 0;

    for (const act of deptActions) {
      const d = drafts[act.actionId];
      if (!d) continue;
      const cleanCash = Math.max(0, d.actualCashCollectedInr);
      const cleanSavings = Math.max(0, d.actualExpensesSavedInr);
      totalSavedCash += cleanCash;
      totalSavedExp += cleanSavings;
      totalTarget += act.estimatedImpactInr;

      updateRecoveryAction(
        act.actionId,
        {
          status: d.status,
          progressPct: d.status === 'completed' ? 100 : Math.min(100, Math.max(0, d.progressPct)),
          actualCashCollectedInr: cleanCash,
          actualExpensesSavedInr: cleanSavings,
          notes: d.notes.trim(),
        },
        user
      );
    }

    const totalRecovered = totalSavedCash + totalSavedExp;
    const overallPct = totalTarget > 0 ? (totalRecovered / totalTarget) * 100 : 100;
    setFeedback(
      `Saved & recalculated all ${deptActions.length} department recovery actions. Total Verified Recovery: ${formatINR(totalRecovered)} (${formatPct(overallPct)} of ${formatINR(totalTarget)} target).`
    );
  };

  const handleResetAll = () => {
    setDrafts(buildDraftMap());
    setFeedback('');
  };

  // Calculated totals from saved department recovery actions
  const totalEstimatedTarget = deptActions.reduce((s, a) => s + a.estimatedImpactInr, 0);
  const totalActualCash = deptActions.reduce((s, a) => s + a.actualCashCollectedInr, 0);
  const totalActualSavings = deptActions.reduce((s, a) => s + a.actualExpensesSavedInr, 0);
  const totalVerifiedRecovery = totalActualCash + totalActualSavings;
  const overallAchievementPct =
    totalEstimatedTarget > 0 ? (totalVerifiedRecovery / totalEstimatedTarget) * 100 : 0;
  const remainingTargetGap = Math.max(0, totalEstimatedTarget - totalVerifiedRecovery);
  const avgProgressPct =
    deptActions.length > 0
      ? deptActions.reduce((s, a) => s + a.progressPct, 0) / deptActions.length
      : 0;
  const salaryGapReliefPct =
    salaryProtection.salaryFundingGap > 0
      ? Math.min(100, (totalVerifiedRecovery / salaryProtection.salaryFundingGap) * 100)
      : 100;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Department Recovery Action Tracker"
        description="Enter verified cash collected and expenses saved, then click Save & Calculate to update recovery achievement, remaining gap, and CEO payroll relief figures."
        actions={
          deptActions.length > 0 ? (
            <div className="flex items-center gap-2">
              {anyDirty && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveAll}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Save className="h-4 w-4" />
                <span>Save &amp; Calculate All</span>
              </button>
            </div>
          ) : undefined
        }
      />

      {feedback && (
        <NoticeBanner tone="positive" title="Recovery Totals Saved & Calculated" message={feedback} />
      )}

      {anyDirty && (
        <NoticeBanner
          tone="warning"
          title="Unsaved Recovery Updates"
          message="You have unsaved recovery entries. Click Save & Calculate on an action card or Save & Calculate All to update totals and sync with the Admin Department."
        />
      )}

      {deptActions.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Estimated Recovery Target"
            value={formatINR(totalEstimatedTarget)}
            subtext={`Avg Execution Progress: ${formatPct(avgProgressPct)}`}
          />
          <KpiCard
            label="Verified Total Recovered"
            value={formatINR(totalVerifiedRecovery)}
            subtext={`Cash: ${formatINR(totalActualCash)} · Saved: ${formatINR(totalActualSavings)}`}
            tone="positive"
          />
          <KpiCard
            label="Target Achievement Rate"
            value={formatPct(overallAchievementPct)}
            subtext={`Remaining Gap: ${formatINR(remainingTargetGap)}`}
            tone={overallAchievementPct >= 75 ? 'positive' : overallAchievementPct >= 40 ? 'warning' : 'critical'}
          />
          <KpiCard
            label="Payroll Gap Relief"
            value={formatPct(salaryGapReliefPct)}
            subtext={
              salaryProtection.salaryFundingGap > 0
                ? `Against ${formatINR(salaryProtection.salaryFundingGap)} company salary gap`
                : 'Current payroll gap fully covered'
            }
            tone={salaryGapReliefPct >= 50 ? 'positive' : 'warning'}
          />
        </div>
      )}

      {deptActions.length === 0 ? (
        <EmptyState
          title="No Recovery Actions Assigned Yet"
          description="When the CEO approves recovery recommendations for your department, they will appear here."
        />
      ) : (
        <div className="space-y-4">
          {deptActions.map((act) => {
            const d = drafts[act.actionId] ?? {
              status: act.status,
              progressPct: act.progressPct,
              actualCashCollectedInr: act.actualCashCollectedInr,
              actualExpensesSavedInr: act.actualExpensesSavedInr,
              notes: act.notes,
            };
            const dirty = isActionDirty(act.actionId);
            const savedTotal = act.actualCashCollectedInr + act.actualExpensesSavedInr;
            const savedPct =
              act.estimatedImpactInr > 0 ? (savedTotal / act.estimatedImpactInr) * 100 : 100;
            const savedGap = Math.max(0, act.estimatedImpactInr - savedTotal);

            return (
              <div
                key={act.actionId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold">{act.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Deadline {formatDate(act.deadline)} · Estimated Target:{' '}
                      <span className="font-mono font-semibold">{formatINR(act.estimatedImpactInr)}</span>
                      {dirty ? ' · Unsaved edits' : ''}
                    </p>
                  </div>
                  <select
                    value={d.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as 'open' | 'in_progress' | 'completed';
                      patchDraft(act.actionId, {
                        status: nextStatus,
                        progressPct: nextStatus === 'completed' ? 100 : d.progressPct,
                      });
                    }}
                    className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs font-semibold"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-500 mb-1">Progress ({d.progressPct}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={d.progressPct}
                      onChange={(e) =>
                        patchDraft(act.actionId, { progressPct: Number(e.target.value) })
                      }
                      className="w-full accent-[#C89B3C]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">Actual Cash Collected (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={d.actualCashCollectedInr}
                      onChange={(e) =>
                        patchDraft(act.actionId, {
                          actualCashCollectedInr: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">Actual Expenses Saved (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={d.actualExpensesSavedInr}
                      onChange={(e) =>
                        patchDraft(act.actionId, {
                          actualExpensesSavedInr: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block text-slate-500 mb-1">Execution Notes</label>
                  <input
                    type="text"
                    value={d.notes}
                    onChange={(e) => patchDraft(act.actionId, { notes: e.target.value })}
                    placeholder="Add invoice reference, customer commitment, or cost-saving confirmation..."
                    className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs"
                  />
                </div>

                {/* Calculated Action Outcome Strip + Save & Calculate Button */}
                <div className="rounded-lg bg-slate-50 dark:bg-[#081324] border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="grid grid-cols-3 gap-4 text-xs flex-1">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Saved Verified Impact</p>
                      <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatINR(savedTotal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Target Achieved</p>
                      <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatPct(savedPct)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Remaining Gap</p>
                      <p className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatINR(savedGap)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveSingle(act.actionId)}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>Save &amp; Calculate</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ManagerInstructionsPage() {
  const { user, deptInstructions, updateInstruction } = useManagerScope();
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <SectionHeader
        title="CEO Instructions & Directives"
        description="Acknowledge senior management directives and submit progress updates directly back to the CEO portal."
      />
      {deptInstructions.length === 0 ? (
        <EmptyState
          title="No CEO Instructions"
          description="Directives issued by senior management to your department will appear here."
        />
      ) : (
        <div className="space-y-4">
          {deptInstructions.map((inst) => (
            <div
              key={inst.instructionId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-base font-semibold">{inst.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Issued by {inst.issuedBy} · Priority: {inst.priority} · Due:{' '}
                    {formatDate(inst.dueDate)}
                  </p>
                </div>
                <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                  {inst.status.replace('_', ' ')} · {inst.progressPct}%
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{inst.directive}</p>

              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <input
                  type="text"
                  placeholder="Progress update for CEO..."
                  value={notes[inst.instructionId] ?? ''}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [inst.instructionId]: e.target.value }))
                  }
                  className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs"
                />
                {inst.status === 'issued' && (
                  <button
                    type="button"
                    onClick={() =>
                      user &&
                      updateInstruction(
                        inst.instructionId,
                        'acknowledged',
                        25,
                        notes[inst.instructionId] || 'Directive acknowledged.',
                        user
                      )
                    }
                    className="h-9 px-3.5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Acknowledge
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!user) return;
                    updateInstruction(
                      inst.instructionId,
                      'in_progress',
                      Math.min(90, inst.progressPct + 25),
                      notes[inst.instructionId] || 'Submitted progress report.',
                      user
                    );
                    setNotes((prev) => ({ ...prev, [inst.instructionId]: '' }));
                  }}
                  className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Log Progress
                </button>
                <button
                  type="button"
                  onClick={() =>
                    user &&
                    updateInstruction(
                      inst.instructionId,
                      'completed',
                      100,
                      notes[inst.instructionId] || 'Marked completed.',
                      user
                    )
                  }
                  className="h-9 px-3.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Complete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ManagerReportsPage() {
  const { user, deptId, department, dataset, deptActions, submitWorkforceProposal } =
    useManagerScope();
  const [type, setType] = useState<'hiring' | 'salary_increment' | 'department_report'>('department_report');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [impact, setImpact] = useState(0);
  const [aiSummary, setAiSummary] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const deptProposals = dataset.workforceProposals.filter((p) => p.departmentId === deptId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !summary.trim()) return;
    submitWorkforceProposal(
      {
        departmentId: deptId,
        submittedBy: user.displayName,
        type,
        title: title.trim(),
        summary: summary.trim(),
        monthlyFinancialImpactInr: impact,
      },
      user
    );
    setTitle('');
    setSummary('');
    setImpact(0);
  };

  const summarizeDeptWithAi = async () => {
    setAiLoading(true);
    const res = await requestAiAnalysis({
      task: 'report_summary',
      contextData: { department, recoveryActions: deptActions, proposals: deptProposals },
    });
    setAiSummary(res.text);
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Department Reports & Workforce Proposals"
        description="Submit department progress reports, hiring requests, or salary increment proposals for CEO review."
        actions={
          <button
            type="button"
            disabled={aiLoading}
            onClick={summarizeDeptWithAi}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Bot className="h-4 w-4" />
            <span>{aiLoading ? 'Summarizing...' : 'AI Report Summary'}</span>
          </button>
        }
      />

      {aiSummary && (
        <NoticeBanner tone="info" title="AI Department Management Summary" message={aiSummary} />
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Submit New Report or Proposal to CEO
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Submission Type</label>
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as 'hiring' | 'salary_increment' | 'department_report')
              }
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              <option value="department_report">Department Progress Report</option>
              <option value="hiring">Hiring Proposal</option>
              <option value="salary_increment">Salary Increment Proposal</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">
              Estimated Monthly Financial Impact (₹)
            </label>
            <input
              type="number"
              value={impact}
              onChange={(e) => setImpact(Number(e.target.value) || 0)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 font-mono text-sm tabular-nums"
            />
          </div>
        </div>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Proposal or report title..."
          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
        />
        <textarea
          rows={3}
          required
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Provide factual justification, timeline, and operational impact..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
        />
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer"
        >
          Submit to Senior Management
        </button>
      </form>

      <div className="space-y-3">
        {deptProposals.map((p) => (
          <div
            key={p.proposalId}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-sm">{p.title}</p>
              <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                {p.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{p.summary}</p>
            {p.ceoNote && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                CEO Response: {p.ceoNote}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ManagerGrievancesPage() {
  const { user, deptGrievances, respondToGrievance } = useManagerScope();
  const [replies, setReplies] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Department Employee Grievances"
        description="Respond to salary queries from employees in your department or escalate hardship cases to the CEO."
      />
      {deptGrievances.length === 0 ? (
        <EmptyState
          title="No Department Grievances"
          description="Employee salary clarifications submitted in your department will appear here."
        />
      ) : (
        <div className="space-y-4">
          {deptGrievances.map((g) => (
            <div
              key={g.grievanceId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-base">{g.subject}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {g.employeeName} · {g.category} · {formatDateTime(g.createdAt)}
                  </p>
                </div>
                <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                  {g.status.replace('_', ' ')}
                </span>
              </div>
              <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
                {g.messages.map((m, idx) => (
                  <p key={idx} className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">{m.senderName}</span>
                    : {m.text}
                  </p>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <input
                  type="text"
                  placeholder="Write response to employee..."
                  value={replies[g.grievanceId] ?? ''}
                  onChange={(e) =>
                    setReplies((prev) => ({ ...prev, [g.grievanceId]: e.target.value }))
                  }
                  className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!user) return;
                    respondToGrievance(
                      g.grievanceId,
                      replies[g.grievanceId] || 'Reviewed by Department Manager.',
                      'under_review',
                      false,
                      user
                    );
                    setReplies((prev) => ({ ...prev, [g.grievanceId]: '' }));
                  }}
                  className="h-9 px-3.5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Send Reply
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) return;
                    respondToGrievance(
                      g.grievanceId,
                      replies[g.grievanceId] || 'Escalated to CEO for priority review.',
                      'escalated',
                      true,
                      user
                    );
                    setReplies((prev) => ({ ...prev, [g.grievanceId]: '' }));
                  }}
                  className="h-9 px-3.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Escalate to CEO
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ManagerAnnouncementsPage() {
  const { user, deptId, department, deptAnnouncements, publishAnnouncement } = useManagerScope();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !body.trim()) return;
    publishAnnouncement(
      {
        scope: 'department',
        departmentId: deptId,
        title: title.trim(),
        body: body.trim(),
        category: 'operations',
        publishedBy: `${user.displayName} (${user.title})`,
        publishedByRole: 'manager',
      },
      user
    );
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`${department.name} — Announcements`}
        description="Publish approved department notices to your team and view company-wide updates."
      />

      <form
        onSubmit={handlePublish}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
      >
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Publish Approved Department Announcement
        </h2>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Announcement title..."
          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
        />
        <textarea
          rows={3}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Operational or shift update for department staff..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
        />
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer"
        >
          Publish to Department
        </button>
      </form>

      <div className="space-y-3">
        {deptAnnouncements.map((a) => (
          <div
            key={a.announcementId}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-5"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {a.scope === 'company' ? 'Company-Wide' : department.name} · {a.publishedBy} ·{' '}
              {formatDateTime(a.createdAt)}
            </p>
            <h3 className="mt-1 font-semibold text-base">{a.title}</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{a.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
