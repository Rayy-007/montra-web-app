'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, TrendingUp, AlertCircle } from 'lucide-react';
import { useFinance } from '../context/FinancialContext';
import { useToast } from '../context/ToastContext';
import api from '../lib/api';
import { formatMMK, toLocalDateTimeInput } from '../lib/utils';

interface AddIncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AddIncomeModal: React.FC<AddIncomeModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { month, year, accounts, refreshData } = useFinance();
  const { showToast } = useToast();
  const [source, setSource] = useState('');
  const [expectedAmount, setExpectedAmount] = useState('');
  const [expectedDate, setExpectedDate] = useState(() => toLocalDateTimeInput());
  const [isReceivedInstantly, setIsReceivedInstantly] = useState(false);
  const [targetAccountId, setTargetAccountId] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (accounts.length > 0 && !targetAccountId) setTargetAccountId(accounts[0].id);
  }, [accounts.length]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amount = parseFloat(expectedAmount.replace(/,/g, ''));
    if (!amount || amount <= 0) {
      setError('Please enter a valid income amount.');
      return;
    }
    if (!source.trim()) {
      setError('Please enter an income source name.');
      return;
    }

    setLoading(true);
    try {
      const planRes = await api.post('/incomes', {
        source: source.trim(),
        expectedAmount: amount,
        expectedDate: expectedDate ? new Date(expectedDate).toISOString() : null,
        month,
        year,
        description: description.trim() || null,
      });

      if (isReceivedInstantly && targetAccountId) {
        await api.post(`/incomes/${planRes.data.id}/receive`, {
          accountId: targetAccountId,
          actualAmount: amount,
          actualDate: new Date(expectedDate).toISOString(),
        });
      }

      onClose();
      setSource('');
      setExpectedAmount('');
      setDescription('');
      setIsReceivedInstantly(false);
      showToast(isReceivedInstantly ? 'Income saved & added to wallet' : 'Income plan saved', 'success');
      if (onSuccess) onSuccess();
      refreshData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save income. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#050714]/65 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#0B0F26] rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-[#0F766E] dark:text-teal-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">Add Income</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Plan an expected payout or record a deposit</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-[#1C2242] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center space-x-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-xl border border-rose-200 dark:border-rose-900">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Source */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Income Source
            </label>
            <input
              type="text"
              placeholder="e.g. Monthly Salary, Freelance Project, Rental Income..."
              value={source}
              onChange={(e) => setSource(e.target.value)}
              required
              className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Expected Amount (MMK)
            </label>
            <div className="relative">
              <input
                type="number"
                placeholder="0"
                value={expectedAmount}
                onChange={(e) => setExpectedAmount(e.target.value)}
                required
                min={1}
                className="w-full text-2xl font-bold tabular-nums text-[#080E49] dark:text-slate-100 px-4 py-3 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none focus:bg-white dark:focus:bg-[#0B0F26] transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600"
              />
              <span className="absolute right-4 top-4 text-xs font-bold text-slate-400 dark:text-slate-500">Kyat</span>
            </div>
            {expectedAmount && Number(expectedAmount) > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 pl-1 tabular-nums">
                <span className="font-semibold text-[#0F766E] dark:text-teal-400">{formatMMK(Number(expectedAmount))}</span>
              </p>
            )}
          </div>

          {/* Expected Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Date &amp; Time
            </label>
            <input
              type="datetime-local"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100"
            />
          </div>

          {/* Already received toggle */}
          <div className="rounded-xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden">
            <label className="flex items-center space-x-3 px-4 py-3 bg-[#F6F7FB] dark:bg-[#141936] cursor-pointer hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] transition-colors">
              <input
                type="checkbox"
                checked={isReceivedInstantly}
                onChange={(e) => setIsReceivedInstantly(e.target.checked)}
                className="w-4 h-4 rounded accent-[#080E49] dark:accent-[#3B49DF]"
              />
              <div>
                <p className="text-xs font-semibold text-[#080E49] dark:text-slate-200">Mark as already received</p>
                <p className="text-xs text-slate-400 dark:text-slate-500">Immediately deposits this amount into your account</p>
              </div>
            </label>

            {isReceivedInstantly && (
              <div className="px-4 py-3 border-t border-[#E7E9F2] dark:border-[#1C2242] space-y-1.5 bg-white dark:bg-[#0B0F26]">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Deposit Into Account
                </label>
                <select
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="w-full text-sm font-medium px-3 py-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-lg focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:outline-none text-[#080E49] dark:text-slate-100"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id} className="dark:bg-[#0B0F26]">
                      {acc.name} ({formatMMK(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Notes <span className="text-slate-400 dark:text-slate-500 font-normal normal-case">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Q3 bonus payment, invoice #123..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-sm px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {loading
                ? <span>Saving...</span>
                : <><TrendingUp className="w-4 h-4" /><span>Save Income</span></>
              }
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
