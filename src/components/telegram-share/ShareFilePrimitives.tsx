'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Download,
  File as FileGenericIcon,
  FileAudio,
  FileCode2,
  FileImage,
  FileText,
  FileVideo,
} from 'lucide-react';
import { classifyFilePreview, type SharePreviewKind } from '@/utils/shareFileUtils';

const KIND_ICON_STYLES: Record<
  SharePreviewKind,
  {
    icon: React.ComponentType<{ className?: string }>;
    wrapperClass: string;
  }
> = {
  image: {
    icon: FileImage,
    wrapperClass:
      'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  },
  pdf: {
    icon: FileText,
    wrapperClass:
      'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20',
  },
  audio: {
    icon: FileAudio,
    wrapperClass:
      'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20',
  },
  video: {
    icon: FileVideo,
    wrapperClass:
      'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  },
  text: {
    icon: FileCode2,
    wrapperClass:
      'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/20',
  },
  binary: {
    icon: FileGenericIcon,
    wrapperClass:
      'bg-slate-500/12 text-slate-600 dark:text-zinc-300 border-slate-500/20',
  },
};

export function ShareFileIcon({
  mimeType,
  fileName,
  size = 'md',
}: {
  mimeType: string;
  fileName: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const kind = classifyFilePreview(mimeType, fileName);
  const { icon: Icon, wrapperClass } = KIND_ICON_STYLES[kind];

  const boxSize =
    size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : size === 'sm'
        ? 'w-9 h-9 rounded-xl'
        : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'lg' ? 'w-6 h-6' : 'w-4.5 h-4.5';

  return (
    <div
      className={`${boxSize} border flex items-center justify-center shrink-0 ${wrapperClass}`}
    >
      <Icon className={iconSize} />
    </div>
  );
}

export function ShareQrPreview({
  url,
  fileName,
}: {
  url: string;
  fileName?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let active = true;
    QRCode.toDataURL(url, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((nextUrl) => {
        if (active) setDataUrl(nextUrl);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [url]);

  if (!dataUrl) {
    return (
      <div className="w-40 h-40 rounded-xl bg-slate-100 dark:bg-zinc-800 animate-pulse mx-auto" />
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 shadow-xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt={fileName ? `QR code for ${fileName}` : 'Share link QR code'}
        className="w-36 h-36 rounded-lg bg-white p-1"
      />
      <a
        href={dataUrl}
        download={`share-qr-${(fileName || 'file').replace(/[^a-zA-Z0-9_-]+/g, '-')}.png`}
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
      >
        <Download className="w-3 h-3" />
        <span>Download QR</span>
      </a>
    </div>
  );
}
