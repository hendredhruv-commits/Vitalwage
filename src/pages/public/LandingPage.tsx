import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, Shield, Users } from 'lucide-react';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';
import type { DepartmentPortalKey } from '../../services/firestoreUserService';

const LOGO_SRC = '/assets/aistudio/VITALWAGE_Phoenix_Shield_Logo_8ec41e28.png';

interface DepartmentCardConfig {
  key: DepartmentPortalKey;
  title: string;
  description: string;
  buttonLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEPARTMENT_CARDS: DepartmentCardConfig[] = [
  {
    key: 'admin',
    title: 'Admin Department',
    description:
      'Access company-wide financial health, salary protection, business recovery plans and six-month financial forecasting.',
    buttonLabel: 'Sign in as Admin',
    icon: Shield,
  },
  {
    key: 'management',
    title: 'Management Department',
    description:
      'Manage department operations, production, employee records, payroll progress and assigned recovery activities.',
    buttonLabel: 'Sign in as Management',
    icon: Briefcase,
  },
  {
    key: 'employee',
    title: 'Workers & Employees',
    description:
      'View personal salary details, payment status, salary history, company announcements and submit grievances.',
    buttonLabel: 'Sign in as Employee',
    icon: Users,
  },
];

const DEPARTMENT_DEFAULT_UID: Record<DepartmentPortalKey, string> = {
  admin: 'usr-ceo-01',
  management: 'usr-mgr-prod',
  employee: 'usr-emp-01',
};

export function LandingPage() {
  const navigate = useNavigate();
  const { user, loginAsDemoUser, getDefaultPortalPath } = useAuth();

  const handleSelectDepartment = (department: DepartmentPortalKey) => {
    const signedIn = loginAsDemoUser(DEPARTMENT_DEFAULT_UID[department]);
    if (signedIn) {
      navigate(getDefaultPortalPath(signedIn.role));
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#07142B] via-[#121F48] to-[#23194D] dark:from-[#040B18] dark:via-[#0B1533] dark:to-[#181138] text-white selection:bg-[#C89B3C]/30 selection:text-white">
      {/* Subtle Architectural Radial Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[760px] rounded-full bg-[#3A4C9E]/25 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-[360px] w-[480px] rounded-full bg-[#C89B3C]/12 blur-[130px]"
      />

      {/* Minimal Top Utility Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex items-center justify-end gap-3">
        {user && (
          <Link
            to={getDefaultPortalPath(user.role)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <span>Return to Workspace</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#E0B95A]" />
          </Link>
        )}
        <ThemeToggleButton />
      </header>

      {/* Main Centered Three-Role Selection Viewport */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="w-full max-w-6xl mx-auto flex flex-col items-center">
          {/* Top Brand Identity */}
          <div className="flex flex-col items-center text-center">
            <div className="w-24 h-20 rounded-2xl bg-white shadow-xl shadow-black/25 ring-1 ring-[#C89B3C]/50 overflow-hidden flex items-start justify-center">
              <img
                src={LOGO_SRC}
                alt="VITALWAGE Phoenix Shield Logo"
                referrerPolicy="no-referrer"
                className="w-[195%] max-w-none object-contain select-none"
              />
            </div>

            <div className="mt-4 font-display text-2xl sm:text-3xl font-bold tracking-[0.14em] text-white">
              VITAL<span className="text-[#E0B95A]">WAGE</span>
            </div>

            <p className="mt-1.5 text-xs sm:text-sm font-medium tracking-wide text-[#E0B95A]/90">
              Save Businesses. Secure Salaries.
            </p>
          </div>

          {/* Center Welcome Heading & Subtitle */}
          <div className="mt-9 sm:mt-11 text-center max-w-2xl">
            <h1
              className="font-display font-bold tracking-tight text-white leading-tight"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', textWrap: 'balance' }}
            >
              Welcome to VITALWAGE
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-200/85 leading-relaxed">
              Choose your department to securely access your workspace.
            </p>
          </div>

          {/* Exactly Three Role-Selection Cards */}
          <section
            aria-label="Department sign-in selection"
            className="mt-10 sm:mt-12 w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7"
          >
            {DEPARTMENT_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.key}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectDepartment(card.key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectDepartment(card.key);
                    }
                  }}
                  className="group relative flex flex-col justify-between rounded-2xl bg-white/95 dark:bg-[#0F1E38]/95 text-[#0B1F3A] dark:text-slate-100 p-7 sm:p-8 shadow-2xl shadow-black/25 ring-1 ring-white/40 dark:ring-slate-700/80 hover:ring-[#C89B3C] hover:-translate-y-1 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E0B95A]"
                >
                  <div>
                    <div className="h-12 w-12 rounded-xl bg-[#0B1F3A] dark:bg-[#162C52] text-[#E0B95A] flex items-center justify-center shadow-md shadow-[#0B1F3A]/20 group-hover:bg-[#132E54] transition-colors">
                      <Icon className="h-6 w-6" />
                    </div>

                    <h2 className="mt-6 font-display text-xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
                      {card.title}
                    </h2>

                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-8 pt-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectDepartment(card.key);
                      }}
                      className="w-full h-11 px-4 rounded-xl bg-[#0B1F3A] hover:bg-[#132E54] dark:bg-[#16305A] dark:hover:bg-[#1D3E72] text-white text-sm font-semibold border border-[#C89B3C]/45 group-hover:border-[#C89B3C] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{card.buttonLabel}</span>
                      <ArrowRight className="h-4 w-4 text-[#E0B95A] transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-300/75">
        <p>VITALWAGE · AI-Powered Business Recovery &amp; Salary Protection Platform</p>
        <div className="flex items-center gap-5">
          <Link to="/about" className="hover:text-[#E0B95A] transition-colors">
            About
          </Link>
          <Link to="/features" className="hover:text-[#E0B95A] transition-colors">
            Features
          </Link>
          <Link to="/demo" className="hover:text-[#E0B95A] transition-colors">
            Sample Demo
          </Link>
        </div>
      </footer>
    </div>
  );
}
