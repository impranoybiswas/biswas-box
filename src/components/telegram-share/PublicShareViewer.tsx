'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Box,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileWarning,
  Maximize2,
  Minimize2,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useMounted } from '@/hooks/useClientStorage';
import type { PublicSharedFile } from '@/types/telegramShare';
import {
  classifyFilePreview,
  formatBytes,
  formatReadableFileType,
  formatShareDateTime,
} from '@/utils/shareFileUtils';
import {
  ShareFileIcon,
  ShareQrPreview,
} from '@/components/telegram-share/ShareFilePrimitives';

const MAX_TEXT_PREVIEW_CHARS = 512 * 1024;

export function PublicShareViewer({ file }: { file: PublicSharedFile | null }) {
  const mounted = useMounted();
  const [downloadCount, setDownloadCount] = useState(file?.downloadCount ?? 0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [zoomImage, setZoomImage] = useState(false);

  const [textContent, setTextContent] = useState<string | null>(null);
  const [textTruncated, setTextTruncated] = useState(false);
  const [loadingText, setLoadingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  const previewKind = file
    ? classifyFilePreview(file.mimeType, file.fileName)
    : 'binary';

  const previewUrl = file
    ? `/api/telegram-share/file/${file.shareId}?mode=preview`
    : '';
  const downloadUrl = file
    ? `/api/telegram-share/file/${file.shareId}?mode=download`
    : '';

  useEffect(() => {
    if (!file || previewKind !== 'text') return;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingText(true);
        setTextError(null);
      }
    });

    fetch(previewUrl)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.text();
        if (cancelled) return;
        if (raw.length > MAX_TEXT_PREVIEW_CHARS) {
          setTextContent(raw.slice(0, MAX_TEXT_PREVIEW_CHARS));
          setTextTruncated(true);
        } else {
          setTextContent(raw);
          setTextTruncated(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTextError('Could not load text preview. Use Download File instead.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingText(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file, previewKind, previewUrl]);

  const handleCopyShareLink = async () => {
    if (!file || typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/share/${file.shareId}`
      );
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleCopyTextContent = async () => {
    if (!textContent) return;
    try {
      await navigator.clipboard.writeText(textContent);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const shareUrl =
    mounted && file && typeof window !== 'undefined'
      ? `${window.location.origin}/share/${file.shareId}`
      : file
        ? `/share/${file.shareId}`
        : '';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      {/* Lightweight Public Biswas Box Header */}
      <header className="sticky top-0 z-20 h-15 border-b border-slate-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-md">
        <div className="mx-auto max-w-5xl h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Box className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="font-semibold text-sm sm:text-base tracking-tight leading-tight">
                Biswas Box
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                Cloud Share Viewer
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/tools/telegram-share"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 transition"
            >
              <span>Share a File</span>
            </Link>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        {!file ? (
          /* 404 / Expired State */
          <section className="rounded-3xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-10 sm:p-14 text-center shadow-xs max-w-xl mx-auto space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <FileWarning className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-zinc-50">
                File not found or link removed
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                This share link may be invalid, expired, or deleted by the uploader.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap justify-center gap-2">
              <Link
                href="/"
                className="inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Biswas Box</span>
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* File Info & Action Card */}
            <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <ShareFileIcon
                    mimeType={file.mimeType}
                    fileName={file.fileName}
                    size="lg"
                  />

                  <div className="min-w-0 space-y-1">
                    <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-zinc-50 break-all sm:break-words">
                      {file.fileName}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                      <span className="font-semibold text-slate-700 dark:text-zinc-200">
                        {formatBytes(file.fileSize)}
                      </span>
                      <span>·</span>
                      <span>
                        {formatReadableFileType(file.mimeType, file.fileName)}
                      </span>
                      {mounted && file.createdAt && (
                        <>
                          <span>·</span>
                          <span>Uploaded {formatShareDateTime(file.createdAt)}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>{downloadCount} downloads</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowQr((prev) => !prev)}
                    className={`inline-flex h-10 items-center gap-1.5 px-3.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      showQr
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span>QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Copied Link
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Share Link</span>
                      </>
                    )}
                  </button>

                  <a
                    href={downloadUrl}
                    download={file.fileName}
                    onClick={() => setDownloadCount((prev) => prev + 1)}
                    className="inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download File</span>
                  </a>
                </div>
              </div>

              {showQr && shareUrl && (
                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex justify-center sm:justify-start">
                  <ShareQrPreview url={shareUrl} fileName={file.fileName} />
                </div>
              )}
            </section>

            {/* Smart Rich Media & Document Previewer */}
            <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Instant Preview</span>
                </div>

                <div className="flex items-center gap-2">
                  {previewKind === 'image' && (
                    <button
                      type="button"
                      onClick={() => setZoomImage((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      {zoomImage ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span>Fit Screen</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Zoom Full</span>
                        </>
                      )}
                    </button>
                  )}

                  {previewKind === 'text' && textContent !== null && (
                    <button
                      type="button"
                      onClick={handleCopyTextContent}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      {copiedText ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Copied Content
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Content</span>
                        </>
                      )}
                    </button>
                  )}

                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Raw</span>
                  </a>
                </div>
              </div>

              {previewKind === 'image' && (
                <div
                  className={`rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-950/60 p-3 flex justify-center ${
                    zoomImage ? 'overflow-auto max-h-[80vh]' : 'overflow-hidden'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={file.fileName}
                    className={
                      zoomImage
                        ? 'max-w-none w-auto h-auto rounded-lg'
                        : 'max-w-full max-h-[70vh] w-auto h-auto object-contain rounded-lg shadow-xs'
                    }
                  />
                </div>
              )}

              {previewKind === 'pdf' && (
                <div className="space-y-2">
                  <iframe
                    src={previewUrl}
                    title={file.fileName}
                    className="w-full h-[70vh] rounded-xl border border-slate-200 dark:border-zinc-800 bg-white"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 sm:hidden">
                    If your mobile browser does not display embedded PDFs inline, use{' '}
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-600 dark:text-emerald-400 font-semibold underline"
                    >
                      Open Raw PDF
                    </a>{' '}
                    or tap Download File above.
                  </p>
                </div>
              )}

              {previewKind === 'video' && (
                <div className="rounded-xl overflow-hidden bg-black border border-slate-200/80 dark:border-zinc-800">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={previewUrl}
                    className="w-full max-h-[70vh] mx-auto"
                  />
                </div>
              )}

              {previewKind === 'audio' && (
                <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 p-6 flex flex-col items-center gap-4">
                  <ShareFileIcon
                    mimeType={file.mimeType}
                    fileName={file.fileName}
                    size="lg"
                  />
                  <audio controls src={previewUrl} className="w-full max-w-lg" />
                </div>
              )}

              {previewKind === 'text' && (
                <div className="space-y-2">
                  {loadingText ? (
                    <div className="h-56 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
                  ) : textError ? (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-200">
                      {textError}
                    </div>
                  ) : (
                    <>
                      {textTruncated && (
                        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                          Showing the first 512 KB of this file. Use Download File to view the complete content.
                        </div>
                      )}
                      <pre className="max-h-[65vh] overflow-auto rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-4 text-xs sm:text-[13px] font-mono text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap break-words">
                        <code>{textContent ?? ''}</code>
                      </pre>
                    </>
                  )}
                </div>
              )}

              {previewKind === 'binary' && (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 py-10 px-4 text-center space-y-3">
                  <div className="flex justify-center">
                    <ShareFileIcon
                      mimeType={file.mimeType}
                      fileName={file.fileName}
                      size="lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                      {formatReadableFileType(file.mimeType, file.fileName)} ·{' '}
                      {formatBytes(file.fileSize)}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Inline preview is not available for this binary file type. Download it directly below.
                    </p>
                  </div>
                  <a
                    href={downloadUrl}
                    download={file.fileName}
                    onClick={() => setDownloadCount((prev) => prev + 1)}
                    className="inline-flex h-10 items-center gap-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {file.fileName}</span>
                  </a>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
