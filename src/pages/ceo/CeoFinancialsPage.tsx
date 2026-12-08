import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { KpiCard, SectionHeader } from '../../components/common/UiPrimitives';
import { formatDate, formatINR } from '../../utils/formatters';
import type { Receivable } from '../../types/domain';

export function CeoFinancialsPage() {
  const { user } = useAuth();
  const {
    dataset,
    currentPayroll,
    updateFinancialRecord,
    updateReceivableBucket,
    deferExpense,
  } = useCompanyData();

  const fin = dataset.financialRecord;
  const [form, setForm] = useState({
    monthlyRevenue: fin.monthlyRevenue,
    actualCashCollected: fin.actualCashCollected,
    availableCash: fin.availableCash,
    segregatedPayrollReserve: fin.segregatedPayrollReserve,
    plannedPayrollReserve: fin.plannedPayrollReserve,
    essentialOpEx: fin.essentialOpEx,
    otherCommitments: fin.otherCommitments,
    rawMaterialCost: fin.rawMaterialCost,
    productionOverhead: fin.productionOverhead,
    adminExpenses: fin.adminExpenses,
    rentAndUtilities: fin.rentAndUtilities,
    loanRepayments: fin.loanRepayments,
  });
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    updateFinancialRecord(form, user);
    setSavedMsg('Financial inputs saved. All dashboards, risk alerts, and 6-month forecasts updated.');
    setTimeout(() => setSavedMsg(''), 4000);
  };

  const numField = (key: keyof typeof form, label: string) => (
    <div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
        {label} (₹)
      </label>
      <input
        type="number"
        min={0}
        step={5000}
        value={form[key]}
        onChange={(e) => setForm((prev) => ({ ...prev, [key]: Math.max(0, Number(e.target.value) || 0) }))}
        className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#C89B3C]"
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Company Financial Dashboard"
        description="Single source of truth for cash balance, operating costs, customer receivables, and postponable expenses. Payroll is tracked separately to prevent double counting."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Available Cash" value={formatINR(fin.availableCash)} />
        <KpiCard label="Segregated Payroll Reserve" value={formatINR(fin.segregatedPayrollReserve)} />
        <KpiCard label="Monthly Payroll (Separate)" value={formatINR(currentPayroll.totalLiability)} />
        <KpiCard label="Existing Liabilities" value={formatINR(fin.existingLiabilities)} />
      </div>

      {/* Editable Core Financials */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              Update Authorized Financial Parameters
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Changes immediately recalculate Salary Protection, 30/15/7-day Alerts, Production Cash, and Forecasts.
            </p>
          </div>
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            Save & Recalculate All Modules
          </button>
        </div>

        {savedMsg && (
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{savedMsg}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {numField('monthlyRevenue', 'Monthly Revenue')}
          {numField('actualCashCollected', 'Actual Cash Collected')}
          {numField('availableCash', 'Available Cash Balance')}
          {numField('segregatedPayrollReserve', 'Segregated Payroll Reserve')}
          {numField('plannedPayrollReserve', 'Planned Reserve (Target Only)')}
          {numField('essentialOpEx', 'Essential Due OpEx')}
          {numField('otherCommitments', 'Other Due Commitments')}
          {numField('rawMaterialCost', 'Raw Material Expenses')}
          {numField('productionOverhead', 'Production Overhead')}
          {numField('adminExpenses', 'Administrative Expenses')}
          {numField('rentAndUtilities', 'Rent & Utilities')}
          {numField('loanRepayments', 'Loan Repayments')}
        </div>
      </form>

      {/* Customer Receivables Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Customer Receivables Ledger (Segregated by Collection Status)
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Marking an invoice as Collected adds its verified cash to Available Cash automatically.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Invoice</th>
                <th className="py-2.5 pr-4">Customer</th>
                <th className="py-2.5 pr-4 text-right">Amount</th>
                <th className="py-2.5 pr-4">Expected Date</th>
                <th className="py-2.5 pr-4">Overdue</th>
                <th className="py-2.5">Bucket Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dataset.receivables.map((rec) => (
                <tr key={rec.receivableId}>
                  <td className="py-3 pr-4 font-mono text-xs">{rec.invoiceNumber}</td>
                  <td className="py-3 pr-4 font-medium">{rec.customerName}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {formatINR(rec.amount)}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                    {formatDate(rec.expectedCollectionDate)}
                  </td>
                  <td className="py-3 pr-4 text-xs font-mono tabular-nums">
                    {rec.daysOverdue > 0 ? `${rec.daysOverdue}d` : '—'}
                  </td>
                  <td className="py-3">
                    <select
                      aria-label={`Status for ${rec.invoiceNumber}`}
                      value={rec.bucket}
                      onChange={(e) =>
                        user &&
                        updateReceivableBucket(
                          rec.receivableId,
                          e.target.value as Receivable['bucket'],
                          user
                        )
                      }
                      className="h-8 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-2 text-xs font-medium"
                    >
                      <option value="expected">Expected</option>
                      <option value="overdue">Overdue</option>
                      <option value="uncertain">Uncertain / Disputed</option>
                      <option value="collected">Collected (Adds Cash)</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Postponable & Essential Expenses */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6">
        <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
          Scheduled Non-Payroll Expenses
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Expense Item</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4 text-right">Amount</th>
                <th className="py-2.5 pr-4">Due Date</th>
                <th className="py-2.5 pr-4">Classification</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dataset.expenses.map((exp) => (
                <tr key={exp.expenseId}>
                  <td className="py-3 pr-4 font-medium">{exp.title}</td>
                  <td className="py-3 pr-4 text-xs capitalize text-slate-600 dark:text-slate-400">
                    {exp.category.replace('_', ' ')}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {formatINR(exp.amount)}
                  </td>
                  <td className="py-3 pr-4 text-xs">{formatDate(exp.dueDate)}</td>
                  <td className="py-3 pr-4 text-xs">
                    {exp.isEssential ? 'Essential' : exp.status === 'deferred' ? 'Deferred' : 'Postponable'}
                  </td>
                  <td className="py-3 text-right">
                    {exp.isPostponable ? (
                      <button
                        type="button"
                        onClick={() => user && deferExpense(exp.expenseId, user)}
                        className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#132B4D] cursor-pointer"
                      >
                        {exp.status === 'deferred' ? 'Restore Due' : 'Defer Outflow'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Locked Essential</span>
                    )}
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
