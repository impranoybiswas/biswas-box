'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  Eye,
  FileImage,
  FlipHorizontal2,
  FlipVertical2,
  Gauge,
  Loader2,
  Maximize2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  type BatchCropMode,
  type BatchEditSettings,
  type BatchFormatOption,
  type BatchResizeMode,
  FORMAT_META,
  formatFileSize,
  FULL_CROP_RECT,
  type ImageOutputFormat,
  loadImageFromFile,
  type NormalizedCropRect,
  processBatchImage,
  renderTransformedCanvas,
} from '@/utils/imageProcessor';
import { InteractiveCropper } from '@/components/image-tools/InteractiveCropper';
import {
  CropAnchorGrid,
  describeCropAnchor,
  DirectionalCropPreview,
} from '@/components/image-tools/DirectionalCropPreview';
import { ToolButton } from '@/components/ui/ToolUI';

type BatchControlTab = 'resize' | 'crop' | 'compress' | 'export';
type BatchItemStatus = 'pending' | 'processing' | 'done' | 'error';

interface BatchImageItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  originalUrl: string;
  status: BatchItemStatus;
  errorMessage?: string;
  processedUrl?: string;
  processedBlob?: Blob;
  processedWidth?: number;
  processedHeight?: number;
  processedSize?: number;
  processedFormat?: ImageOutputFormat;
  outputName?: string;
  qualityUsed?: number;
  targetReached?: boolean;
}

interface BatchImageEditorProps {
  initialFiles?: File[];
  onConsumeInitialFiles?: () => void;
  onEditSingleFile?: (file: File) => void;
}

interface BatchRecipe {
  id: string;
  label: string;
  hint: string;
  patch: Partial<BatchEditSettings>;
}

const DEFAULT_BATCH_SETTINGS: BatchEditSettings = {
  resizeMode: 'original',
  scalePercent: 75,
  targetWidth: 1200,
  targetHeight: 1200,
  preventUpscale: true,
  cropMode: 'none',
  cropAspectRatio: 1,
  cropAnchorX: 0.5,
  cropAnchorY: 0.5,
  customCrop: { ...FULL_CROP_RECT },
  rotationDeg: 0,
  flipH: false,
  flipV: false,
  format: 'keep-original',
  backgroundColor: '#ffffff',
  compressionMode: 'quality',
  quality: 85,
  targetKb: 100,
  convertPngToJpgForTargetKb: true,
  filenameSuffix: '',
};

const QUICK_RECIPES: BatchRecipe[] = [
  {
    id: 'teletalk-photo',
    label: 'Photo 300×300 (<100KB)',
    hint: 'Top-Center crop · BD Govt JPG',
    patch: {
      resizeMode: 'exact-crop',
      targetWidth: 300,
      targetHeight: 300,
      cropMode: 'aspect-anchor',
      cropAspectRatio: 1,
      cropAnchorX: 0.5,
      cropAnchorY: 0,
      format: 'image/jpeg',
      compressionMode: 'target-kb',
      targetKb: 100,
      convertPngToJpgForTargetKb: true,
    },
  },
  {
    id: 'teletalk-sig',
    label: 'Signature 300×80 (<60KB)',
    hint: 'Center crop · JPG',
    patch: {
      resizeMode: 'exact-crop',
      targetWidth: 300,
      targetHeight: 80,
      cropMode: 'aspect-anchor',
      cropAspectRatio: 300 / 80,
      cropAnchorX: 0.5,
      cropAnchorY: 0.5,
      format: 'image/jpeg',
      compressionMode: 'target-kb',
      targetKb: 60,
      convertPngToJpgForTargetKb: true,
    },
  },
  {
    id: 'web-webp',
    label: 'WebP Optimize (1600px)',
    hint: 'Fast web assets @ 82%',
    patch: {
      resizeMode: 'max-bounds',
      targetWidth: 1600,
      targetHeight: 1600,
      preventUpscale: true,
      cropMode: 'none',
      format: 'image/webp',
      compressionMode: 'quality',
      quality: 82,
    },
  },
  {
    id: 'compact-150kb',
    label: 'Compact (<150KB)',
    hint: 'Max 1280px JPG',
    patch: {
      resizeMode: 'fit-width',
      targetWidth: 1280,
      preventUpscale: true,
      cropMode: 'none',
      format: 'image/jpeg',
      compressionMode: 'target-kb',
      targetKb: 150,
      convertPngToJpgForTargetKb: true,
    },
  },
];

const CROP_ASPECT_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '1:1 Square', value: 1 },
  { label: '300:80 Sig', value: 300 / 80 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
  { label: '3:4 Portrait', value: 3 / 4 },
];

const CUSTOM_CROP_ASPECT_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'Free', value: null },
  { label: '1:1', value: 1 },
  { label: '300:80', value: 300 / 80 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
];

const RESIZE_MODES: Array<{ id: BatchResizeMode; label: string }> = [
  { id: 'original', label: 'Keep Size' },
  { id: 'percentage', label: 'Scale %' },
  { id: 'fit-width', label: 'Max Width' },
  { id: 'max-bounds', label: 'Fit Box' },
  { id: 'exact-crop', label: 'Exact Crop' },
];

