'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileArchive,
  FileText,
  Loader2,
  Scissors,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  downloadBlob,
  downloadUint8Pdf,
  extractSelectedPagesPdf,
  formatBytes,
  formatPdfError,
  loadPdfWithThumbnails,
  parsePageRanges,
  splitPdfIntoZip,
  type LoadedPdfDocument,
} from '@/utils/pdfProcessor';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';
import { UrlImportInput } from '@/components/ui/UrlImportInput';

type SplitActionMode = 'extract' | 'individual' | 'interval';

export function SplitExtractTab() {
  const [doc, setDoc] = useState<LoadedPdfDocument | null>(null);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [splitMode, setSplitMode] = useState<SplitActionMode>('extract');
  const [rangeInput, setRangeInput] = useState('');
  const [intervalInput, setIntervalInput] = useState('2');

  const [isLoading, setIsLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const syncRangeStringFromSet = (pageSet: Set<number>) => {
    const sorted = Array.from(pageSet).sort((a, b) => a - b);
    if (sorted.length === 0) {
      setRangeInput('');
      return;
    }
    const ranges: string[] = [];
    let start = sorted[0];
    let end = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === end + 1) {
        end = sorted[i];
      } else {
        ranges.push(start === end ? `${start}` : `${start}-${end}`);
        start = end = sorted[i];
      }
    }
    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    setRangeInput(ranges.join(', '));
  };

  const handleFileLoad = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setIsLoading(true);
    setLoadProgress(0);
    try {
      const loaded = await loadPdfWithThumbnails(file, 0.42, (done, total) => {
        setLoadProgress(Math.round((done / total) * 100));
      });
      setDoc(loaded);
      const all = new Set(Array.from({ length: loaded.pageCount }, (_, i) => i + 1));
      setSelectedPages(all);
      syncRangeStringFromSet(all);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const togglePage = (pageNum: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      syncRangeStringFromSet(next);
      return next;
    });
  };

  const applyQuickSelection = (kind: 'all' | 'none' | 'odd' | 'even') => {
    if (!doc) return;
    const next = new Set<number>();
    for (let p = 1; p <= doc.pageCount; p++) {
      if (kind === 'all') next.add(p);
      else if (kind === 'odd' && p % 2 === 1) next.add(p);
      else if (kind === 'even' && p % 2 === 0) next.add(p);
    }
    setSelectedPages(next);
    syncRangeStringFromSet(next);
  };

  const handleRangeTextChange = (text: string) => {
    setRangeInput(text);
    if (!doc) return;
    const parsed = parsePageRanges(text, doc.pageCount);
    if (!parsed.error) {
      setSelectedPages(new Set(parsed.pages));
    }
  };

  const rangeValidation = useMemo(() => {
    if (!doc || splitMode !== 'extract') return { pages: [], error: undefined };
    return parsePageRanges(rangeInput, doc.pageCount);
  }, [doc, splitMode, rangeInput]);

  const handleExport = async () => {
    if (!doc || isProcessing) return;
    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const base = doc.name.replace(/\.pdf$/i, '') || 'document';
      if (splitMode === 'extract') {
        const parsed = parsePageRanges(rangeInput, doc.pageCount);
        if (parsed.error || parsed.pages.length === 0) {
          throw new Error(parsed.error || 'Select at least one page.');
        }
        const outBytes = await extractSelectedPagesPdf(doc.bytes, parsed.pages);
        downloadUint8Pdf(outBytes, `${base}-extracted-${parsed.pages.length}p.pdf`);
      } else if (splitMode === 'individual') {
        const zipBlob = await splitPdfIntoZip(doc.bytes, doc.name, 1);
        downloadBlob(zipBlob, `${base}-split-pages.zip`);
      } else {
        const interval = Math.max(1, Math.round(Number(intervalInput) || 1));
        const zipBlob = await splitPdfIntoZip(doc.bytes, doc.name, interval);
        downloadBlob(zipBlob, `${base}-every-${interval}-pages.zip`);
      }
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          void handleFileLoad(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {!doc ? (
        <div className="space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/90 hover:border-emerald-400 p-10 sm:p-14 text-center transition cursor-pointer"
          >
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Scissors className="w-6 h-6" />
              )}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Select a PDF to Split or Extract Pages
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Extract custom ranges, split every page into individual PDFs (.zip), or split by interval
            </p>
            {isLoading && (
              <div className="mx-auto mt-4 max-w-xs h-2 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${loadProgress}%` }}
                />
              </div>
            )}
            <div className="mt-4">
              <ToolButton variant="primary" disabled={isLoading}>
                <Upload className="w-4 h-4" />
                <span>{isLoading ? `Loading (${loadProgress}%)...` : 'Choose PDF File'}</span>
              </ToolButton>
            </div>
          </div>

          <ToolCard className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              Or Load PDF from URL
            </div>
            <UrlImportInput
              placeholder="https://example.com/document.pdf"
              buttonLabel="Load PDF"
              defaultFilename="remote-document.pdf"
              onImport={async ({ file }) => {
                await handleFileLoad(file);
              }}
            />
          </ToolCard>
        </div>
      ) : (
        <>
          {/* File Metadata + Split Mode Config */}
          <ToolCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-200">
                <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-semibold">{doc.name}</span>
                <span className="text-slate-400 dark:text-zinc-500">
                  ({doc.pageCount} pages · {formatBytes(doc.size)})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ToolButton onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Change PDF</span>
                </ToolButton>
                <ToolButton
                  variant="danger"
                  onClick={() => {
                    setDoc(null);
                    setSelectedPages(new Set());
                    setRangeInput('');
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </ToolButton>
              </div>
            </div>

            {/* 3 Split Methods */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'extract',
                    title: 'Extract Selected into One PDF',
                    desc: 'Combine checked pages or range string',
                  },
                  {
                    id: 'individual',
                    title: 'Split Every Page (.ZIP)',
                    desc: `${doc.pageCount} separate single-page PDFs`,
                  },
                  {
                    id: 'interval',
                    title: 'Split by Fixed Interval (.ZIP)',
                    desc: 'Group every N pages into separate PDFs',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSplitMode(opt.id)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    splitMode === opt.id
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100'
                      : 'border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/50 text-slate-700 dark:text-zinc-300 hover:border-emerald-400'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.title}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>

            {splitMode === 'extract' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Page Range (e.g. 1-3, 5, 8-10)
                  </label>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={(e) => handleRangeTextChange(e.target.value)}
                    placeholder="1-3, 5"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500"
                  />
                  {rangeValidation.error && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {rangeValidation.error}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:pt-5">
                  <ToolButton onClick={() => applyQuickSelection('all')}>
                    Select All
                  </ToolButton>
                  <ToolButton onClick={() => applyQuickSelection('none')}>
                    Deselect
                  </ToolButton>
                  <ToolButton onClick={() => applyQuickSelection('odd')}>
                    Odd
                  </ToolButton>
                  <ToolButton onClick={() => applyQuickSelection('even')}>
                    Even
                  </ToolButton>
                </div>
              </div>
            )}

            {splitMode === 'interval' && (
              <div className="flex items-center gap-3 pt-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Pages per split file (N):
                </label>
                <input
                  type="number"
                  min="1"
                  max={doc.pageCount}
                  step="1"
                  value={intervalInput}
                  onChange={(e) => setIntervalInput(e.target.value)}
                  className="w-24 h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-bold text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </ToolCard>

          {/* Visual Clickable Thumbnails (especially helpful for Extract mode) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {doc.thumbnails.map((thumb) => {
              const pageNum = thumb.pageIndex + 1;
              const checked = selectedPages.has(pageNum);
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => togglePage(pageNum)}
                  className={`rounded-2xl border p-2 text-left transition-all duration-150 cursor-pointer ${
                    splitMode === 'extract' && checked
                      ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30'
                      : 'border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                    <span className="text-slate-700 dark:text-zinc-200">
                      Page {pageNum}
                    </span>
                    {splitMode === 'extract' &&
                      (checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      ))}
                  </div>
                  <div className="aspect-[3/4] rounded-lg bg-slate-100 dark:bg-zinc-950 overflow-hidden flex items-center justify-center p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb.thumbnailUrl}
                      alt={`Page ${pageNum}`}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <ToolCard className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
              {splitMode === 'extract'
                ? `${rangeValidation.pages.length} page(s) selected for extraction`
                : splitMode === 'individual'
                  ? `${doc.pageCount} individual PDF files will be bundled in a .zip`
                  : `Splitting every ${Math.max(1, Number(intervalInput) || 1)} page(s) into a .zip`}
            </div>

            <ToolButton
              variant="primary"
              onClick={handleExport}
              disabled={
                isProcessing ||
                (splitMode === 'extract' &&
                  (Boolean(rangeValidation.error) || rangeValidation.pages.length === 0))
              }
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : splitMode === 'extract' ? (
                <Download className="w-4 h-4" />
              ) : (
                <FileArchive className="w-4 h-4" />
              )}
              <span>
                {isProcessing
                  ? 'Processing...'
                  : splitMode === 'extract'
                    ? 'Extract & Download PDF'
                    : 'Split & Download ZIP'}
              </span>
            </ToolButton>
          </ToolCard>
        </>
      )}
    </div>
  );
}
