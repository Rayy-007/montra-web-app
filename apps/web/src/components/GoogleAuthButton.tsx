'use client';

import React from 'react';

interface GoogleAuthButtonProps {
  label?: string;
  next?: string;
  highlighted?: boolean;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  label = 'Continue with Google',
  next = '/',
  highlighted = false,
}) => {
  const handleGoogleLogin = () => {
    const query = next && next !== '/' ? `?next=${encodeURIComponent(next)}` : '';
    window.location.href = `/api/auth/google${query}`;
  };

  return (
    <button
      type="button"
      onClick={handleGoogleLogin}
      className={`w-full py-2.5 px-4 rounded-full font-semibold text-sm flex items-center justify-center space-x-2.5 transition-all border ${
        highlighted
          ? 'bg-[#080E49] text-white border-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:border-[#3B49DF] dark:hover:bg-[#2F3CC7] ring-2 ring-[#3B49DF]/30'
          : 'bg-white dark:bg-[#141936] text-[#080E49] dark:text-slate-100 border-[#E7E9F2] dark:border-[#242B52] hover:bg-[#F6F7FB] dark:hover:bg-[#1C2242]'
      }`}
    >
      <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
      <span>{label}</span>
    </button>
  );
};
