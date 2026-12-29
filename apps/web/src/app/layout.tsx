import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AuthProvider } from '../context/AuthContext';
import { FinancialProvider } from '../context/FinancialContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AppShell } from '../components/AppShell';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Montra - Modern Money Tracker',
  description: 'Minimal personal finance & budget tracker with clear numbers and insights.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '32x32' },
    ],
    shortcut: '/favicon.ico',
    apple: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="alternate icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/icon.svg" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const autoPref = localStorage.getItem('montra-theme-auto');
                const savedTheme = localStorage.getItem('montra-theme');
                const useAuto = autoPref === null ? true : autoPref === 'true';
                let isDark = false;
                if (!useAuto && (savedTheme === 'dark' || savedTheme === 'light')) {
                  isDark = savedTheme === 'dark';
                } else {
                  const now = new Date();
                  let hour;
                  try {
                    hour = parseInt(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Yangon', hour: 'numeric', hourCycle: 'h23' }).format(now), 10);
                    if (!Number.isFinite(hour)) throw new Error('bad hour');
                  } catch (err) {
                    hour = Math.floor(((now.getUTCHours() * 60 + now.getUTCMinutes() + 390) % 1440) / 60);
                  }
                  isDark = hour < 6 || hour >= 18;
                }
                if (isDark) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className={`${inter.className} bg-white dark:bg-[#050714] text-[#080E49] dark:text-slate-100 transition-colors duration-200`}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <FinancialProvider>
                <AppShell>{children}</AppShell>
              </FinancialProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
