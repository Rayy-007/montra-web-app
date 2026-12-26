'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { resolvePostLoginPath, sanitizeSafeInternalPath } from '../../../lib/authRedirect';
import { Logo } from '../../../components/Logo';

function PostLoginGateInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  useEffect(() => {
    let active = true;
    const rawNext = searchParams.get('next');
    const safeNext = sanitizeSafeInternalPath(rawNext, '/');

    (async () => {
      const currentUser = await refreshUser();
      if (!active) return;

      if (!currentUser) {
        const query = safeNext !== '/' ? `?callbackUrl=${encodeURIComponent(safeNext)}` : '';
        router.replace(`/login${query}`);
        return;
      }

      const destination = resolvePostLoginPath(currentUser.role, safeNext);
      router.replace(destination);
    })();

    return () => {
      active = false;
    };
  }, [refreshUser, router, searchParams]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F7FB] md:bg-white dark:bg-[#050714] space-y-4">
      <Logo size={52} />
      <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 animate-pulse">
        Signing you into Montra...
      </div>
    </div>
  );
}

export default function PostLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] md:bg-white dark:bg-[#050714] text-sm text-slate-400">
          Signing you in...
        </div>
      }
    >
      <PostLoginGateInner />
    </Suspense>
  );
}
