import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyData } from '../../context/CompanyDataContext';
import { VitalWageLogo } from '../../components/brand/VitalWageLogo';

export function LoginPage() {
  const { loginWithEmailDemo, loginAsDemoUser, getDefaultPortalPath } = useAuth();
  const { dataset } = useCompanyData();
  const navigate = useNavigate();

  const [email, setEmail] = useState('rajesh.kulkarni@shreeindustries.demo');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const user = loginWithEmailDemo(email);
    if (!user) {
      setError(
        'No demo account found for that email. Select one of the sample accounts below or visit Demo Access.'
      );
      return;
    }
    navigate(getDefaultPortalPath(user.role));
  };

  const quickLogin = (uid: string) => {
    const user = loginAsDemoUser(uid);
    if (user) navigate(getDefaultPortalPath(user.role));
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-14">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B30] p-7">
        <div className="flex justify-center mb-5">
          <VitalWageLogo variant="full" size={76} />
        </div>
        <div className="flex items-center gap-2 text-[#0B1F3A] dark:text-[#E0B95A]">
          <Lock className="h-5 w-5" />
          <h1 className="font-display text-xl font-bold">Portal Sign In</h1>
        </div>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Sign in to Shree Industries Pvt. Ltd. (Local Demo Mode). Role permissions are enforced
          automatically based on your account profile.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Company Demo Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#081324] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#C89B3C]"
              placeholder="name@shreeindustries.demo"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-10 rounded-lg bg-[#0B1F3A] dark:bg-[#C89B3C] text-white dark:text-[#06101F] text-sm font-semibold hover:bg-[#132B4D] dark:hover:bg-[#E0B95A] transition-colors cursor-pointer"
          >
            Sign In to Assigned Portal
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
            One-Click Sample Accounts (No Real Credentials Used)
          </p>
          <div className="space-y-2">
            {dataset.users.slice(0, 5).map((u) => (
              <button
                key={u.uid}
                type="button"
                onClick={() => quickLogin(u.uid)}
                className="w-full text-left px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#132B4D] transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {u.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {u.title} · {u.email}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#A67C23] dark:text-[#E0B95A] uppercase shrink-0">
                  {u.role}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-center text-slate-500 dark:text-slate-400">
            Need all manager & employee accounts?{' '}
            <Link to="/demo" className="text-[#0B1F3A] dark:text-[#E0B95A] font-semibold hover:underline">
              Open Demo Access Directory
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
