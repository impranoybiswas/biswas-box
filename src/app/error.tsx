'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorPageProps {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}

export default function ErrorPage({ error, retry, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error('[App Error Boundary]', error);
  }, [error]);

  const errorMessage =
    error instanceof Error && error.message
      ? error.message
      : 'An unexpected error occurred while loading this page.';

  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  const handleRetry = () => {
    if (typeof retry === 'function') {
      retry();
      return;
    }
    if (typeof reset === 'function') {
      reset();
      return;
    }
    window.location.reload();
  };

  return (
    <div className="mx-auto max-w-xl px-4 sm:px-6 py-12 sm:py-20">
      <section className="rounded-3xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-7 sm:p-10 text-center shadow-xs space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-rose-500/10 text-rose-600 dark:text-rose-400">
            Unexpected Error
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-50">
            Something went wrong
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 leading-relaxed max-w-md mx-auto wrap-break-word">
            {errorMessage}
          </p>
          {digest && (
            <p className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
              Reference ID: {digest}
            </p>
          )}
        </div>

        <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex h-10 items-center justify-center gap-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>

          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-2 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold transition"
          >
            <Home className="w-4 h-4 text-slate-400" />
            <span>Back to Home</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
