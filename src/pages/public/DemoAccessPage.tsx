import { useNavigate } from 'react-router-dom';
import { RotateCcw, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { formatINR } from '../../utils/formatters';

export function DemoAccessPage() {
  const { loginAsDemoUser, getDefaultPortalPath } = useAuth();
  const { dataset, currentPayroll, salaryProtection, resetDemoData } = useCompanyData();
  const navigate = useNavigate();

  const enterAs = (uid: string) => {
    const user = loginAsDemoUser(uid);
    if (user) navigate(getDefaultPortalPath(user.role));
  };

  const ceoUsers = dataset.users.filter((u) => u.role === 'ceo');
  const managerUsers = dataset.users.filter((u) => u.role === 'manager');
  const employeeUsers = dataset.users.filter((u) => u.role === 'employee');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#A67C23] dark:text-[#E0B95A]">
            Interactive Demonstration · Local Demo Mode
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
            {dataset.company.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {dataset.company.industry} · {dataset.company.location}
          </p>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1B30] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132B4D] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset Demo Data to Baseline</span>
        </button>
      </div>

      {/* Live Baseline Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Workforce</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {currentPayroll.employeeCount} Employees
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Payroll</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatINR(currentPayroll.totalLiability)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Available Cash</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatINR(dataset.financialRecord.availableCash)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Salary Funding Gap</p>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700 dark:text-red-400 tabular-nums">
            {formatINR(salaryProtection.salaryFundingGap)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Capacity / Demand</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {dataset.productionRecord.confirmedDemandUnits.toLocaleString('en-IN')} /{' '}
            {dataset.productionRecord.capacityUnits.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Role Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[
          {
            title: 'Portal 1: CEO / Senior Management',
            subtitle: 'Full company financials, What-If Simulator, approvals, and directives',
            list: ceoUsers,
          },
          {
            title: 'Portal 2: Middle Management (3 Departments)',
            subtitle: 'Department-restricted payroll, production, inventory, and grievances',
            list: managerUsers,
          },
          {
            title: 'Portal 3: Employees / Shop-Floor Workers',
            subtitle: 'Strictly private personal salary record, arrears, and grievance tracking',
            list: employeeUsers,
          },
        ].map((group) => (
          <div
            key={group.title}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-6"
          >
            <h2 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
              {group.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{group.subtitle}</p>
            <div className="mt-4 space-y-2.5">
              {group.list.map((u) => {
                const dept = dataset.departments.find((d) => d.departmentId === u.departmentId);
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => enterAs(u.uid)}
                    className="w-full text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#C89B3C] hover:bg-slate-50 dark:hover:bg-[#132B4D] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {u.displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {u.title}
                        {dept ? ` · ${dept.name}` : ''}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#C89B3C] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
