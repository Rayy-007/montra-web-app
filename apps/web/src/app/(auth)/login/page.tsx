'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, AlertCircle, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { Logo } from '../../../components/Logo';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(email.trim(), password);
      router.push('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white dark:bg-[#050714]">
      <div className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <Logo size={52} className="mx-auto" />
          <h1 className="text-2xl font-extrabold text-[#080E49] dark:text-white tracking-tight">Welcome back to Montra</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Track your cashflow, budgets, and savings with confidence.</p>
        </div>

        {error && (
          <div className="flex items-center space-x-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/50">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-10 pr-4 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Don't have an account?{' '}
            <Link href="/register" className="font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:opacity-80 underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