const SCALE_PRESETS = [25, 50, 75, 100, 150] as const;
const KB_PRESETS = [20, 50, 60, 100, 150, 300] as const;
const BG_SWATCHES = ['#ffffff', '#f8fafc', '#e2e8f0', '#000000'] as const;

function makeItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeUniqueZipFilename(desired: string, usedNames: Set<string>): string {
  if (!usedNames.has(desired)) {
    usedNames.add(desired);
    return desired;
  }
  const dotIdx = desired.lastIndexOf('.');
  const stem = dotIdx > 0 ? desired.slice(0, dotIdx) : desired;
  const ext = dotIdx > 0 ? desired.slice(dotIdx) : '';
  let counter = 2;
  let candidate = `${stem}-${counter}${ext}`;
  while (usedNames.has(candidate)) {
    counter += 1;
    candidate = `${stem}-${counter}${ext}`;
  }
  usedNames.add(candidate);
  return candidate;
}

export function BatchImageEditor({
  initialFiles,
  onConsumeInitialFiles,
  onEditSingleFile,
}: BatchImageEditorProps) {
  const [items, setItems] = useState<BatchImageItem[]>([]);
  const [settings, setSettings] = useState<BatchEditSettings>(DEFAULT_BATCH_SETTINGS);
  const [activeTab, setActiveTab] = useState<BatchControlTab>('resize');
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);

  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [progressDone, setProgressDone] = useState(0);
  const [progressTotal, setProgressTotal] = useState(0);
  const [isZipping, setIsZipping] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [mobileLightboxTab, setMobileLightboxTab] = useState<'processed' | 'original'>(
    'processed'
  );
  const [sampleIndex, setSampleIndex] = useState(0);
  const [customCropAspect, setCustomCropAspect] = useState<number | null>(null);
  const [sampleLoaded, setSampleLoaded] = useState<{
    id: string;
    image: HTMLImageElement;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const trackedUrlsRef = useRef<Set<string>>(new Set());
  const cancelBatchRef = useRef(false);
  const itemsRef = useRef<BatchImageItem[]>([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const registerUrl = useCallback((url: string) => {
    trackedUrlsRef.current.add(url);
    return url;
  }, []);

  const revokeUrl = useCallback((url?: string) => {
    if (!url) return;
    if (trackedUrlsRef.current.has(url)) {
      trackedUrlsRef.current.delete(url);
    }
    URL.revokeObjectURL(url);
  }, []);

  useEffect(() => {
    const urlSet = trackedUrlsRef.current;
    return () => {
      cancelBatchRef.current = true;
      urlSet.forEach((url) => URL.revokeObjectURL(url));
      urlSet.clear();
    };
  }, []);

  const enqueueFiles = useCallback(
    async (fileList: File[] | FileList) => {
      const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) {
        setStatusNotice('Please add valid image files (JPG, PNG, WebP, BMP, or GIF).');
        return;
      }

      setStatusNotice(null);

      const loadedItems: BatchImageItem[] = [];
      for (const file of imageFiles) {
        try {
          const loaded = await loadImageFromFile(file);
          registerUrl(loaded.objectUrl);
          loadedItems.push({
            id: makeItemId(),
            file,
            name: file.name,
            originalSize: file.size,
            originalWidth: loaded.width,
            originalHeight: loaded.height,
            originalUrl: loaded.objectUrl,
            status: 'pending',
          });
        } catch {
          // Skip unreadable image files gracefully
        }
      }

      if (loadedItems.length > 0) {
        setItems((prev) => [...prev, ...loadedItems]);
      } else {
        setStatusNotice('Could not decode the selected image files.');
      }
    },
    [registerUrl]
  );

  // Ingest initial files handed off from Single mode if any
  useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return;
    let active = true;
    const filesCopy = [...initialFiles];
    Promise.resolve().then(() => {
      if (!active) return;
      void enqueueFiles(filesCopy);
      onConsumeInitialFiles?.();
    });
    return () => {
      active = false;
    };
  }, [initialFiles, enqueueFiles, onConsumeInitialFiles]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!previewItemId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItemId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewItemId]);

  const safeSampleIndex = items.length > 0 ? Math.min(sampleIndex, items.length - 1) : 0;
  const sampleItem = items[safeSampleIndex] ?? null;
  const sampleItemId = sampleItem?.id ?? null;
  const sampleItemFile = sampleItem?.file ?? null;

  // Load current sample image element for interactive/directional crop preview
  useEffect(() => {
    if (!sampleItemId || !sampleItemFile) return;
    let active = true;
    let loadedObjUrl: string | null = null;

    loadImageFromFile(sampleItemFile)
      .then((loaded) => {
        loadedObjUrl = loaded.objectUrl;
        if (active) {
          setSampleLoaded({ id: sampleItemId, image: loaded.image });
        }
        URL.revokeObjectURL(loaded.objectUrl);
        loadedObjUrl = null;
      })
      .catch(() => {
        if (loadedObjUrl) URL.revokeObjectURL(loadedObjUrl);
      });

    return () => {
      active = false;
      if (loadedObjUrl) URL.revokeObjectURL(loadedObjUrl);
    };
  }, [sampleItemId, sampleItemFile]);

  const sampleTransformedCanvas = useMemo(() => {
    if (!sampleItemId || !sampleLoaded || sampleLoaded.id !== sampleItemId) {
      return null;
    }
    return renderTransformedCanvas(sampleLoaded.image, {
      rotationDeg: settings.rotationDeg,
      flipH: settings.flipH,
      flipV: settings.flipV,
      fillBg:
        settings.format === 'image/jpeg' ? settings.backgroundColor : undefined,
    });
  }, [
    sampleItemId,
    sampleLoaded,
    settings.rotationDeg,
    settings.flipH,
    settings.flipV,
    settings.format,
    settings.backgroundColor,
  ]);

  const updateSettings = useCallback(
    (patch: Partial<BatchEditSettings>, clearRecipe = true) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      if (clearRecipe) setActiveRecipeId(null);
      if (itemsRef.current.some((item) => item.status === 'done')) {
        setSettingsDirty(true);
      }
    },
    []
  );

  const handleAnchorChange = useCallback(
    (ax: number, ay: number) => {
      updateSettings({ cropAnchorX: ax, cropAnchorY: ay });
    },
    [updateSettings]
  );

  const handleCustomCropChange = useCallback(
    (nextCrop: NormalizedCropRect) => {
      updateSettings({ customCrop: nextCrop });
    },
    [updateSettings]
  );

  const applyRecipe = (recipe: BatchRecipe) => {
    setActiveRecipeId(recipe.id);
    setSettings((prev) => ({ ...prev, ...recipe.patch }));
    if (itemsRef.current.some((item) => item.status === 'done')) {
      setSettingsDirty(true);
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) {
        revokeUrl(target.originalUrl);
        revokeUrl(target.processedUrl);
      }
      return prev.filter((it) => it.id !== id);
    });
    if (previewItemId === id) setPreviewItemId(null);
  };

  const handleClearAll = () => {
    if (isProcessingBatch) {
      cancelBatchRef.current = true;
    }
    items.forEach((it) => {
      revokeUrl(it.originalUrl);
      revokeUrl(it.processedUrl);
    });
    setItems([]);
    setSettingsDirty(false);
    setProgressDone(0);
    setProgressTotal(0);
    setStatusNotice(null);
    setPreviewItemId(null);
  };

  const handleProcessBatch = async (onlyPending = false) => {
    const snapshot = itemsRef.current;
    const targets = snapshot.filter((item) =>
      onlyPending ? item.status !== 'done' : true
    );
    if (targets.length === 0 || isProcessingBatch) return;

    cancelBatchRef.current = false;
    setIsProcessingBatch(true);
    setSettingsDirty(false);
    setStatusNotice(null);
    setProgressDone(0);
    setProgressTotal(targets.length);

    const activeSettings = { ...settings };
    let completed = 0;

    for (const target of targets) {
      if (cancelBatchRef.current) break;

      setItems((prev) =>
        prev.map((it) =>
          it.id === target.id
            ? { ...it, status: 'processing', errorMessage: undefined }
            : it
        )
      );

      // Yield a frame so progress bar and status badge paint smoothly
      await new Promise((resolve) => setTimeout(resolve, 16));

      try {
        const result = await processBatchImage(target.file, activeSettings);
        const nextProcessedUrl = registerUrl(URL.createObjectURL(result.blob));

        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== target.id) return it;
            revokeUrl(it.processedUrl);
            return {
              ...it,
              status: 'done',
              processedUrl: nextProcessedUrl,
              processedBlob: result.blob,
              processedWidth: result.width,
              processedHeight: result.height,
              processedSize: result.blob.size,
              processedFormat: result.format,
              outputName: result.outputName,
              qualityUsed: result.qualityUsed,
              targetReached: result.targetReached,
            };
          })
        );
      } catch (err: unknown) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === target.id
              ? {
                  ...it,
                  status: 'error',
                  errorMessage:
                    err instanceof Error ? err.message : 'Failed to process image',
                }
              : it
          )
        );
      }

      completed += 1;
      setProgressDone(completed);
    }

    setIsProcessingBatch(false);
    if (cancelBatchRef.current) {
      setStatusNotice(`Batch paused after ${completed} of ${targets.length} images.`);
    }
  };

  const handleDownloadSingle = (item: BatchImageItem) => {
    if (!item.processedUrl || !item.outputName) return;
    const link = document.createElement('a');
    link.href = item.processedUrl;
    link.download = item.outputName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadZip = async () => {
    const doneItems = items.filter(
      (it): it is BatchImageItem & { processedBlob: Blob; outputName: string } =>
        it.status === 'done' && Boolean(it.processedBlob) && Boolean(it.outputName)
    );
    if (doneItems.length === 0 || isZipping) return;

    setIsZipping(true);
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      for (const item of doneItems) {
        const uniqueName = makeUniqueZipFilename(item.outputName, usedNames);
        zip.file(uniqueName, item.processedBlob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `biswas-box-images-${doneItems.length}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      setIsZipping(false);
    }
  };

  const summary = useMemo(() => {
    let totalOriginal = 0;
    let totalProcessed = 0;
    let comparableOriginal = 0;
    let doneCount = 0;
    let pendingCount = 0;

    for (const item of items) {
      totalOriginal += item.originalSize;
      if (item.status === 'done' && item.processedSize !== undefined) {
        doneCount += 1;
        totalProcessed += item.processedSize;
        comparableOriginal += item.originalSize;
      } else {
        pendingCount += 1;
      }
    }

    const savedDeltaPct =
      doneCount > 0 && comparableOriginal > 0
        ? Math.round(((totalProcessed - comparableOriginal) / comparableOriginal) * 100)
        : 0;

    return {
      totalCount: items.length,
      doneCount,
      pendingCount,
      totalOriginal,
      totalProcessed,
      savedDeltaPct,
    };
  }, [items]);

  const previewItem = useMemo(
    () => items.find((it) => it.id === previewItemId) ?? null,
    [items, previewItemId]
  );

  const rotateStep = (delta: number) => {
    const next = ((settings.rotationDeg + delta + 540) % 360) - 180;
    updateSettings({ rotationDeg: next });
  };

  const progressPct =
    progressTotal > 0 ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0;

  return (
    <div className="space-y-5">
      {/* Hidden Multi-File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/bmp,image/gif"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void enqueueFiles(e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Quick One-Click Batch Recipes */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-3.5 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Quick Batch Presets</span>
          </div>
          <span className="text-[11px] text-slate-400 dark:text-zinc-500 hidden sm:inline">
            One-click recipes for common workflows
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {QUICK_RECIPES.map((recipe) => {
            const active = activeRecipeId === recipe.id;
            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => applyRecipe(recipe)}
                className={`text-left rounded-xl border px-3 py-2.5 transition-all duration-200 cursor-pointer ${
                  active
                    ? 'border-emerald-500/50 bg-emerald-500/10 ring-1 ring-emerald-500/25'
                    : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 hover:border-emerald-500/40 hover:bg-slate-100/70 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div
                  className={`text-xs font-semibold truncate ${
                    active
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-800 dark:text-zinc-100'
                  }`}
                >
                  {recipe.label}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                  {recipe.hint}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {statusNotice && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
          {statusNotice}
        </div>
      )}

      {/* Main 12-Column Responsive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Batch Queue, Dropzone, Progress & Export */}
        <div className="lg:col-span-7 space-y-4">
          {/* Batch Summary Cards */}
          {items.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Queue
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                  {summary.doneCount}/{summary.totalCount}
                  <span className="ml-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    ready
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Original
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-slate-800 dark:text-zinc-100">
                  {formatFileSize(summary.totalOriginal)}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/15 px-3.5 py-2.5 shadow-xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Output
                  </span>
                  {summary.doneCount > 0 && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                        summary.savedDeltaPct <= 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {summary.savedDeltaPct <= 0
                        ? `${summary.savedDeltaPct}%`
                        : `+${summary.savedDeltaPct}%`}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {summary.doneCount > 0 ? formatFileSize(summary.totalProcessed) : '—'}
                </div>
              </div>
            </div>
          )}

          {/* Queue Surface */}
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                void enqueueFiles(e.dataTransfer.files);
              }
            }}
            className={`rounded-2xl border bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs transition-all duration-200 space-y-4 ${
              isDraggingOver
                ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-500/5'
                : 'border-slate-200/80 dark:border-zinc-800/80'
            }`}
          >
            {items.length === 0 ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-emerald-500/60 bg-slate-50/50 dark:bg-zinc-950/30 p-8 sm:p-12 text-center transition cursor-pointer flex flex-col items-center justify-center gap-3.5"
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Upload className="w-7 h-7" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                    Drop multiple images here
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                    Select 2, 10, or 50+ images to resize, compress to target KB, rotate, convert, and download together as a ZIP.
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-medium shadow-xs">
                  <FileImage className="w-4 h-4" />
                  <span>Select Multiple Images</span>
                </span>
              </div>
            ) : (
              <>
                {/* Queue Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    Image Queue ({items.length})
                    {settingsDirty && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        Settings changed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isProcessingBatch}
                      className="inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 transition cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Images</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="inline-flex h-8 items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 text-xs font-medium text-slate-600 dark:text-zinc-300 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                {/* Live Progress Bar */}
                {isProcessingBatch && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Processing {progressDone} of {progressTotal} images...
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          cancelBatchRef.current = true;
                        }}
                        className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200/80 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Queue List */}
                <div className="space-y-2 max-h-115 overflow-y-auto pr-0.5">
                  {items.map((item) => {
                    const itemDeltaPct =
                      item.status === 'done' && item.processedSize !== undefined
                        ? Math.round(
                            ((item.processedSize - item.originalSize) /
                              Math.max(1, item.originalSize)) *
                              100
                          )
                        : 0;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-2.5 sm:p-3 flex items-center gap-3 transition-colors ${
                          item.status === 'done'
                            ? 'border-emerald-500/25 bg-emerald-500/3 dark:bg-emerald-950/10'
                            : item.status === 'error'
                              ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20'
                              : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40'
                        }`}
                      >
                        {/* Thumbnail Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setMobileLightboxTab(
                              item.processedUrl ? 'processed' : 'original'
                            );
                            setPreviewItemId(item.id);
                          }}
                          title="Inspect image preview"
                          className="relative w-13 h-13 sm:w-15 sm:h-15 rounded-lg border border-slate-200/80 dark:border-zinc-700 overflow-hidden shrink-0 bg-slate-100 dark:bg-zinc-900 cursor-pointer group"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.processedUrl ?? item.originalUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Eye className="w-4 h-4" />
                          </div>
                          {item.status === 'processing' && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white">
                              <Loader2 className="w-4 h-4 animate-spin" />
                            </div>
                          )}
                        </button>

                        {/* Details */}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
                              {item.name}
                            </span>

                            {item.status === 'done' && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                            <span>
                              {item.originalWidth}×{item.originalHeight} ·{' '}
                              {formatFileSize(item.originalSize)}
                            </span>

                            {item.status === 'done' &&
                              item.processedWidth &&
                              item.processedHeight &&
                              item.processedSize !== undefined && (
                                <>
                                  <span className="text-slate-300 dark:text-zinc-600">→</span>
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                    {item.processedWidth}×{item.processedHeight} ·{' '}
                                    {formatFileSize(item.processedSize)}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                                      itemDeltaPct <= 0
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {itemDeltaPct <= 0
                                      ? `${itemDeltaPct}%`
                                      : `+${itemDeltaPct}%`}
                                  </span>
                                </>
                              )}

                            {item.status === 'pending' && (
                              <span className="text-slate-400 dark:text-zinc-500">
                                · Ready to process
                              </span>
                            )}

                            {item.status === 'error' && (
                              <span className="text-rose-600 dark:text-rose-400">
                                · {item.errorMessage || 'Failed'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Item Actions */}
                        <div className="shrink-0 flex items-center gap-1">
                          {onEditSingleFile && (
                            <button
                              type="button"
                              onClick={() => onEditSingleFile(item.file)}
                              title="Open in Single Image Editor"
                              aria-label={`Edit ${item.name} in single mode`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {item.status === 'done' && item.processedUrl && (
                            <button
                              type="button"
                              onClick={() => handleDownloadSingle(item)}
                              title="Download processed image"
                              aria-label={`Download ${item.outputName || item.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15 transition cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            disabled={isProcessingBatch}
                            title="Remove from queue"
                            aria-label={`Remove ${item.name}`}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer disabled:opacity-40"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Primary Batch Run & ZIP Export Bar */}
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                  <ToolButton
                    variant="primary"
                    onClick={() => void handleProcessBatch(false)}
                    disabled={isProcessingBatch || items.length === 0}
                    className="h-11 px-5 text-xs sm:text-sm flex-1"
                  >
                    {isProcessingBatch ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          Processing ({progressDone}/{progressTotal})...
                        </span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>
                          {summary.doneCount > 0 && !settingsDirty
                            ? `Re-process All (${items.length})`
                            : settingsDirty
                              ? `Apply New Settings (${items.length})`
                              : `Process ${items.length} Image${items.length > 1 ? 's' : ''}`}
                        </span>
                      </>
                    )}
                  </ToolButton>

                  {summary.doneCount > 0 && (
                    <ToolButton
                      variant="active"
                      onClick={() => void handleDownloadZip()}
                      disabled={isZipping || isProcessingBatch}
                      className="h-11 px-4 text-xs sm:text-sm shrink-0"
                    >
                      {isZipping ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Building ZIP...</span>
                        </>
                      ) : (
                        <>
                          <Archive className="w-4 h-4" />
                          <span>Download ZIP ({summary.doneCount})</span>
                        </>
                      )}
                    </ToolButton>
                  )}
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right: Modular Batch Settings Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs space-y-5">
          {/* Batch Panel Tabs */}
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950/70 border border-slate-200/70 dark:border-zinc-800"
            role="tablist"
          >
            {(
              [
                { id: 'resize', label: 'Resize', icon: Maximize2 },
                { id: 'crop', label: 'Crop', icon: Crop },
                { id: 'compress', label: 'Compress', icon: Gauge },
                { id: 'export', label: 'Export', icon: SlidersHorizontal },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: Resize */}
          {activeTab === 'resize' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Resize Strategy
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {RESIZE_MODES.map((mode) => {
                    const active = settings.resizeMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => updateSettings({ resizeMode: mode.id })}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent shadow-2xs'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/50 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {settings.resizeMode === 'original' && (
                <p className="text-xs text-slate-500 dark:text-zinc-400 rounded-xl bg-slate-50 dark:bg-zinc-950/50 border border-slate-200/70 dark:border-zinc-800 p-3">
                  Each image keeps its original pixel dimensions (aspect ratio untouched).
                </p>
              )}

              {settings.resizeMode === 'percentage' && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-zinc-200">
                      Scale Factor
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {settings.scalePercent}%
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SCALE_PRESETS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => updateSettings({ scalePercent: pct })}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
                          settings.scalePercent === pct
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={200}
                    step={5}
                    value={settings.scalePercent}
                    onChange={(e) =>
                      updateSettings({ scalePercent: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
              )}

              {settings.resizeMode === 'fit-width' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-200">
                    Target Width (px) — Height scales proportionally
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={10000}
                    value={settings.targetWidth}
                    onChange={(e) =>
                      updateSettings({
                        targetWidth: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                  />
                </div>
              )}

              {(settings.resizeMode === 'max-bounds' ||
                settings.resizeMode === 'exact-crop') && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                        {settings.resizeMode === 'max-bounds'
                          ? 'Max Width (px)'
                          : 'Crop Width (px)'}
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={10000}
                        value={settings.targetWidth}
                        onChange={(e) =>
                          updateSettings({
                            targetWidth: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                        {settings.resizeMode === 'max-bounds'
                          ? 'Max Height (px)'
                          : 'Crop Height (px)'}
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={10000}
                        value={settings.targetHeight}
                        onChange={(e) =>
                          updateSettings({
                            targetHeight: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                  {settings.resizeMode === 'exact-crop' ? (
                    <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                            Crop Direction
                          </div>
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                            {settings.cropMode === 'custom-rect'
                              ? 'Custom Visual Box'
                              : describeCropAnchor(
                                  settings.cropAnchorX,
                                  settings.cropAnchorY
                                )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab('crop')}
                          className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Visual Crop Preview →
                        </button>
                      </div>

                      {settings.cropMode === 'custom-rect' ? (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                          <span>Using custom box drawn in Crop tab.</span>
                          <button
                            type="button"
                            onClick={() => updateSettings({ cropMode: 'aspect-anchor' })}
                            className="font-semibold text-slate-700 dark:text-zinc-200 hover:underline cursor-pointer shrink-0"
                          >
                            Use Anchor
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <CropAnchorGrid
                            anchorX={settings.cropAnchorX}
                            anchorY={settings.cropAnchorY}
                            onChange={handleAnchorChange}
                          />
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                            Pick which side or corner to keep when cropping photos to{' '}
                            <strong>
                              {settings.targetWidth}×{settings.targetHeight}
                            </strong>
                            .
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Scales each image to fit within these bounds while preserving its original aspect ratio.
                    </p>
                  )}
                </div>
              )}

              {settings.resizeMode !== 'original' &&
                settings.resizeMode !== 'exact-crop' && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={settings.preventUpscale}
                      onChange={(e) =>
                        updateSettings({ preventUpscale: e.target.checked })
                      }
                      className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span>Do not upscale smaller images</span>
                  </label>
                )}
            </div>
          )}

          {/* TAB 2: Compress */}
          {activeTab === 'compress' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'quality', label: 'Quality Slider' },
                    { id: 'target-kb', label: 'Target Max KB' },
                  ] as const
                ).map((mode) => {
                  const active = settings.compressionMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => updateSettings({ compressionMode: mode.id })}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                          : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/50 text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {settings.compressionMode === 'quality' ? (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-zinc-200">
                      Export Quality (JPG / WebP)
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {settings.quality}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={1}
                    value={settings.quality}
                    onChange={(e) => updateSettings({ quality: Number(e.target.value) })}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    PNG exports remain lossless; switch to JPG or WebP in Export for maximum compression.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="relative">
                    <input
                      type="number"
                      min={5}
                      max={20000}
                      value={settings.targetKb}
                      onChange={(e) =>
                        updateSettings({
                          targetKb: Math.max(5, Number(e.target.value) || 5),
                        })
                      }
                      className="w-full h-11 pl-3.5 pr-12 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                      KB max
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {KB_PRESETS.map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => updateSettings({ targetKb: kb })}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                          settings.targetKb === kb
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        {kb} KB
                      </button>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.convertPngToJpgForTargetKb}
                      onChange={(e) =>
                        updateSettings({ convertPngToJpgForTargetKb: e.target.checked })
                      }
                      className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span>Auto-convert PNG files to JPG to hit target KB</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Crop & Rotate */}
          {activeTab === 'crop' && (() => {
            const effectiveCropMode: BatchCropMode =
              settings.resizeMode === 'exact-crop' && settings.cropMode === 'none'
                ? 'aspect-anchor'
                : settings.cropMode;

            const effectiveAspectRatio =
              settings.resizeMode === 'exact-crop'
                ? Math.max(1, settings.targetWidth) / Math.max(1, settings.targetHeight)
                : settings.cropAspectRatio;

            return (
              <div className="space-y-4">
                {/* Crop Strategy Pills */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Batch Crop Mode
                    </span>
                    {settings.resizeMode === 'exact-crop' && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                        Exact {settings.targetWidth}×{settings.targetHeight}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'none', label: 'No Crop' },
                        { id: 'aspect-anchor', label: 'Directional' },
                        { id: 'custom-rect', label: 'Custom Box' },
                      ] as const
                    ).map((opt) => {
                      const active = effectiveCropMode === opt.id;
                      const disabled =
                        opt.id === 'none' && settings.resizeMode === 'exact-crop';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            if (opt.id === 'custom-rect' && settings.resizeMode === 'exact-crop') {
                              setCustomCropAspect(effectiveAspectRatio);
                            }
                            updateSettings({ cropMode: opt.id });
                          }}
                          className={`py-2 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent shadow-2xs'
                              : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Directional Aspect Crop Controls */}
                {effectiveCropMode === 'aspect-anchor' && (
                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                    {settings.resizeMode !== 'exact-crop' && (
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                          Crop Aspect Ratio
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {CROP_ASPECT_OPTIONS.map((opt) => {
                            const active =
                              Math.abs(effectiveAspectRatio - opt.value) < 0.01;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() =>
                                  updateSettings({ cropAspectRatio: opt.value })
                                }
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                                  active
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 p-3">
                      <CropAnchorGrid
                        anchorX={settings.cropAnchorX}
                        anchorY={settings.cropAnchorY}
                        onChange={handleAnchorChange}
                      />

                      <div className="flex-1 space-y-2.5 min-w-0">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-zinc-100">
                            Anchor: {describeCropAnchor(settings.cropAnchorX, settings.cropAnchorY)}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                            <span>Horizontal (Left → Right)</span>
                            <span className="tabular-nums font-semibold">
                              {Math.round(settings.cropAnchorX * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(settings.cropAnchorX * 100)}
                            onChange={(e) =>
                              updateSettings({
                                cropAnchorX: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                            <span>Vertical (Top → Bottom)</span>
                            <span className="tabular-nums font-semibold">
                              {Math.round(settings.cropAnchorY * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(settings.cropAnchorY * 100)}
                            onChange={(e) =>
                              updateSettings({
                                cropAnchorY: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Custom Visual Frame Controls */}
                {effectiveCropMode === 'custom-rect' && (
                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                        Frame Aspect Lock
                      </span>
                      <button
                        type="button"
                        onClick={() => updateSettings({ customCrop: { ...FULL_CROP_RECT } })}
                        className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Reset Frame
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_CROP_ASPECT_OPTIONS.map((opt) => {
                        const active =
                          opt.value === null
                            ? customCropAspect === null
                            : customCropAspect !== null &&
                              Math.abs(customCropAspect - opt.value) < 0.01;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setCustomCropAspect(opt.value)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                              active
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-center rounded-xl border border-slate-200/70 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 p-2 text-[10px] tabular-nums">
                      <div>
                        <span className="text-slate-400 block">Left</span>
                        <strong className="text-slate-700 dark:text-zinc-200">
                          {Math.round(settings.customCrop.x * 100)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Top</span>
                        <strong className="text-slate-700 dark:text-zinc-200">
                          {Math.round(settings.customCrop.y * 100)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Width</span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {Math.round(settings.customCrop.width * 100)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Height</span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {Math.round(settings.customCrop.height * 100)}%
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Interactive Sample Preview */}
                {effectiveCropMode !== 'none' && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300 truncate">
                        {sampleItem
                          ? `Preview (${safeSampleIndex + 1}/${items.length}): ${sampleItem.name}`
                          : 'Live Batch Crop Preview'}
                      </span>

                      {items.length > 1 && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSampleIndex(
                                (safeSampleIndex - 1 + items.length) % items.length
                              )
                            }
                            aria-label="Previous sample image"
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSampleIndex((safeSampleIndex + 1) % items.length)
                            }
                            aria-label="Next sample image"
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {sampleTransformedCanvas ? (
                      <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-950/60 p-2.5">
                        {effectiveCropMode === 'aspect-anchor' ? (
                          <DirectionalCropPreview
                            transformedCanvas={sampleTransformedCanvas}
                            aspectRatio={effectiveAspectRatio}
                            anchorX={settings.cropAnchorX}
                            anchorY={settings.cropAnchorY}
                            onAnchorChange={handleAnchorChange}
                          />
                        ) : (
                          <InteractiveCropper
                            transformedCanvas={sampleTransformedCanvas}
                            crop={settings.customCrop}
                            aspectRatio={customCropAspect}
                            onChange={handleCustomCropChange}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 p-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                        Add images to preview &amp; drag your crop region directly on a sample photo.
                      </div>
                    )}
                  </div>
                )}

                {/* Orientation: Flip & Rotate */}
                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Orientation ({settings.rotationDeg}°)
                    </span>
                    {(settings.rotationDeg !== 0 || settings.flipH || settings.flipV) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({ rotationDeg: 0, flipH: false, flipV: false })
                        }
                        className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => rotateStep(-90)}
                      className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>90° Left</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => rotateStep(90)}
                      className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>90° Right</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateSettings({ flipH: !settings.flipH })}
                      className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        settings.flipH
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200'
                      }`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>Flip H</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateSettings({ flipV: !settings.flipV })}
                      className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        settings.flipV
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200'
                      }`}
                    >
                      <FlipVertical2 className="w-3.5 h-3.5" />
                      <span>Flip V</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 4: Export */}
          {activeTab === 'export' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Output Format
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'keep-original', label: 'Keep Original' },
                      { id: 'image/jpeg', label: 'JPG / JPEG' },
                      { id: 'image/webp', label: 'WebP' },
                      { id: 'image/png', label: 'PNG' },
                    ] satisfies Array<{ id: BatchFormatOption; label: string }>
                  ).map((opt) => {
                    const active = settings.format === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSettings({ format: opt.id })}
                        className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-200">
                  Filename Suffix (optional)
                </label>
                <input
                  type="text"
                  value={settings.filenameSuffix}
                  onChange={(e) => updateSettings({ filenameSuffix: e.target.value })}
                  placeholder="Leave blank for name-WxH.ext"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <span className="block text-xs font-medium text-slate-700 dark:text-zinc-200">
                  JPG Transparent Background Fill
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950/60 text-xs font-mono cursor-pointer">
                    <input
                      type="color"
                      value={settings.backgroundColor}
                      onChange={(e) =>
                        updateSettings({ backgroundColor: e.target.value })
                      }
                      className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span>{settings.backgroundColor.toUpperCase()}</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    {BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateSettings({ backgroundColor: hex })}
                        aria-label={`Set background fill ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-lg border border-slate-300 dark:border-zinc-600 cursor-pointer ${
                          settings.backgroundColor.toLowerCase() === hex
                            ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-zinc-900'
                            : ''
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Live Recipe Summary Footer */}
          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
            <span>
              <strong className="text-slate-700 dark:text-zinc-200">
                {settings.cropMode === 'custom-rect'
                  ? 'Custom Crop'
                  : settings.cropMode === 'aspect-anchor' ||
                      settings.resizeMode === 'exact-crop'
                    ? describeCropAnchor(settings.cropAnchorX, settings.cropAnchorY)
                    : 'Full Frame'}
              </strong>{' '}
              ·{' '}
              <strong className="text-slate-700 dark:text-zinc-200">
                {settings.format === 'keep-original'
                  ? 'Same Format'
                  : FORMAT_META[settings.format].ext.toUpperCase()}
              </strong>{' '}
              ·{' '}
              <strong className="text-slate-700 dark:text-zinc-200">
                {settings.compressionMode === 'target-kb'
                  ? `≤ ${settings.targetKb} KB`
                  : `${settings.quality}% quality`}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setSettings(DEFAULT_BATCH_SETTINGS);
                setActiveRecipeId(null);
              }}
              className="font-medium text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              Reset Settings
            </button>
          </div>
        </div>
      </div>

      {/* Before / After Comparison Lightbox Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs p-4 flex items-center justify-center"
          onClick={() => setPreviewItemId(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl border border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {previewItem.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {previewItem.originalWidth}×{previewItem.originalHeight} (
                  {formatFileSize(previewItem.originalSize)})
                  {previewItem.processedSize !== undefined &&
                    previewItem.processedWidth &&
                    previewItem.processedHeight && (
                      <>
                        {' '}
                        → {previewItem.processedWidth}×{previewItem.processedHeight} (
                        {formatFileSize(previewItem.processedSize)})
                      </>
                    )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewItemId(null)}
                aria-label="Close preview"
                className="w-9 h-9 rounded-xl border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-zinc-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {previewItem.processedUrl ? (
              <>
                {/* Mobile toggle */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950 sm:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileLightboxTab('processed')}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      mobileLightboxTab === 'processed'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Processed
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileLightboxTab('original')}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      mobileLightboxTab === 'original'
                        ? 'bg-slate-800 text-white dark:bg-zinc-800'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Original
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    className={`space-y-2 ${
                      mobileLightboxTab === 'original' ? 'block' : 'hidden sm:block'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                      Original · {formatFileSize(previewItem.originalSize)}
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-950/60 p-3 flex items-center justify-center min-h-56">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewItem.originalUrl}
                        alt="Original preview"
                        className="max-h-72 w-auto h-auto object-contain rounded-lg"
                      />
                    </div>
                  </div>

                  <div
                    className={`space-y-2 ${
                      mobileLightboxTab === 'processed' ? 'block' : 'hidden sm:block'
                    }`}
                  >
                    <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      Processed ·{' '}
                      {previewItem.processedSize !== undefined
                        ? formatFileSize(previewItem.processedSize)
                        : ''}
                    </div>
                    <div className="rounded-xl border border-emerald-500/30 bg-slate-100/70 dark:bg-zinc-950/60 p-3 flex items-center justify-center min-h-56">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewItem.processedUrl}
                        alt="Processed preview"
                        className="max-h-72 w-auto h-auto object-contain rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-950/60 p-4 flex items-center justify-center min-h-64">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewItem.originalUrl}
                  alt={previewItem.name}
                  className="max-h-80 w-auto h-auto object-contain rounded-lg"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {previewItem.status === 'done' && previewItem.processedUrl && (
                <ToolButton
                  variant="primary"
                  onClick={() => handleDownloadSingle(previewItem)}
                >
                  <Download className="w-4 h-4" />
                  <span>Download Processed</span>
                </ToolButton>
              )}
              <ToolButton variant="secondary" onClick={() => setPreviewItemId(null)}>
                Close
              </ToolButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
