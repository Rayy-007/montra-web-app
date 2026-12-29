'use client';

import React from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { SessionIssue } from '../context/AuthContext';

interface ServerWakeupScreenProps {
  mode: 'checking' | 'unavailable';
  issue: SessionIssue | null;
  elapsedSec: number;
  retrying: boolean;
  nextRetryInSec: number | null;
  cooldownActive: boolean;
  onRetry: () => void;
}

const WAKING_MESSAGES = [
  { minSec: 0, text: 'Opening your Montra vault...' },
  { minSec: 6, text: 'Dusting off the coin jar...' },
  { minSec: 13, text: 'Waking up the vault keeper from a quick nap...' },
  { minSec: 23, text: 'Counting every kyat twice so the math stays crisp...' },
  { minSec: 36, text: 'Warming up your budgets and ledgers...' },
  { minSec: 50, text: 'Almost ready — free server is stretching awake!' },
];

function getWakingMessage(elapsedSec: number): string {
  let chosen = WAKING_MESSAGES[0].text;
  for (const step of WAKING_MESSAGES) {
    if (elapsedSec >= step.minSec) {
      chosen = step.text;
    }
  }
  return chosen;
}

const VaultMascot: React.FC<{ variant: 'sleeping' | 'syncing' | 'tea' | 'alert' }> = ({
  variant,
}) => {
  const isSleeping = variant === 'sleeping';
  const isSyncing = variant === 'syncing';
  const isTea = variant === 'tea';
  const isAlert = variant === 'alert';

  return (
    <div className="relative w-32 h-28 mx-auto flex items-center justify-center select-none">
      {/* Subtle circular halo matching Minimal Deep Navy surfaces */}
      <div className="absolute inset-x-4 top-3 bottom-2 rounded-full bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242]" />

      <svg
        viewBox="0 0 140 120"
        className="relative w-32 h-28 overflow-visible"
        role="img"
        aria-label="Montra piggy bank vault mascot"
      >
        {/* Floating gold coin */}
        <g className={isAlert ? '' : 'animate-montra-coin'}>
          <circle cx="70" cy="24" r="10" fill="#FBBF24" stroke="#B45309" strokeWidth="2" />
          <text
            x="70"
            y="28"
            textAnchor="middle"
            fontSize="10"
            fontWeight="800"
            fill="#78350F"
            style={{ fontFamily: 'system-ui, sans-serif' }}
          >
            M
          </text>
        </g>

        {/* Sleeping Zzz letters */}
        {isSleeping && (
          <g className="fill-[#3B49DF] dark:fill-[#8D9AFA]" fontWeight="800">
            <text x="98" y="42" fontSize="11" className="animate-montra-zzz-1">
              z
            </text>
            <text x="108" y="31" fontSize="14" className="animate-montra-zzz-2">
              Z
            </text>
          </g>
        )}

        {/* Calm steam puffs for rate-limit breather */}
        {isTea && (
          <g stroke="#0F766E" strokeWidth="2" strokeLinecap="round" fill="none">
            <path d="M107 62c-2-4 2-6 0-10" className="animate-montra-steam" />
            <path
              d="M114 64c-2-4 2-6 0-10"
              className="animate-montra-steam"
              style={{ animationDelay: '0.7s' }}
            />
          </g>
        )}

        {/* Mascot body (cute rounded piggy-vault in Montra Deep Navy) */}
        <g className={isAlert ? '' : 'animate-montra-float'}>
          {/* Shadow ellipse */}
          <ellipse cx="70" cy="104" rx="28" ry="4.5" className="fill-[#080E49]/10 dark:fill-black/40" />

          {/* Tiny legs */}
          <rect x="49" y="88" width="11" height="12" rx="5" className="fill-[#1E296B] dark:fill-[#2F3CC7]" />
          <rect x="80" y="88" width="11" height="12" rx="5" className="fill-[#1E296B] dark:fill-[#2F3CC7]" />

          {/* Ears */}
          <path
            d="M44 54 L36 40 Q47 38 55 46 Z"
            className="fill-[#080E49] dark:fill-[#3B49DF]"
          />
          <path
            d="M96 54 L104 40 Q93 38 85 46 Z"
            className="fill-[#080E49] dark:fill-[#3B49DF]"
          />

          {/* Main vault-piggy torso */}
          <rect
            x="36"
            y="44"
            width="68"
            height="50"
            rx="25"
            className="fill-[#080E49] dark:fill-[#3B49DF]"
          />

          {/* Coin slot */}
          <rect x="59" y="48" width="22" height="4" rx="2" className="fill-[#050714]/55" />

          {/* Snout */}
          <ellipse cx="70" cy="75" rx="14" ry="9.5" className="fill-[#3B49DF] dark:fill-[#8D9AFA]" />
          <circle cx="65.5" cy="75" r="2.2" className="fill-[#080E49]" />
          <circle cx="74.5" cy="75" r="2.2" className="fill-[#080E49]" />

          {/* Eyes per state */}
          {isSleeping && (
            <g stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none">
              <path d="M51 64 Q55 67 59 64" />
              <path d="M81 64 Q85 67 89 64" />
            </g>
          )}
          {isSyncing && (
            <g>
              <circle cx="55" cy="63" r="3.4" fill="#FFFFFF" />
              <circle cx="85" cy="63" r="3.4" fill="#FFFFFF" />
              <circle cx="56" cy="62" r="1.4" fill="#080E49" />
              <circle cx="86" cy="62" r="1.4" fill="#080E49" />
            </g>
          )}
          {isTea && (
            <g stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none">
              <path d="M51 65 Q55 61 59 65" />
              <path d="M81 65 Q85 61 89 65" />
            </g>
          )}
          {isAlert && (
            <g>
              <circle cx="55" cy="63" r="3.2" fill="#FFFFFF" />
              <circle cx="85" cy="63" r="3.2" fill="#FFFFFF" />
              <circle cx="55" cy="64" r="1.5" fill="#BE123C" />
              <circle cx="85" cy="64" r="1.5" fill="#BE123C" />
            </g>
          )}

          {/* Soft cheeks */}
          <circle cx="46" cy="72" r="3.5" className="fill-rose-300/45 dark:fill-rose-200/35" />
          <circle cx="94" cy="72" r="3.5" className="fill-rose-300/45 dark:fill-rose-200/35" />

          {/* Tiny teacup beside mascot during rate-limit cooldown */}
          {isTea && (
            <g>
              <rect x="103" y="68" width="15" height="13" rx="4" fill="#0F766E" />
              <path
                d="M118 71 h3 a3 3 0 0 1 0 6 h-3"
                stroke="#0F766E"
                strokeWidth="2.2"
                fill="none"
              />
            </g>
          )}

          {/* Tiny status dot during alert */}
          {isAlert && (
            <g>
              <circle cx="106" cy="48" r="9" fill="#BE123C" />
              <text
                x="106"
                y="52"
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                fill="#FFFFFF"
                style={{ fontFamily: 'system-ui, sans-serif' }}
              >
                !
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};

export const ServerWakeupScreen: React.FC<ServerWakeupScreenProps> = ({
  mode,
  issue,
  elapsedSec,
  retrying,
  nextRetryInSec,
  cooldownActive,
  onRetry,
}) => {
  const isChecking = mode === 'checking' || retrying;

  let variant: 'sleeping' | 'syncing' | 'tea' | 'alert' = 'sleeping';
  let title = 'Waking up Montra';
  let description = getWakingMessage(elapsedSec);
  let helperHint: string | null = 'Please keep this tab open — refreshing restarts the queue.';

  if (!isChecking && issue) {
    if (issue.kind === 'waking_db') {
      variant = 'syncing';
      title = 'Database is connecting';
      description =
        "Montra's API is awake and linking to your cloud vault. Your session is completely safe.";
      helperHint = 'Usually finishes in just a few seconds.';
    } else if (issue.kind === 'rate_limited') {
      variant = 'tea';
      title = 'Quick breather needed';
      description = issue.isUpstreamRateLimit
        ? 'The hosting server is temporarily throttling requests while waking up. We paused briefly so it clears faster.'
        : 'Too many requests arrived at once. Giving the server a short pause before retrying safely.';
      helperHint = 'Your session is safe — no need to keep refreshing.';
    } else if (issue.kind === 'server_error') {
      variant = 'alert';
      title = 'Connection hiccup';
      description =
        'The server returned an unexpected error while checking your session. Please try again in a moment.';
      helperHint = null;
    } else {
      variant = 'sleeping';
      title = 'Server is waking up';
      description =
        "On free hosting, the server takes a short nap when idle. It's stretching awake right now — your session is safe.";
      helperHint = 'Please keep this tab open while we reconnect automatically.';
    }
  } else if (retrying && issue?.kind === 'waking_db') {
    variant = 'syncing';
    title = 'Connecting to vault';
    description = 'Checking your cloud database connection...';
  } else if (isChecking) {
    variant = elapsedSec >= 25 ? 'syncing' : 'sleeping';
    title = elapsedSec >= 13 ? 'Waking up Montra' : 'Opening your vault';
    description = getWakingMessage(elapsedSec);
  }

  // Smooth calm progress percentage during active wake-up check
  const progressPct = isChecking
    ? Math.min(94, Math.round(12 + (1 - Math.exp(-elapsedSec / 22)) * 84))
    : issue?.kind === 'rate_limited'
      ? 35
      : 18;

  const diagParts: string[] = [];
  if (!isChecking && issue) {
    if (issue.status) diagParts.push(`HTTP ${issue.status}`);
    if (issue.kind === 'rate_limited' && issue.isUpstreamRateLimit) {
      diagParts.push('Upstream busy');
    } else if (issue.errorCode) {
      diagParts.push(issue.errorCode);
    }
  }

  const buttonDisabled = isChecking || (cooldownActive && nextRetryInSec !== null);
  const buttonLabel = isChecking
    ? 'Waking up...'
    : cooldownActive && nextRetryInSec !== null
      ? `Retry available in ${nextRetryInSec}s`
      : 'Retry Connection';

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-8 bg-[#F6F7FB] md:bg-white dark:bg-[#050714]">
      <div className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 sm:p-8 text-center space-y-5 animate-fade-in">
        <VaultMascot variant={variant} />

        <div className="space-y-2">
          <h1 className="text-xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed min-h-[2.75rem]">
            {description}
          </p>
        </div>

        {/* Smooth progress bar during active check */}
        {isChecking && (
          <div className="space-y-1.5 pt-1">
            <div className="w-full h-2 rounded-full bg-[#ECEEF6] dark:bg-[#1C2242] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#080E49] dark:bg-[#3B49DF] transition-all duration-700 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 dark:text-slate-500 px-0.5 tabular-nums">
              <span>{elapsedSec > 0 ? `${elapsedSec}s elapsed` : 'Connecting'}</span>
              <span>Usually under 60s</span>
            </div>
          </div>
        )}

        {/* Diagnostic & auto-retry pills */}
        {(diagParts.length > 0 || (nextRetryInSec !== null && !isChecking)) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {diagParts.length > 0 && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 dark:text-slate-400 border border-[#E7E9F2] dark:border-[#1C2242] tabular-nums">
                {diagParts.join(' · ')}
              </span>
            )}
            {nextRetryInSec !== null && !isChecking && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border border-[#E7E9F2] dark:border-[#1C2242] tabular-nums">
                Auto-retry in {nextRetryInSec}s
              </span>
            )}
          </div>
        )}

        {helperHint && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500">{helperHint}</p>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={buttonDisabled}
            onClick={onRetry}
            className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] disabled:opacity-70 disabled:cursor-not-allowed dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2 whitespace-nowrap tabular-nums"
          >
            <RotateCcw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{buttonLabel}</span>
          </button>
          {mode === 'unavailable' && (
            <Link
              href="/login"
              className="block w-full py-2.5 px-4 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
            >
              Go to Sign In
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
