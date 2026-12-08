import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Building2,
  ClipboardList,
  Factory,
  FileText,
  History,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  Package,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { VitalWageLogo } from '../brand/VitalWageLogo';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import type { UserRole } from '../../types/domain';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const CEO_NAV: NavItem[] = [
  { to: '/ceo', label: 'CEO Overview', icon: LayoutDashboard, end: true },
  { to: '/ceo/financials', label: 'Company Financials', icon: BarChart3 },
  { to: '/ceo/salary-protection', label: 'Salary Protection', icon: ShieldCheck },
  { to: '/ceo/risk-alerts', label: 'Payroll Risk Alerts', icon: AlertTriangle },
  { to: '/ceo/recovery', label: 'Business Recovery', icon: Activity },
  { to: '/ceo/production', label: 'Production Analysis', icon: Factory },
  { to: '/ceo/workforce', label: 'Workforce Management', icon: Users },
  { to: '/ceo/employee-salaries', label: 'Employee Salaries', icon: IndianRupee },
  { to: '/ceo/what-if', label: 'What-If Simulator', icon: SlidersHorizontal },
  { to: '/ceo/forecast-reports', label: 'Forecast Reports', icon: TrendingUp },
  { to: '/ceo/communication', label: 'Manager Directives', icon: ClipboardList },
  { to: '/ceo/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/ceo/grievances', label: 'Grievances', icon: MessageSquareWarning },
  { to: '/ceo/settings', label: 'Settings & Audit', icon: Settings },
];

const MANAGER_NAV: NavItem[] = [
  { to: '/manager', label: 'Dept Overview', icon: LayoutDashboard, end: true },
  { to: '/manager/employees', label: 'Dept Employees', icon: Users },
  { to: '/manager/payroll', label: 'Dept Payroll', icon: IndianRupee },
  { to: '/manager/production', label: 'Production Mgmt', icon: Factory },
  { to: '/manager/inventory', label: 'Inventory Mgmt', icon: Package },
  { to: '/manager/recovery', label: 'Recovery Tracker', icon: Activity },
  { to: '/manager/instructions', label: 'CEO Instructions', icon: ClipboardList },
  { to: '/manager/reports', label: 'Reports & Proposals', icon: FileText },
  { to: '/manager/grievances', label: 'Employee Grievances', icon: MessageSquareWarning },
  { to: '/manager/announcements', label: 'Announcements', icon: Megaphone },
];

const EMPLOYEE_NAV: NavItem[] = [
  { to: '/employee', label: 'My Dashboard', icon: LayoutDashboard, end: true },
  { to: '/employee/salary', label: 'My Salary', icon: IndianRupee },
  { to: '/employee/salary-history', label: 'Salary History', icon: History },
  { to: '/employee/payment-history', label: 'Payment History', icon: FileText },
  { to: '/employee/notifications', label: 'Notifications', icon: Bell },
  { to: '/employee/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/employee/submit-grievance', label: 'Submit Grievance', icon: MessageSquareWarning },
  { to: '/employee/grievances', label: 'Grievance Tracking', icon: ClipboardList },
  { to: '/employee/assistant', label: 'Salary Assistant', icon: Bot },
  { to: '/employee/profile', label: 'My Profile', icon: UserCircle },
];

export function PortalLayout({ expectedRole }: { expectedRole: UserRole }) {
  const { user, authSource, logout, loginAsDemoUser, getDefaultPortalPath } = useAuth();
  const { dataset } = useCompanyData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  const navItems =
    expectedRole === 'ceo' ? CEO_NAV : expectedRole === 'manager' ? MANAGER_NAV : EMPLOYEE_NAV;

  const portalLabel =
    expectedRole === 'ceo'
      ? 'CEO Executive Portal'
      : expectedRole === 'manager'
      ? 'Middle Management Portal'
      : 'Employee Salary Portal';

  const currentNav =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) ?? navItems[0];

  const handleQuickSwitch = (uid: string) => {
    const nextUser = loginAsDemoUser(uid);
    if (nextUser) {
      navigate(getDefaultPortalPath(nextUser.role));
      setSidebarOpen(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const departmentName = user.departmentId
    ? dataset.departments.find((d) => d.departmentId === user.departmentId)?.name
    : undefined;

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] dark:bg-[#071120] text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-[#0B1F3A] dark:bg-[#091528] text-slate-100 border-r border-[#163257] dark:border-slate-800 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <Link to={getDefaultPortalPath(expectedRole)} onClick={() => setSidebarOpen(false)}>
            <VitalWageLogo size={30} inverted />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-3.5 border-b border-white/10 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-medium text-white">
            <Building2 className="h-3.5 w-3.5 text-[#E0B95A] shrink-0" />
            <span className="truncate">{dataset.company.name}</span>
          </div>
          <p className="mt-1 text-slate-400">
            {portalLabel}
            {departmentName ? ` · ${departmentName}` : ''}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C89B3C] text-[#06101F] font-semibold'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          {authSource === 'demo' ? (
            <div>
              <label
                htmlFor="demo-role-switcher"
                className="block text-[11px] font-medium text-slate-400 mb-1"
              >
                Demo Account Switcher
              </label>
              <select
                id="demo-role-switcher"
                value={user.uid}
                onChange={(e) => handleQuickSwitch(e.target.value)}
                className="w-full h-9 rounded-lg bg-[#132B4D] border border-white/15 px-2.5 text-xs text-white focus:outline-none focus:border-[#E0B95A]"
              >
                {dataset.users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.role.toUpperCase()} — {u.displayName} ({u.title})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs text-slate-300 space-y-0.5">
              <p className="font-medium text-white truncate">{user.displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
            </div>
          )}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{authSource === 'firebase' ? 'Firebase Auth + RBAC' : 'Local Demo Mode'}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white dark:bg-[#0B182C] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="hidden sm:inline">{portalLabel}</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pr-2 border-r border-slate-200 dark:border-slate-800">
              <Briefcase className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span className="font-medium">{user.displayName}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400">{user.title}</span>
            </div>
            <ThemeToggleButton />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
