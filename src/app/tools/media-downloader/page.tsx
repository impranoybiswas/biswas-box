import { Suspense } from 'react';
import { MediaDownloader } from '@/components/media/MediaDownloader';

export default function MediaDownloaderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
          <div className="h-12 w-64 rounded-xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
          <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
        </div>
      }
    >
      <MediaDownloader />
    </Suspense>
  );
}
