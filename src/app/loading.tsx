import React from 'react';

export default function LoadingPage() {
  return (
    <div
      className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6"
      role="status"
      aria-label="Loading page content"
    >
      {/* Header Skeleton */}
      <div className="space-y-2.5">
        <div className="h-8 w-56 sm:w-72 rounded-xl bg-slate-200/75 dark:bg-zinc-800/80 animate-pulse" />
        <div className="h-4 w-72 sm:w-96 max-w-full rounded-lg bg-slate-200/60 dark:bg-zinc-800/60 animate-pulse" />
      </div>

      {/* Primary Content Skeleton */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-900/85 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
            <span className="w-4 h-4 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="h-4 w-40 rounded-lg bg-slate-200/80 dark:bg-zinc-800 animate-pulse" />
            <div className="h-3 w-28 rounded-md bg-slate-200/60 dark:bg-zinc-800/60 animate-pulse" />
          </div>
        </div>

        <div className="h-36 sm:h-44 rounded-xl bg-slate-100 dark:bg-zinc-800/55 animate-pulse" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="h-12 rounded-xl bg-slate-100 dark:bg-zinc-800/55 animate-pulse" />
          <div className="h-12 rounded-xl bg-slate-100 dark:bg-zinc-800/55 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
