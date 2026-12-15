import { Suspense } from 'react';
import { DevToolkitClient } from '@/components/dev-toolkit/DevToolkitClient';

export default function DevToolkitPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
          <div className="h-12 w-64 rounded-xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
          <div className="h-12 max-w-3xl rounded-2xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
          <div className="h-96 rounded-2xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
        </div>
      }
    >
      <DevToolkitClient />
    </Suspense>
  );
}
