import React from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Briefcase, Shield, Users } from 'lucide-react';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import {
  departmentToExpectedRole,
  type DepartmentPortalKey,
} from '../../services/firestoreUserService';

const LOGO_SRC = '/assets/aistudio/VITALWAGE_Phoenix_Shield_Logo_8ec41e28.png';

interface DepartmentMeta {
  key: DepartmentPortalKey;
  title: string;
  roleLabel: string;
  description: string;
  defaultUid: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEPARTMENT_META: Record<DepartmentPortalKey, DepartmentMeta> = {
  admin: {
    key: 'admin',
    title: 'Admin Department',
    roleLabel: 'Executive / CEO Workspace',
    description:
      'Access company-wide financial health, salary protection reserves, business recovery plans, and six-month forecasting.',
    defaultUid: 'usr-ceo-01',
    icon: Shield,
  },
  management: {
    key: 'management',
    title: 'Management Department',
    roleLabel: 'Department Operations Workspace',
    description:
      'Manage department operations, production tracking, employee records, payroll progress, and recovery execution.',
    defaultUid: 'usr-mgr-prod',
    icon: Briefcase,
  },
  employee: {
    key: 'employee',
    title: 'Workers & Employees',
    roleLabel: 'Employee Salary Transparency Workspace',
    description:
      'View personal salary details, verified payment status, salary history, official announcements, and grievance submissions.',
    defaultUid: 'usr-emp-01',
    icon: Users,
  },
};

export function RoleSignInPage() {
  const { department } = useParams<{ department: string }>();
  const navigate = useNavigate();
  const { loginAsDemoUser, getDefaultPortalPath } = useAuth();
  const { dataset } = useCompanyData();

  if (department !== 'admin' && department !== 'management' && department !== 'employee') {
    return <Navigate to="/" replace />;
  }

  const meta = DEPARTMENT_META[department];
  const Icon = meta.icon;
  const expectedRole = departmentToExpectedRole(meta.key);
  const departmentUsers = dataset.users.filter((u) => u.role === expectedRole);

  const handleDirectSignIn = (uid: string) => {
    const signedIn = loginAsDemoUser(uid);
    if (signedIn) {
      navigate(getDefaultPortalPath(signedIn.role), { replace: true });
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#07142B] via-[#121F48] to-[#23194D] dark:from-[#040B18] dark:via-[#0B1533] dark:to-[#181138] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-[380px] w-[640px] rounded-full bg-[#3A4C9E]/25 blur-[120px]"
      />

      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#E0B95A]" />
          <span>Back to Departments</span>
        </button>
        <ThemeToggleButton />
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-md rounded-2xl bg-white/95 dark:bg-[#0F1E38]/95 text-[#0B1F3A] dark:text-slate-100 p-7 sm:p-9 shadow-2xl shadow-black/30 ring-1 ring-white/40 dark:ring-slate-700/80">
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-16 rounded-xl bg-white shadow-md ring-1 ring-slate-200 dark:ring-[#C89B3C]/40 overflow-hidden flex items-start justify-center">
              <img
                src={LOGO_SRC}
                alt="VITALWAGE Phoenix Shield Logo"
                referrerPolicy="no-referrer"
                className="w-[195%] max-w-none object-contain select-none"
              />
            </div>

            <div className="mt-3 font-display text-lg font-bold tracking-[0.12em] text-[#0B1F3A] dark:text-white">
              VITAL<span className="text-[#C89B3C] dark:text-[#E0B95A]">WAGE</span>
            </div>

            <div className="mt-5 h-11 w-11 rounded-xl bg-[#0B1F3A] dark:bg-[#162C52] text-[#E0B95A] flex items-center justify-center">
              <Icon className="h-5 w-5" />
            </div>

            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
              {meta.title}
            </h1>
            <p className="mt-1 text-xs font-semibold tracking-wide text-[#A67C23] dark:text-[#E0B95A]">
              {meta.roleLabel}
            </p>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {meta.description}
            </p>
          </div>

          <div className="mt-7 space-y-3">
            {departmentUsers.length > 0 ? (
              departmentUsers.map((account) => (
                <button
                  key={account.uid}
                  type="button"
                  onClick={() => handleDirectSignIn(account.uid)}
                  className="w-full px-4 py-3 rounded-xl bg-[#0B1F3A] hover:bg-[#132E54] dark:bg-[#16305A] dark:hover:bg-[#1D3E72] text-white text-left border border-[#C89B3C]/45 hover:border-[#C89B3C] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{account.displayName}</p>
                    <p className="text-xs text-slate-300 truncate">{account.title}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#E0B95A] shrink-0" />
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => handleDirectSignIn(meta.defaultUid)}
                className="w-full h-12 px-5 rounded-xl bg-[#0B1F3A] hover:bg-[#132E54] text-white text-sm font-semibold border border-[#C89B3C]/50 flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Enter {meta.title}</span>
                <ArrowRight className="h-4 w-4 text-[#E0B95A]" />
              </button>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <Link
              to="/"
              className="font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-[#E0B95A] transition-colors"
            >
              Switch department
            </Link>
            <Link
              to="/demo"
              className="font-medium text-[#A67C23] dark:text-[#E0B95A] hover:underline"
            >
              View all sample profiles
            </Link>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-6 text-center text-xs text-slate-300/70">
        VITALWAGE · Save Businesses. Secure Salaries.
      </footer>
    </div>
  );
}
