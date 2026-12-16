import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getSharedFileRecord, toPublicSharedFile } from '@/lib/telegramStorage';
import { PublicShareViewer } from '@/components/telegram-share/PublicShareViewer';

export const metadata: Metadata = {
  title: 'Cloud Share — Biswas Box',
  description: 'Instant file preview and download via Biswas Box Cloud Share.',
};

function ShareViewerSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="h-14 rounded-2xl bg-slate-200/70 dark:bg-zinc-900 animate-pulse" />
        <div className="h-32 rounded-2xl bg-slate-200/70 dark:bg-zinc-900 animate-pulse" />
        <div className="h-80 rounded-2xl bg-slate-200/70 dark:bg-zinc-900 animate-pulse" />
      </div>
    </div>
  );
}

async function ShareContentLoader({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  let file = null;
  try {
    const record = await getSharedFileRecord(shareId);
    file = record ? toPublicSharedFile(record) : null;
  } catch (err) {
    console.error('[ShareContentLoader]', err);
    file = null;
  }

  return <PublicShareViewer file={file} />;
}

export default function PublicSharePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  return (
    <Suspense fallback={<ShareViewerSkeleton />}>
      <ShareContentLoader params={params} />
    </Suspense>
  );
}
