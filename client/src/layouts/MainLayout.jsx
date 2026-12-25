import React from 'react';
import { Navbar } from '../components/Navbar';
import { ToastContainer } from '../components/ToastContainer';

export function MainLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100 transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-emerald-500 focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-navy-950"
      >
        Skip to main content
      </a>
      <Navbar />
      <main id="main-content" className="flex-1 w-full min-w-0">
        {children}
      </main>
      <footer className="hidden lg:block border-t border-slate-200/80 dark:border-white/[0.06] py-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">
            Krikbuzz Live · Simulated Real-Time T20 Broadcast Match Centre
          </span>
          <span className="font-mono text-[11px] opacity-80">
            Native WebSockets · MongoDB Atlas · Grounded AI
          </span>
        </div>
      </footer>
      <ToastContainer />
    </div>
  );
}
