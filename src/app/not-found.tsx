import React from 'react';
import Link from 'next/link';
import { Compass, Home, Wrench } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 sm:px-6 py-12 sm:py-20">
      <section className="rounded-3xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-7 sm:p-10 text-center shadow-xs space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
            Error 404
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-50">
            Page not found
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 leading-relaxed max-w-md mx-auto">
            The page or tool you requested does not exist or may have been moved.
          </p>
        </div>

        <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition"
          >
            <Home className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <Link
            href="/tools/telegram-share"
            className="inline-flex h-10 items-center justify-center gap-2 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold transition"
          >
            <Wrench className="w-4 h-4 text-slate-400" />
            <span>Open Cloud Share</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
