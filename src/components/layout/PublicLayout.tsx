import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { VitalWageLogo } from '../brand/VitalWageLogo';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';

export function PublicLayout() {
  const { user, getDefaultPortalPath } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] dark:bg-[#071120] text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B182C]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Clean single-element Brand Wordmark */}
          <Link to="/" className="whitespace-nowrap shrink-0">
            <VitalWageLogo size={36} />
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1F3A] dark:hover:text-white ${
                  isActive ? 'text-[#0B1F3A] dark:text-[#E0B95A] font-semibold' : ''
                }`
              }
            >
              Departments
            </NavLink>
            <NavLink
              to="/features"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1F3A] dark:hover:text-white ${
                  isActive ? 'text-[#0B1F3A] dark:text-[#E0B95A] font-semibold' : ''
                }`
              }
            >
              Features
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1F3A] dark:hover:text-white ${
                  isActive ? 'text-[#0B1F3A] dark:text-[#E0B95A] font-semibold' : ''
                }`
              }
            >
              About
            </NavLink>
            <NavLink
              to="/demo"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1F3A] dark:hover:text-white ${
                  isActive ? 'text-[#0B1F3A] dark:text-[#E0B95A] font-semibold' : ''
                }`
              }
            >
              Demo Access
            </NavLink>
          </nav>

          {/* Zone 3: Theme Toggle + Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggleButton compact />
            {user ? (
              <Link
                to={getDefaultPortalPath(user.role)}
                className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold hover:bg-[#132B4D] dark:hover:bg-[#E0B95A] transition-colors whitespace-nowrap shrink-0"
              >
                Open Portal
              </Link>
            ) : (
              <Link
                to="/"
                className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold hover:bg-[#132B4D] dark:hover:bg-[#E0B95A] transition-colors whitespace-nowrap shrink-0"
              >
                Department Sign-In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B182C] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <VitalWageLogo variant="full" size={56} />
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 max-w-md">
              Save Businesses. Secure Salaries. Decision-support platform connecting manufacturing
              cash-flow recovery, production planning, and salary transparency. VITALWAGE is an
              analytical aid and does not legally guarantee wages or determine insolvency.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-400">
            <Link to="/features" className="hover:text-[#0B1F3A] dark:hover:text-white">
              Features
            </Link>
            <Link to="/about" className="hover:text-[#0B1F3A] dark:hover:text-white">
              About VITALWAGE
            </Link>
            <Link to="/demo" className="hover:text-[#0B1F3A] dark:hover:text-white">
              Shree Industries Demo
            </Link>
            <Link to="/" className="hover:text-[#0B1F3A] dark:hover:text-white">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
