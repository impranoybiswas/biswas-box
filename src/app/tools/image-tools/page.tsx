import { Suspense } from 'react';
import { ImageToolsClient } from '@/components/image-tools/ImageToolsClient';

export default function ImageToolsStudioPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          <div className="h-12 w-72 rounded-xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
          <div className="h-12 max-w-xl rounded-2xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
          <div className="h-80 rounded-3xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
        </div>
      }
    >
      <ImageToolsClient />
    </Suspense>
  );
}
