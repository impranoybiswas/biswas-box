'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CopyPlus,
  Download,
  FilePlus2,
  FileText,
  Loader2,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  downloadUint8Pdf,
  formatBytes,
  formatPdfError,
  loadPdfWithThumbnails,
  mergeOrganizedPages,
  type LoadedPdfDocument,
  type OrganizePageItem,
} from '@/utils/pdfProcessor';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';
import { UrlImportInput } from '@/components/ui/UrlImportInput';

export function OrganizeMergeTab() {
  const [sourceDocs, setSourceDocs] = useState<Record<string, LoadedPdfDocument>>({});
  const [docOrder, setDocOrder] = useState<string[]>([]);
  const [pages, setPages] = useState<OrganizePageItem[]>([]);

  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [loadProgress, setLoadProgress] = useState<{ label: string; pct: number } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDraggingUpload, setIsDraggingUpload] = useState(false);
  const [draggedPageUid, setDraggedPageUid] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const pdfFiles = Array.from(fileList).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );

    if (pdfFiles.length === 0) {
      setErrorMsg('Please select valid .pdf files.');
      return;
    }

    setErrorMsg(null);
    setIsLoadingFiles(true);

    try {
      let nextFileNumber = docOrder.length;
      const newDocs: Record<string, LoadedPdfDocument> = {};
      const newDocIds: string[] = [];
      const newPageItems: OrganizePageItem[] = [];

      for (const file of pdfFiles) {
        nextFileNumber += 1;
        const fileNumberSnapshot = nextFileNumber;
        setLoadProgress({ label: `Rendering ${file.name}...`, pct: 0 });

        const loaded = await loadPdfWithThumbnails(file, 0.42, (done, total) => {
          setLoadProgress({
            label: `Rendering ${file.name} (${done}/${total})`,
            pct: Math.round((done / total) * 100),
          });
        });

        newDocs[loaded.id] = loaded;
        newDocIds.push(loaded.id);

        for (const thumb of loaded.thumbnails) {
          newPageItems.push({
            uid: `pg-${loaded.id}-${thumb.pageIndex}-${Math.random().toString(36).slice(2, 6)}`,
            sourceDocId: loaded.id,
            fileIndex: fileNumberSnapshot,
            fileName: loaded.name,
            pageIndex: thumb.pageIndex,
            thumbnailUrl: thumb.thumbnailUrl,
            rotation: 0,
          });
        }
      }

      setSourceDocs((prev) => ({ ...prev, ...newDocs }));
      setDocOrder((prev) => [...prev, ...newDocIds]);
      setPages((prev) => [...prev, ...newPageItems]);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsLoadingFiles(false);
      setLoadProgress(null);
    }
  };

  const rotatePage = (uid: string, delta: 90 | 180 | 270) => {
    setPages((prev) =>
      prev.map((p) =>
        p.uid === uid
          ? { ...p, rotation: ((p.rotation + delta) % 360) as 0 | 90 | 180 | 270 }
          : p
      )
    );
  };

  const rotateAllPages = (delta: 90 | 270) => {
    setPages((prev) =>
      prev.map((p) => ({
        ...p,
        rotation: ((p.rotation + delta) % 360) as 0 | 90 | 180 | 270,
      }))
    );
  };

  const duplicatePage = (uid: string) => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.uid === uid);
      if (idx === -1) return prev;
      const copy: OrganizePageItem = {
        ...prev[idx],
        uid: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const deletePage = (uid: string) => {
    setPages((prev) => prev.filter((p) => p.uid !== uid));
  };

  const movePageBy = (uid: string, offset: -1 | 1) => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.uid === uid);
      const target = idx + offset;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDropOnPage = (targetUid: string) => {
    if (!draggedPageUid || draggedPageUid === targetUid) return;
    setPages((prev) => {
      const fromIdx = prev.findIndex((p) => p.uid === draggedPageUid);
      const toIdx = prev.findIndex((p) => p.uid === targetUid);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedPageUid(null);
  };

  const handleClearAll = () => {
    setSourceDocs({});
    setDocOrder([]);
    setPages([]);
    setErrorMsg(null);
  };

  const estimatedBytes = useMemo(() => {
    const activeDocCounts = new Map<string, number>();
    for (const p of pages) {
      activeDocCounts.set(p.sourceDocId, (activeDocCounts.get(p.sourceDocId) ?? 0) + 1);
    }
    let est = 0;
    activeDocCounts.forEach((count, docId) => {
      const doc = sourceDocs[docId];
      if (doc && doc.pageCount > 0) {
        est += (doc.size / doc.pageCount) * count;
      }
    });
    return Math.round(est);
  }, [pages, sourceDocs]);

  const handleMergeExport = async () => {
    if (pages.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const mergedBytes = await mergeOrganizedPages(sourceDocs, pages);
      downloadUint8Pdf(mergedBytes, `biswas-box-merged-${pages.length}p.pdf`);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="application/pdf,.pdf"
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Dropzone (Initial empty state or compact add-more bar) */}
      {pages.length === 0 ? (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingUpload(true);
            }}
            onDragLeave={() => setIsDraggingUpload(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingUpload(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center transition-all duration-200 cursor-pointer ${
              isDraggingUpload
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/90 hover:border-emerald-400'
            }`}
          >
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              {isLoadingFiles ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Upload className="w-6 h-6" />
              )}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Drop one or multiple PDF files here
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Reorder, rotate, duplicate, delete pages, or merge multiple PDFs completely offline
            </p>
            <div className="mt-4">
              <ToolButton variant="primary" disabled={isLoadingFiles}>
                <FilePlus2 className="w-4 h-4" />
                <span>{isLoadingFiles ? 'Loading PDFs...' : 'Choose PDF Files'}</span>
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
              acceptHint="Fetches public .pdf URLs via local proxy and loads pages into the studio."
              onImport={async ({ file }) => {
                const dt = new DataTransfer();
                dt.items.add(file);
                await handleFilesSelected(dt.files);
              }}
            />
          </ToolCard>
        </div>
      ) : (
        <>
          {/* Uploaded Files Metadata + Toolbar */}
          <ToolCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {docOrder.map((docId, i) => {
                  const doc = sourceDocs[docId];
                  if (!doc) return null;
                  return (
                    <span
                      key={docId}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs text-slate-700 dark:text-zinc-200"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="font-semibold">File {i + 1}:</span>
                      <span className="max-w-[140px] truncate">{doc.name}</span>
                      <span className="text-slate-400 dark:text-zinc-500">
                        ({doc.pageCount}p · {formatBytes(doc.size)})
                      </span>
                    </span>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoadingFiles}
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>Add More PDFs</span>
                </ToolButton>
                <ToolButton onClick={() => rotateAllPages(270)}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Rotate All Left</span>
                </ToolButton>
                <ToolButton onClick={() => rotateAllPages(90)}>
                  <RotateCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Rotate All Right</span>
                </ToolButton>
                <ToolButton variant="danger" onClick={handleClearAll}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </ToolButton>
              </div>
            </div>

            {loadProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-300">
                  <span>{loadProgress.label}</span>
                  <span>{loadProgress.pct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${loadProgress.pct}%` }}
                  />
                </div>
              </div>
            )}
          </ToolCard>

          {/* Visual Page Thumbnail Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {pages.map((page, idx) => (
              <div
                key={page.uid}
                draggable
                onDragStart={() => setDraggedPageUid(page.uid)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnPage(page.uid)}
                onDragEnd={() => setDraggedPageUid(null)}
                className={`group rounded-2xl border p-2.5 bg-white dark:bg-zinc-900/90 shadow-xs transition-all duration-200 flex flex-col justify-between gap-2 ${
                  draggedPageUid === page.uid
                    ? 'border-emerald-500 opacity-50 scale-95'
                    : 'border-slate-200/80 dark:border-zinc-800/80 hover:border-emerald-400/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                  <span className="rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 truncate">
                    File {page.fileIndex} • P.{page.pageIndex + 1}
                  </span>
                  <span className="text-slate-400 dark:text-zinc-500 tabular-nums">
                    #{idx + 1}
                  </span>
                </div>

                <div className="relative aspect-[3/4] rounded-xl bg-slate-100 dark:bg-zinc-950 overflow-hidden flex items-center justify-center p-1.5 cursor-grab active:cursor-grabbing">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={page.thumbnailUrl}
                    alt={`${page.fileName} page ${page.pageIndex + 1}`}
                    style={{ transform: `rotate(${page.rotation}deg)` }}
                    className="max-h-full max-w-full object-contain rounded-sm shadow-2xs transition-transform duration-200 pointer-events-none"
                  />
                </div>

                {/* Page Controls */}
                <div className="grid grid-cols-5 gap-1 pt-1 border-t border-slate-100 dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => movePageBy(page.uid, -1)}
                    disabled={idx === 0}
                    title="Move earlier"
                    className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePageBy(page.uid, 1)}
                    disabled={idx === pages.length - 1}
                    title="Move later"
                    className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotatePage(page.uid, 90)}
                    title="Rotate 90° Right"
                    className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicatePage(page.uid)}
                    title="Duplicate page"
                    className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePage(page.uid)}
                    title="Delete page"
                    className="flex h-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Sticky / Bottom Export Bar */}
          <ToolCard className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-emerald-200/80 dark:border-emerald-900/50">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
              Final Output: <strong className="text-slate-900 dark:text-zinc-50">{pages.length} pages</strong>
              <span className="mx-2 text-slate-300 dark:text-zinc-700">·</span>
              Estimated size: <strong className="text-slate-900 dark:text-zinc-50">~{formatBytes(estimatedBytes)}</strong>
            </div>

            <ToolButton
              variant="primary"
              onClick={handleMergeExport}
              disabled={isExporting || pages.length === 0}
              className="sm:w-auto w-full"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {isExporting ? 'Building PDF...' : 'Merge & Download PDF'}
              </span>
            </ToolButton>
          </ToolCard>
        </>
      )}
    </div>
  );
}
