import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import {
  KpiCard,
  NoticeBanner,
  SalaryStatusText,
  SectionHeader,
} from '../../components/common/UiPrimitives';
import { formatDate, formatDateTime, formatINR, formatPct } from '../../utils/formatters';
import {
  listCompanyFirestoreUsers,
  updateFirestoreUserRole,
} from '../../services/firestoreUserService';
import type { AppUser, UserRole } from '../../types/domain';

export function CeoWorkforcePage() {
  const { user } = useAuth();
  const { dataset, reviewWorkforceProposal } = useCompanyData();
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Workforce Management & Department Proposals"
        description="Review department headcount, operational efficiency, and pending hiring or salary proposals submitted by middle management."
      />

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Department Workforce Breakdown (Total: {dataset.company.totalHeadcount} Employees)
        </h2>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2.5 pr-4">Department</th>
              <th className="py-2.5 px-3">Manager</th>
              <th className="py-2.5 px-3 text-right">Headcount</th>
              <th className="py-2.5 px-3 text-right">Monthly Payroll</th>
              <th className="py-2.5 px-3 text-right">Budget</th>
              <th className="py-2.5 pl-3 text-right">Efficiency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {dataset.departments.map((d) => (
              <tr key={d.departmentId}>
                <td className="py-3 pr-4 font-semibold">{d.name}</td>
                <td className="py-3 px-3 text-slate-600 dark:text-slate-400">{d.managerName}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">{d.headcount}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINR(d.monthlyPayrollLiability)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINR(d.monthlyBudget)}
                </td>
                <td className="py-3 pl-3 text-right font-mono tabular-nums">
                  {formatPct(d.operationalEfficiencyPct)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Hiring, Salary & Department Proposals ({dataset.workforceProposals.length})
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {dataset.workforceProposals.map((p) => (
            <div key={p.proposalId} className="py-4 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{p.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Submitted by {p.submittedBy} · Type: {p.type.replace('_', ' ')} · Monthly
                    Impact:{' '}
                    <span className="font-mono tabular-nums">
                      {formatINR(p.monthlyFinancialImpactInr)}
                    </span>
                  </p>
                </div>
                <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                  {p.status}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{p.summary}</p>
              {p.status === 'pending' ? (
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Executive decision note..."
                    value={notes[p.proposalId] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [p.proposalId]: e.target.value }))}
                    className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      user &&
                      reviewWorkforceProposal(
                        p.proposalId,
                        'approved',
                        notes[p.proposalId] || 'Approved by CEO.',
                        user
                      )
                    }
                    className="h-9 px-3.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      user &&
                      reviewWorkforceProposal(
                        p.proposalId,
                        'rejected',
                        notes[p.proposalId] || 'Deferred due to liquidity priority.',
                        user
                      )
                    }
                    className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                p.ceoNote && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    CEO Note: {p.ceoNote}
                  </p>
                )
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CeoEmployeeSalariesPage() {
  const { user } = useAuth();
  const { dataset, currentPayroll, approveEmployeeSalaryChange } = useCompanyData();

  const [selectedEmpId, setSelectedEmpId] = useState(dataset.employees[0]?.employeeId ?? '');
  const [newSalary, setNewSalary] = useState(dataset.employees[0]?.monthlySalary ?? 20000);
  const [changeType, setChangeType] = useState<'increment' | 'reduction' | 'adjustment'>('increment');
  const [reason, setReason] = useState('');
  const [employeeMessage, setEmployeeMessage] = useState('');
  const [legalNote, setLegalNote] = useState('');
  const [activeProposalId, setActiveProposalId] = useState<string>('');
  const [feedback, setFeedback] = useState('');

  const selectedEmployee = dataset.employees.find((e) => e.employeeId === selectedEmpId);
  const selectedDepartment = selectedEmployee
    ? dataset.departments.find((d) => d.departmentId === selectedEmployee.departmentId)
    : undefined;

  const pendingSalaryProposals = dataset.workforceProposals.filter(
    (p) =>
      p.status === 'pending' &&
      (p.type === 'salary_increment' || p.type === 'salary_reduction')
  );

  const handleSelect = (empId: string) => {
    setSelectedEmpId(empId);
    setActiveProposalId('');
    const emp = dataset.employees.find((e) => e.employeeId === empId);
    if (emp) setNewSalary(emp.monthlySalary);
  };

  const handleLoadProposal = (proposalId: string) => {
    const prop = dataset.workforceProposals.find((p) => p.proposalId === proposalId);
    if (!prop) return;
    setActiveProposalId(prop.proposalId);
    if (prop.targetEmployeeId) {
      setSelectedEmpId(prop.targetEmployeeId);
      const emp = dataset.employees.find((e) => e.employeeId === prop.targetEmployeeId);
      if (emp) {
        setNewSalary(
          prop.proposedSalary ?? Math.max(5000, emp.monthlySalary + prop.monthlyFinancialImpactInr)
        );
      }
    }
    setChangeType(prop.type === 'salary_reduction' ? 'reduction' : 'increment');
    setReason(prop.title);
    setEmployeeMessage(
      `Based on your department manager's recommendation (${prop.submittedBy}), your monthly salary revision has been approved. ${prop.summary}`
    );
    setFeedback(`Loaded Management recommendation "${prop.title}" into the Authorized Salary Revision form.`);
  };

  const handleApproveChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedEmployee || !reason.trim()) return;
    if (changeType === 'reduction' && !legalNote.trim()) {
      setFeedback('Salary reductions require a documented legal & consent review note.');
      return;
    }
    const previousSalary = selectedEmployee.monthlySalary;
    approveEmployeeSalaryChange({
      employeeId: selectedEmpId,
      newSalary,
      changeType,
      reason: reason.trim(),
      employeeMessage: employeeMessage.trim() || undefined,
      legalReviewNote: legalNote.trim() || undefined,
      proposalId: activeProposalId || undefined,
      actor: user,
    });
    setReason('');
    setEmployeeMessage('');
    setLegalNote('');
    setActiveProposalId('');
    setFeedback(
      `Approved ${changeType} for ${selectedEmployee.name} (${formatINR(previousSalary)} → ${formatINR(newSalary)}). Live message & updated salary synced directly to ${selectedEmployee.name}'s Employee Salary Portal Dashboard and ${selectedDepartment?.managerName ?? 'Department Manager'}'s Management Portal.`
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Employee Salary Overview & Authorized Revisions"
        description="Permission-controlled executive view of employee payroll records. Approved revisions and employee messages sync live to the Management Department and Employee Salary Portal Dashboard."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard label="Total Monthly Payroll" value={formatINR(currentPayroll.totalLiability)} />
        <KpiCard label="Paid This Cycle" value={formatINR(currentPayroll.totalPaid)} tone="positive" />
        <KpiCard
          label="Pending + Arrears"
          value={formatINR(currentPayroll.totalPending + currentPayroll.totalArrears)}
          tone="warning"
        />
      </div>

      {/* Pending Management Salary Revision Recommendations */}
      {pendingSalaryProposals.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-5 space-y-3">
          <div>
            <h2 className="font-display text-sm font-bold text-[#0B1F3A] dark:text-white">
              Pending Salary Revision Requests from Management Department ({pendingSalaryProposals.length})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Load a department manager&apos;s salary recommendation directly into the revision approval form below.
            </p>
          </div>
          <div className="space-y-2.5">
            {pendingSalaryProposals.map((p) => {
              const targetEmp = p.targetEmployeeId
                ? dataset.employees.find((e) => e.employeeId === p.targetEmployeeId)
                : undefined;
              return (
                <div
                  key={p.proposalId}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {p.title}
                      {targetEmp ? ` · ${targetEmp.name} (${targetEmp.empCode})` : ''}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Recommended by {p.submittedBy} · Monthly Impact:{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {p.monthlyFinancialImpactInr >= 0 ? '+' : ''}
                        {formatINR(p.monthlyFinancialImpactInr)}
                      </span>
                      {p.proposedSalary ? ` · Proposed Salary: ${formatINR(p.proposedSalary)}` : ''}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{p.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadProposal(p.proposalId)}
                    className="h-9 px-3.5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Load into Revision Form
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Employee Payments Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 overflow-x-auto">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Current Cycle Employee Disbursement Status ({currentPayroll.monthLabel})
        </h2>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2.5 pr-4">Employee</th>
              <th className="py-2.5 px-3">Department</th>
              <th className="py-2.5 px-3 text-right">Monthly Salary</th>
              <th className="py-2.5 px-3 text-right">Paid</th>
              <th className="py-2.5 px-3 text-right">Pending</th>
              <th className="py-2.5 px-3 text-right">Arrears</th>
              <th className="py-2.5 pl-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {dataset.employees.map((emp) => {
              const pay = dataset.salaryPayments.find(
                (p) => p.employeeId === emp.employeeId && p.payrollId === currentPayroll.payrollId
              );
              const dept = dataset.departments.find((d) => d.departmentId === emp.departmentId);
              return (
                <tr key={emp.employeeId}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{emp.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {emp.empCode} · {emp.designation}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-xs">{dept?.name}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatINR(emp.monthlySalary)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatINR(pay?.amountPaid ?? 0)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                    {formatINR(pay?.amountPending ?? 0)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-red-700 dark:text-red-400 tabular-nums">
                    {formatINR(pay?.arrearsCarryover ?? 0)}
                  </td>
                  <td className="py-3 pl-3">
                    <SalaryStatusText status={pay?.status ?? 'Scheduled'} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Authorized Salary Change Form */}
      <form
        onSubmit={handleApproveChange}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Approve Authorized Salary Revision (Audit Logged)
            </h2>
            {selectedEmployee && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Connected portals notified on approval:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {selectedEmployee.name} ({selectedEmployee.empCode})
                </span>{' '}
                (Employee Salary Portal) &amp;{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {selectedDepartment?.managerName ?? 'Department Manager'}
                </span>{' '}
                ({selectedDepartment?.name ?? 'Management Department'})
              </p>
            )}
          </div>
          {activeProposalId && (
            <button
              type="button"
              onClick={() => setActiveProposalId('')}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Unlink Proposal
            </button>
          )}
        </div>

        {feedback && <NoticeBanner tone="positive" title="Salary Governance & Portal Sync" message={feedback} />}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Employee</label>
            <select
              value={selectedEmpId}
              onChange={(e) => handleSelect(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              {dataset.employees.map((e) => (
                <option key={e.employeeId} value={e.employeeId}>
                  {e.empCode} — {e.name} ({formatINR(e.monthlySalary)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Revision Type</label>
            <select
              value={changeType}
              onChange={(e) => setChangeType(e.target.value as 'increment' | 'reduction' | 'adjustment')}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              <option value="increment">Increment</option>
              <option value="adjustment">Grade Adjustment</option>
              <option value="reduction">Reduction (Requires Legal Review)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">New Monthly Salary (₹)</label>
            <input
              type="number"
              min={5000}
              step={500}
              required
              value={newSalary}
              onChange={(e) => setNewSalary(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">
              Authorized Reason (Audit &amp; Payroll Summary)
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Annual appraisal or verified grade change"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">
              Legal / HR Compliance Note (Required for Reductions)
            </label>
            <input
              type="text"
              value={legalNote}
              onChange={(e) => setLegalNote(e.target.value)}
              placeholder="Written consent & statutory compliance reference"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Message to Employee (Displayed Directly on Employee Salary Portal Dashboard &amp; Management Portal)
          </label>
          <textarea
            rows={3}
            value={employeeMessage}
            onChange={(e) => setEmployeeMessage(e.target.value)}
            placeholder="Write a clear message to the employee explaining this salary revision (e.g., Congratulations on your performance increment—effective immediately in this payroll cycle...)"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            If left blank, the Authorized Reason above will be displayed as the official message on the employee&apos;s portal.
          </p>
        </div>

        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          Approve &amp; Send to Employee &amp; Management Portals
        </button>
      </form>

      {/* Recent Authorized Salary Revisions & Portal Messages Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Authorized Salary Revisions &amp; Cross-Portal Message Log ({dataset.salaryHistory.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tracks every revision sent to the Employee Salary Portal along with Department Manager acknowledgements.
          </p>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {dataset.salaryHistory.map((h) => {
            const emp = dataset.employees.find((e) => e.employeeId === h.employeeId);
            const dept = emp
              ? dataset.departments.find((d) => d.departmentId === emp.departmentId)
              : undefined;
            const delta = h.newSalary - h.previousSalary;
            return (
              <div key={h.historyId} className="py-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {emp?.name ?? h.employeeId}{' '}
                      <span className="font-normal text-xs text-slate-500 dark:text-slate-400">
                        ({emp?.empCode} · {dept?.name})
                      </span>
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {formatINR(h.previousSalary)} → {formatINR(h.newSalary)} (
                      {delta >= 0 ? '+' : ''}
                      {formatINR(delta)} · {h.changeType})
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                    <p>Effective {formatDate(h.effectiveDate)}</p>
                    <p className={h.acknowledgedByManager ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400 font-semibold'}>
                      {h.acknowledgedByManager
                        ? 'Acknowledged by Management'
                        : 'Pending Management Acknowledgement'}
                    </p>
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-[#081324] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs">
                  <p className="text-slate-700 dark:text-slate-200">
                    <span className="font-semibold text-[#0B1F3A] dark:text-[#E0B95A]">
                      Message Shown on Employee Portal:
                    </span>{' '}
                    {h.employeeMessage || h.reason}
                  </p>
                  {h.employeeMessage && h.employeeMessage !== h.reason && (
                    <p className="text-slate-500 dark:text-slate-400">
                      <span className="font-semibold">Audit Reason:</span> {h.reason}
                    </p>
                  )}
                  {h.managerNote && (
                    <p className="text-emerald-800 dark:text-emerald-300 pt-1 border-t border-slate-200 dark:border-slate-800">
                      <span className="font-semibold">Department Manager Follow-Up:</span> {h.managerNote}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CeoCommunicationPage() {
  const { user } = useAuth();
  const { dataset, issueInstruction } = useCompanyData();
  const [departmentId, setDepartmentId] = useState('dept-production');
  const [title, setTitle] = useState('');
  const [directive, setDirective] = useState('');
  const [priority, setPriority] = useState<'Urgent' | 'High' | 'Normal'>('High');
  const [dueDate, setDueDate] = useState('2026-12-20');

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !directive.trim()) return;
    const dept = dataset.departments.find((d) => d.departmentId === departmentId);
    issueInstruction(
      {
        departmentId,
        title: title.trim(),
        directive: directive.trim(),
        priority,
        issuedBy: `${user.displayName} (CEO)`,
        assignedManagerUid: dept?.managerUid ?? 'usr-mgr-prod',
        assignedManagerName: dept?.managerName ?? 'Department Manager',
        dueDate,
      },
      user
    );
    setTitle('');
    setDirective('');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Management Directives & Department Communication"
        description="Issue structured directives to middle management and monitor acknowledgements and progress updates in real time."
      />

      <form
        onSubmit={handleIssue}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Issue New Department Instruction
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Target Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              {dataset.departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {d.name} ({d.managerName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'Urgent' | 'High' | 'Normal')}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Normal">Normal</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            />
          </div>
        </div>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Directive title..."
          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
        />
        <textarea
          rows={3}
          required
          value={directive}
          onChange={(e) => setDirective(e.target.value)}
          placeholder="Specific operational or cash-flow action required..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
        />
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer"
        >
          Send Directive to Manager
        </button>
      </form>

      <div className="space-y-4">
        {dataset.managementInstructions.map((inst) => (
          <div
            key={inst.instructionId}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-base font-semibold text-slate-900 dark:text-white">{inst.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assigned to {inst.assignedManagerName} · Priority: {inst.priority} · Due:{' '}
                  {formatDate(inst.dueDate)}
                </p>
              </div>
              <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                {inst.status.replace('_', ' ')} · {inst.progressPct}%
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{inst.directive}</p>
            {inst.updates.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Manager Progress Updates
                </p>
                {inst.updates.map((u, idx) => (
                  <p key={idx} className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">{u.authorName}</span> ({formatDateTime(u.timestamp)}):{' '}
                    {u.text}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CeoAnnouncementsPage() {
  const { user } = useAuth();
  const { dataset, publishAnnouncement } = useCompanyData();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'salary' | 'operations' | 'general'>('salary');
  const [verifiedPayDate, setVerifiedPayDate] = useState('');

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !body.trim()) return;
    publishAnnouncement(
      {
        scope: 'company',
        title: title.trim(),
        body: body.trim(),
        category,
        publishedBy: `${user.displayName} (CEO)`,
        publishedByRole: 'ceo',
        verifiedPayDate: verifiedPayDate || undefined,
      },
      user
    );
    setTitle('');
    setBody('');
    setVerifiedPayDate('');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Official Company Announcements"
        description="Publish verified salary timelines and company updates visible to managers and employees."
      />

      <form
        onSubmit={handlePublish}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Publish Official Company-Wide Announcement
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'salary' | 'operations' | 'general')}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            >
              <option value="salary">Salary & Disbursement</option>
              <option value="operations">Operations</option>
              <option value="general">General</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-400 mb-1">
              Verified Payment Date (Optional — Only if Confirmed)
            </label>
            <input
              type="date"
              value={verifiedPayDate}
              onChange={(e) => setVerifiedPayDate(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
            />
          </div>
        </div>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Announcement headline..."
          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm"
        />
        <textarea
          rows={3}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Transparent, factual message to employees..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] p-3 text-sm"
        />
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer"
        >
          Publish Announcement
        </button>
      </form>

      <div className="space-y-4">
        {dataset.announcements.map((a) => (
          <div
            key={a.announcementId}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {a.scope === 'company' ? 'Company-Wide' : 'Department'} · {a.category} ·{' '}
              {formatDateTime(a.createdAt)} · Acknowledged by {a.acknowledgedBy.length} user(s)
            </p>
            <h3 className="mt-1 font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              {a.title}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{a.body}</p>
            {a.verifiedPayDate && (
              <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Verified Expected Payment Date: {formatDate(a.verifiedPayDate)}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CeoGrievancesPage() {
  const { user } = useAuth();
  const { dataset, respondToGrievance } = useCompanyData();
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Employee Grievances & Escalations"
        description="Monitor company-wide salary clarifications and resolve grievances escalated by department managers."
      />

      <div className="space-y-4">
        {dataset.grievances.map((g) => (
          <div
            key={g.grievanceId}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-base font-semibold text-slate-900 dark:text-white">{g.subject}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {g.employeeName} · {g.category} · Created {formatDateTime(g.createdAt)}
                  {g.escalatedToCeo ? ' · Escalated to CEO' : ''}
                </p>
              </div>
              <span className="text-xs font-semibold capitalize text-[#A67C23] dark:text-[#E0B95A]">
                {g.status.replace('_', ' ')}
              </span>
            </div>

            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              {g.messages.map((m, idx) => (
                <div key={idx} className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-white">{m.senderName}</span>{' '}
                  ({m.senderRole}) · {formatDateTime(m.timestamp)}: {m.text}
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="text"
                placeholder="Write executive resolution or response..."
                value={replyText[g.grievanceId] ?? ''}
                onChange={(e) =>
                  setReplyText((prev) => ({ ...prev, [g.grievanceId]: e.target.value }))
                }
                className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!user) return;
                  respondToGrievance(
                    g.grievanceId,
                    replyText[g.grievanceId] || 'Reviewed by CEO.',
                    'resolved',
                    g.escalatedToCeo,
                    user
                  );
                  setReplyText((prev) => ({ ...prev, [g.grievanceId]: '' }));
                }}
                className="h-9 px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Reply & Mark Resolved
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CeoSettingsPage() {
  const { user, authSource } = useAuth();
  const { dataset, resetDemoData } = useCompanyData();
  const [firestoreUsers, setFirestoreUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState<string | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);

  useEffect(() => {
    if (authSource !== 'firebase' || !user) return;
    let active = true;
    setLoadingUsers(true);
    listCompanyFirestoreUsers(user.companyId)
      .then((rows) => {
        if (active) setFirestoreUsers(rows);
      })
      .catch((err) => {
        console.error('Failed to load Firestore users:', err);
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [authSource, user]);

  const handleRoleUpdate = async (target: AppUser, nextRole: UserRole) => {
    setSavingUid(target.uid);
    setRoleFeedback(null);
    try {
      const nextTitle =
        nextRole === 'ceo'
          ? 'Executive Administrator (CEO)'
          : nextRole === 'manager'
          ? 'Department Manager'
          : 'Manufacturing Associate';

      await updateFirestoreUserRole(target.uid, {
        role: nextRole,
        title: nextTitle,
        departmentId:
          nextRole === 'ceo' ? undefined : target.departmentId || 'dept-production',
        employeeId: nextRole === 'employee' ? target.employeeId || 'emp-01' : undefined,
        isActive: target.isActive,
      });

      setFirestoreUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, role: nextRole, title: nextTitle } : u
        )
      );
      setRoleFeedback(`Updated Firestore role for ${target.displayName} to ${nextRole.toUpperCase()}.`);
    } catch (err) {
      setRoleFeedback(
        err instanceof Error ? err.message : 'Unable to update Firestore user role.'
      );
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Platform Settings, Environment & Audit Logs"
        description="Review active authentication and storage mode, manage Firestore user roles, reset demo state, and inspect the audit trail."
        actions={
          <button
            type="button"
            onClick={resetDemoData}
            className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
          >
            Reset Demo Dataset
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-2 text-sm">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Company &amp; Authentication Mode
          </h2>
          <p>
            <span className="text-slate-500 dark:text-slate-400">Company:</span>{' '}
            <span className="font-semibold">{dataset.company.name}</span>
          </p>
          <p>
            <span className="text-slate-500 dark:text-slate-400">Industry:</span>{' '}
            {dataset.company.industry}
          </p>
          <p>
            <span className="text-slate-500 dark:text-slate-400">Active Session:</span>{' '}
            <span className="font-semibold">
              {authSource === 'firebase'
                ? 'Firebase Authentication + Cloud Firestore RBAC'
                : 'Local Demo Mode (Shree Industries Seed)'}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
            AI requests route strictly through server-side `/api/ai/analyze` using server
            environment secrets. API keys are never exposed in client bundles.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-2 text-sm">
          <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
            Governance Boundaries
          </h2>
          <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li>VITALWAGE is a decision-support platform and does not guarantee wage disbursements.</li>
            <li>Simulations never modify live company financials or employee payroll records.</li>
            <li>Department sign-in requires verified role matching against Cloud Firestore `/users`.</li>
          </ul>
        </div>
      </div>

      {/* Firestore RBAC Role Directory (Active when signed in via Firebase Auth) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Cloud Firestore User Role Directory (RBAC)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assign department access roles (`ceo`, `manager`, `employee`) stored in `/users/{'{uid}'}`.
            </p>
          </div>
        </div>

        {roleFeedback && <NoticeBanner tone="info" title="RBAC Update" message={roleFeedback} />}

        {authSource !== 'firebase' ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Sign in through <span className="font-semibold">Admin Department</span> using Firebase
            Authentication to inspect and manage live Cloud Firestore user roles.
          </p>
        ) : loadingUsers ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading Firestore users...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-4">User</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Assigned Role</th>
                  <th className="py-2 pl-3 text-right">Department Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {firestoreUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-2.5 pr-4 font-semibold">{u.displayName}</td>
                    <td className="py-2.5 px-3 font-mono">{u.email}</td>
                    <td className="py-2.5 px-3 uppercase font-semibold">{u.role}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <select
                        aria-label={`Assign role for ${u.displayName}`}
                        value={u.role}
                        disabled={savingUid === u.uid || u.uid === user?.uid}
                        onChange={(e) => handleRoleUpdate(u, e.target.value as UserRole)}
                        className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2.5 text-xs"
                      >
                        <option value="ceo">Admin Department (CEO)</option>
                        <option value="manager">Management Department</option>
                        <option value="employee">Workers &amp; Employees</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white mb-4">
          Governance Audit Trail ({dataset.auditLogs.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 px-3">Actor</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 pl-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dataset.auditLogs.map((log) => (
                <tr key={log.logId}>
                  <td className="py-2.5 pr-4 font-mono whitespace-nowrap">
                    {formatDateTime(log.timestamp)}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {log.actorName} ({log.actorRole})
                  </td>
                  <td className="py-2.5 px-3 font-mono whitespace-nowrap">{log.action}</td>
                  <td className="py-2.5 pl-3">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
