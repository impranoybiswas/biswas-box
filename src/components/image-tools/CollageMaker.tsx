'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FlipHorizontal2,
  GripVertical,
  ImagePlus,
  LayoutGrid,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Trash2,
  Type,
  Upload,
  ZoomIn,
} from 'lucide-react';
import {
  CAPTION_COLOR_SWATCHES,
  COLLAGE_ASPECT_PRESETS,
  COLLAGE_GRADIENT_PRESETS,
  COLLAGE_SOLID_SWATCHES,
  computeCollageOutputDimensions,
  computeSlotCoverMetrics,
  type CollageAspectId,
  type CollageBackgroundMode,
  type CollageGeometry,
  type CollageImageAsset,
  type CollageLayout,
  type CollageResolutionPreset,
  type CollageSlotState,
  type CollageStyleConfig,
  exportCollageBlob,
  pickDefaultLayoutIdForCount,
  renderCollageToCanvas,
  resolveCollageLayout,
  STATIC_COLLAGE_LAYOUTS,
} from '@/utils/collageRenderer';
import {
  FORMAT_META,
  formatFileSize,
  type ImageOutputFormat,
  loadImageFromFile,
} from '@/utils/imageProcessor';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';
import { UrlImportInput } from '@/components/ui/UrlImportInput';

type LayoutFilterTab = 'matched' | 'all' | '2' | '3' | '4' | '5-6' | '7-9+';

const ACCEPTED_MIME_HINT = 'image/jpeg,image/png,image/webp,image/gif';

const DEFAULT_STYLE: CollageStyleConfig = {
  gap: 14,
  padding: 20,
  cornerRadius: 16,
  shadow: true,
  backgroundMode: 'solid',
  backgroundColor: '#ffffff',
  gradientId: COLLAGE_GRADIENT_PRESETS[0].id,
  caption: {
    enabled: false,
    text: '',
    position: 'bottom',
    fontSize: 32,
    color: '#0f172a',
  },
};

function createEmptySlotState(imageId: string | null = null): CollageSlotState {
  return {
    imageId,
    zoom: 1,
    panX: 0,
    panY: 0,
    rotationDeg: 0,
    flipH: false,
  };
}

function makeAssetId(counter: number): string {
  return `collage-img-${counter}`;
}

export function CollageMaker({ isActive = true }: { isActive?: boolean }) {
  const [assets, setAssets] = useState<CollageImageAsset[]>([]);
  const assetsRef = useRef<CollageImageAsset[]>([]);
  const assetCounterRef = useRef(0);

  const [layoutId, setLayoutId] = useState<string>('4-grid-2x2');
  const [layoutFilter, setLayoutFilter] = useState<LayoutFilterTab>('all');
  const [slotStates, setSlotStates] = useState<CollageSlotState[]>(() =>
    Array.from({ length: 4 }, () => createEmptySlotState(null))
  );
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(0);

  const [aspectId, setAspectId] = useState<CollageAspectId>('1:1');
  const [customWidth, setCustomWidth] = useState<number>(1600);
  const [customHeight, setCustomHeight] = useState<number>(1200);
  const [resolutionPreset, setResolutionPreset] =
    useState<CollageResolutionPreset>(2048);

  const [style, setStyle] = useState<CollageStyleConfig>(DEFAULT_STYLE);
  const [outputFormat, setOutputFormat] = useState<ImageOutputFormat>('image/png');
  const [qualityPercent, setQualityPercent] = useState<number>(92);

  const [isDraggingUpload, setIsDraggingUpload] = useState(false);
  const [draggedSlotIndex, setDraggedSlotIndex] = useState<number | null>(null);
  const [dragOverSlotIndex, setDragOverSlotIndex] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);

  const addImagesInputRef = useRef<HTMLInputElement | null>(null);
  const replaceSlotInputRef = useRef<HTMLInputElement | null>(null);
  const pendingReplaceSlotRef = useRef<number | null>(null);

  const previewFrameRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const geometryRef = useRef<CollageGeometry | null>(null);
  const [previewBoxSize, setPreviewBoxSize] = useState<{ width: number; height: number }>({
    width: 480,
    height: 480,
  });

  // Track pointer panning inside a tile
  const panDragRef = useRef<{
    pointerId: number;
    slotIndex: number;
    lastClientX: number;
    lastClientY: number;
  } | null>(null);

  // Sync ref for cleanup
  useEffect(() => {
    assetsRef.current = assets;
  }, [assets]);

  // Revoke all object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of assetsRef.current) {
        URL.revokeObjectURL(item.objectUrl);
      }
    };
  }, []);

  const assetsById = useMemo(() => {
    const map = new Map<string, CollageImageAsset>();
    for (const asset of assets) {
      map.set(asset.id, asset);
    }
    return map;
  }, [assets]);

  const activeLayout: CollageLayout = useMemo(
    () => resolveCollageLayout(layoutId, assets.length),
    [layoutId, assets.length]
  );

  const outputDimensions = useMemo(
    () =>
      computeCollageOutputDimensions(
        aspectId,
        resolutionPreset,
        customWidth,
        customHeight
      ),
    [aspectId, resolutionPreset, customWidth, customHeight]
  );

  const normalizedSlotStates = useMemo(() => {
    const targetLen = activeLayout.slots.length;
    return Array.from({ length: targetLen }, (_, idx) => {
      const existing = slotStates[idx];
      if (existing) return existing;
      const fallbackAsset = assets[idx];
      return createEmptySlotState(fallbackAsset ? fallbackAsset.id : null);
    });
  }, [activeLayout.slots.length, slotStates, assets]);

  // Measure preview container responsively
  useEffect(() => {
    const el = previewFrameRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPreviewBoxSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isActive, aspectId, customWidth, customHeight]);

  // Render crisp devicePixelRatio-aware preview canvas
  useEffect(() => {
    if (!isActive) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const ratio = outputDimensions.width / Math.max(1, outputDimensions.height);
    const maxW = Math.max(240, previewBoxSize.width);
    const maxH = Math.max(240, previewBoxSize.height);

    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }

    drawW = Math.max(120, Math.round(drawW));
    drawH = Math.max(120, Math.round(drawH));

    const dpr = typeof window !== 'undefined' ? Math.min(2.5, window.devicePixelRatio || 1) : 1;

    geometryRef.current = renderCollageToCanvas({
      canvas,
      width: drawW,
      height: drawH,
      pixelRatio: dpr,
      layout: activeLayout,
      slotStates: normalizedSlotStates,
      assetsById,
      style,
      selectedSlotIndex,
      showSlotHints: true,
      outputFormatHint: outputFormat,
    });
  }, [
    isActive,
    previewBoxSize,
    outputDimensions,
    activeLayout,
    normalizedSlotStates,
    assetsById,
    style,
    selectedSlotIndex,
    outputFormat,
  ]);

  const applyLayoutAndPreserveSlots = useCallback(
    (nextLayoutId: string, availableAssets: CollageImageAsset[], resetTransforms = false) => {
      const nextLayout = resolveCollageLayout(nextLayoutId, availableAssets.length);
      setLayoutId(nextLayoutId);
      setSlotStates((prev) =>
        nextLayout.slots.map((_, idx) => {
          const prevSlot = prev[idx];
          if (!resetTransforms && prevSlot?.imageId && availableAssets.some((a) => a.id === prevSlot.imageId)) {
            return prevSlot;
          }
          const asset = availableAssets[idx] ?? null;
          return createEmptySlotState(asset ? asset.id : null);
        })
      );
      setSelectedSlotIndex((prevIdx) =>
        prevIdx !== null && prevIdx < nextLayout.slots.length ? prevIdx : 0
      );
    },
    []
  );

  const handleAddFiles = useCallback(
    async (fileList: File[]) => {
      const imageFiles = fileList.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) {
        setLoadError('Please select valid image files (JPG, PNG, WebP, or GIF).');
        return;
      }

      setLoadError(null);
      try {
        const loaded = await Promise.all(
          imageFiles.map(async (file) => {
            const { image, objectUrl, width, height } = await loadImageFromFile(file);
            assetCounterRef.current += 1;
            return {
              id: makeAssetId(assetCounterRef.current),
              file,
              name: file.name,
              size: file.size,
              width,
              height,
              image,
              objectUrl,
            } satisfies CollageImageAsset;
          })
        );

        const wasEmpty = assetsRef.current.length === 0;
        const nextAssets = [...assetsRef.current, ...loaded];
        setAssets(nextAssets);

        if (wasEmpty) {
          const idealLayout = pickDefaultLayoutIdForCount(nextAssets.length);
          setLayoutFilter('matched');
          applyLayoutAndPreserveSlots(idealLayout, nextAssets, true);
        } else {
          // Fill any currently empty slots automatically with newly uploaded images
          setSlotStates((prev) => {
            const targetLen = activeLayout.slots.length;
            const next = Array.from({ length: targetLen }, (_, idx) =>
              prev[idx] ? { ...prev[idx] } : createEmptySlotState(null)
            );
            let queueIdx = 0;
            for (let i = 0; i < next.length && queueIdx < loaded.length; i++) {
              if (!next[i].imageId) {
                next[i] = createEmptySlotState(loaded[queueIdx].id);
                queueIdx += 1;
              }
            }
            return next;
          });
        }
      } catch {
        setLoadError('Some image files could not be decoded.');
      }
    },
    [activeLayout.slots.length, applyLayoutAndPreserveSlots]
  );

  // Paste image support when Collage tab is active
  useEffect(() => {
    if (!isActive) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        void handleAddFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isActive, handleAddFiles]);

  const handleReplaceSlotWithFile = useCallback(async (slotIndex: number, file: File) => {
    if (!file.type.startsWith('image/')) {
      setLoadError('Please choose a valid image file.');
      return;
    }
    setLoadError(null);
    try {
      const { image, objectUrl, width, height } = await loadImageFromFile(file);
      assetCounterRef.current += 1;
      const newAsset: CollageImageAsset = {
        id: makeAssetId(assetCounterRef.current),
        file,
        name: file.name,
        size: file.size,
        width,
        height,
        image,
        objectUrl,
      };
      setAssets((prev) => [...prev, newAsset]);
      setSlotStates((prev) => {
        const next = Array.from({ length: activeLayout.slots.length }, (_, idx) =>
          prev[idx] ? { ...prev[idx] } : createEmptySlotState(null)
        );
        next[slotIndex] = createEmptySlotState(newAsset.id);
        return next;
      });
      setSelectedSlotIndex(slotIndex);
    } catch {
      setLoadError('Could not load replacement image.');
    }
  }, [activeLayout.slots.length]);

  const handleRemoveAsset = useCallback(
    (assetId: string) => {
      const target = assetsRef.current.find((a) => a.id === assetId);
      if (target) {
        URL.revokeObjectURL(target.objectUrl);
      }
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      setSlotStates((prev) =>
        prev.map((slot) =>
          slot.imageId === assetId ? createEmptySlotState(null) : slot
        )
      );
    },
    []
  );

  const handleSwapSlots = useCallback(
    (indexA: number, indexB: number) => {
      if (indexA === indexB) return;
      setSlotStates((prev) => {
        const len = activeLayout.slots.length;
        const next = Array.from({ length: len }, (_, idx) =>
          prev[idx] ? { ...prev[idx] } : createEmptySlotState(null)
        );
        if (indexA < 0 || indexB < 0 || indexA >= len || indexB >= len) return prev;
        const temp = next[indexA];
        next[indexA] = next[indexB];
        next[indexB] = temp;
        return next;
      });
      setSelectedSlotIndex(indexB);
    },
    [activeLayout.slots.length]
  );

  const handleAutoArrange = useCallback(() => {
    if (assets.length === 0) return;
    const idealLayoutId = pickDefaultLayoutIdForCount(assets.length);
    const idealLayout = resolveCollageLayout(idealLayoutId, assets.length);
    setLayoutId(idealLayoutId);
    setSlotStates(
      idealLayout.slots.map((_, idx) =>
        createEmptySlotState(assets[idx % assets.length]?.id ?? null)
      )
    );
    setSelectedSlotIndex(0);
  }, [assets]);

  const handleShufflePhotos = useCallback(() => {
    if (assets.length === 0) return;
    const shuffled = [...assets];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setSlotStates((prev) =>
      activeLayout.slots.map((_, idx) => {
        const asset = shuffled[idx % shuffled.length];
        const prevSlot = prev[idx];
        return {
          ...(prevSlot ?? createEmptySlotState(null)),
          imageId: asset ? asset.id : null,
          panX: 0,
          panY: 0,
        };
      })
    );
  }, [assets, activeLayout.slots]);

  const handleResetCollage = useCallback(() => {
    for (const item of assetsRef.current) {
      URL.revokeObjectURL(item.objectUrl);
    }
    setAssets([]);
    setLayoutId('4-grid-2x2');
    setLayoutFilter('all');
    setSlotStates(Array.from({ length: 4 }, () => createEmptySlotState(null)));
    setSelectedSlotIndex(0);
    setAspectId('1:1');
    setResolutionPreset(2048);
    setStyle(DEFAULT_STYLE);
    setOutputFormat('image/png');
    setQualityPercent(92);
    setLoadError(null);
  }, []);

  const updateSelectedSlot = useCallback(
    (updater: (current: CollageSlotState) => CollageSlotState) => {
      if (selectedSlotIndex === null) return;
      setSlotStates((prev) => {
        const len = activeLayout.slots.length;
        const next = Array.from({ length: len }, (_, idx) =>
          prev[idx] ? { ...prev[idx] } : createEmptySlotState(null)
        );
        if (selectedSlotIndex < 0 || selectedSlotIndex >= len) return prev;
        next[selectedSlotIndex] = updater(next[selectedSlotIndex]);
        return next;
      });
    },
    [selectedSlotIndex, activeLayout.slots.length]
  );

  // Canvas hit-test helper in CSS pixel coordinates
  const findSlotAtPointer = useCallback((clientX: number, clientY: number): number | null => {
    const canvas = previewCanvasRef.current;
    const geom = geometryRef.current;
    if (!canvas || !geom) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const box of geom.slotBoxes) {
      if (
        x >= box.x &&
        x <= box.x + box.width &&
        y >= box.y &&
        y <= box.y + box.height
      ) {
        return box.index;
      }
    }
    return null;
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hitIndex = findSlotAtPointer(e.clientX, e.clientY);
    if (hitIndex === null) return;

    setSelectedSlotIndex(hitIndex);
    const slotState = normalizedSlotStates[hitIndex];
    if (!slotState?.imageId) {
      // Clicking an empty slot prompts to pick an image for it
      pendingReplaceSlotRef.current = hitIndex;
      replaceSlotInputRef.current?.click();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = {
      pointerId: e.pointerId,
      slotIndex: hitIndex,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = panDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.lastClientX;
    const dy = e.clientY - drag.lastClientY;
    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;

    const geom = geometryRef.current;
    const box = geom?.slotBoxes[drag.slotIndex];
    const slotState = normalizedSlotStates[drag.slotIndex];
    const asset = slotState?.imageId ? assetsById.get(slotState.imageId) : undefined;
    if (!box || !slotState || !asset) return;

    const { maxOffsetX, maxOffsetY } = computeSlotCoverMetrics(
      box.width,
      box.height,
      asset.width,
      asset.height,
      slotState.rotationDeg,
      slotState.zoom
    );

    setSlotStates((prev) => {
      const len = activeLayout.slots.length;
      const next = Array.from({ length: len }, (_, idx) =>
        prev[idx] ? { ...prev[idx] } : createEmptySlotState(null)
      );
      const curr = next[drag.slotIndex];
      if (!curr) return prev;

      const deltaPanX = maxOffsetX > 0.5 ? dx / maxOffsetX : 0;
      const deltaPanY = maxOffsetY > 0.5 ? dy / maxOffsetY : 0;

      next[drag.slotIndex] = {
        ...curr,
        panX: Math.max(-1, Math.min(1, curr.panX + deltaPanX)),
        panY: Math.max(-1, Math.min(1, curr.panY + deltaPanY)),
      };
      return next;
    });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current && panDragRef.current.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panDragRef.current = null;
    }
  };

  // Filtered layout list based on active filter chip
  const filteredLayouts = useMemo(() => {
    const autoBento = resolveCollageLayout('auto-bento', assets.length);
    const allWithAuto = [...STATIC_COLLAGE_LAYOUTS, autoBento];
    const count = assets.length;

    if (layoutFilter === 'matched' && count >= 2) {
      if (count >= 9) {
        return [
          STATIC_COLLAGE_LAYOUTS.find((l) => l.id === '9-grid-3x3')!,
          autoBento,
        ].filter(Boolean);
      }
      const exact = STATIC_COLLAGE_LAYOUTS.filter((l) => l.photoCount === count);
      return exact.length > 0 ? [...exact, autoBento] : allWithAuto;
    }
    if (layoutFilter === '2') return STATIC_COLLAGE_LAYOUTS.filter((l) => l.photoCount === 2);
    if (layoutFilter === '3') return STATIC_COLLAGE_LAYOUTS.filter((l) => l.photoCount === 3);
    if (layoutFilter === '4') return STATIC_COLLAGE_LAYOUTS.filter((l) => l.photoCount === 4);
    if (layoutFilter === '5-6')
      return STATIC_COLLAGE_LAYOUTS.filter((l) => l.photoCount === 5 || l.photoCount === 6);
    if (layoutFilter === '7-9+') {
      return [
        ...STATIC_COLLAGE_LAYOUTS.filter((l) => l.photoCount >= 7),
        autoBento,
      ];
    }
    return allWithAuto;
  }, [layoutFilter, assets.length]);

  const selectedSlot =
    selectedSlotIndex !== null ? normalizedSlotStates[selectedSlotIndex] ?? null : null;
  const selectedAsset = selectedSlot?.imageId ? assetsById.get(selectedSlot.imageId) : undefined;

  const activeAspectPreset =
    COLLAGE_ASPECT_PRESETS.find((p) => p.id === aspectId) ?? COLLAGE_ASPECT_PRESETS[0];

  const handleDownloadCollage = async () => {
    setIsExporting(true);
    try {
      const blob = await exportCollageBlob({
        width: outputDimensions.width,
        height: outputDimensions.height,
        layout: activeLayout,
        slotStates: normalizedSlotStates,
        assetsById,
        style,
        format: outputFormat,
        qualityPercent,
      });
      const url = URL.createObjectURL(blob);
      const ext = FORMAT_META[outputFormat].ext;
      const link = document.createElement('a');
      link.href = url;
      link.download = `biswas-box-collage-${activeAspectPreset.fileSlug}.${ext}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setLoadError('Export failed. Please try a smaller resolution or fewer photos.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyCollageImage = async () => {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setLoadError('Clipboard image copy is not supported in this browser.');
      return;
    }
    setIsExporting(true);
    try {
      const blob = await exportCollageBlob({
        width: outputDimensions.width,
        height: outputDimensions.height,
        layout: activeLayout,
        slotStates: normalizedSlotStates,
        assetsById,
        style,
        format: 'image/png',
        qualityPercent: 100,
      });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 1800);
    } catch {
      setLoadError('Unable to copy collage image to clipboard.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hidden multi-file & slot-replace inputs */}
      <input
        ref={addImagesInputRef}
        type="file"
        multiple
        accept={ACCEPTED_MIME_HINT}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) void handleAddFiles(files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={replaceSlotInputRef}
        type="file"
        accept={ACCEPTED_MIME_HINT}
        onChange={(e) => {
          const file = e.target.files?.[0];
          const slotIdx = pendingReplaceSlotRef.current;
          pendingReplaceSlotRef.current = null;
          if (file && slotIdx !== null) {
            void handleReplaceSlotWithFile(slotIdx, file);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {loadError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {loadError}
        </div>
      )}

      {/* Initial Empty Upload Dropzone */}
      {assets.length === 0 ? (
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
              void handleAddFiles(Array.from(e.dataTransfer.files));
            }}
            onClick={() => addImagesInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                addImagesInputRef.current?.click();
              }
            }}
            className={`rounded-3xl border-2 border-dashed p-10 sm:p-16 text-center transition cursor-pointer flex flex-col items-center justify-center gap-4 ${
              isDraggingUpload
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/80 hover:border-emerald-500/60 hover:bg-slate-50/70 dark:hover:bg-zinc-900'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <LayoutGrid className="w-8 h-8" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
                Drop Atleast 2 Photos to create a Collage
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                Select multiple JPG, PNG, WebP or GIF images, or paste with Ctrl+V. Smart grids auto-adapt to your photo count.
              </p>
            </div>
            <ToolButton variant="primary" type="button">
              <Upload className="w-4 h-4" />
              <span>Select Photos</span>
            </ToolButton>
          </div>

          <ToolCard className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              Or Add Image from URL
            </div>
            <UrlImportInput
              placeholder="https://example.com/photo.jpg"
              buttonLabel="Add Image"
              defaultFilename="collage-image.png"
              acceptHint="Loads public PNG, JPG, WebP, or GIF URLs without canvas tainting."
              onImport={async ({ file }) => {
                await handleAddFiles([file]);
              }}
            />
          </ToolCard>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT WORKSPACE: Canvas Preview + Grid Layouts + Uploaded Strip + Tile Inspector */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-5">
            {/* Top Action & Uploaded Photos Strip */}
            <ToolCard className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Photos ({assets.length})
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-zinc-500 hidden sm:inline">
                    Drag onto a slot or click to assign
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant="secondary"
                    onClick={() => addImagesInputRef.current?.click()}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add More Images</span>
                  </ToolButton>
                  <ToolButton variant="secondary" onClick={handleAutoArrange}>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto-Arrange</span>
                  </ToolButton>
                  <ToolButton variant="secondary" onClick={handleShufflePhotos}>
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Shuffle</span>
                  </ToolButton>
                  <ToolButton variant="danger" onClick={handleResetCollage}>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </ToolButton>
                </div>
              </div>

              {/* Compact Thumbnail Tray */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {assets.map((asset, index) => (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/collage-asset-id', asset.id);
                    }}
                    onClick={() => {
                      if (selectedSlotIndex !== null) {
                        updateSelectedSlot(() => createEmptySlotState(asset.id));
                      }
                    }}
                    title={`Click to assign ${asset.name} to active slot, or drag onto a tile`}
                    className="group relative shrink-0 w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 cursor-pointer hover:border-emerald-500 transition"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.objectUrl}
                      alt={asset.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-black/65 px-1 text-[10px] font-semibold text-white">
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${asset.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveAsset(asset.id);
                      }}
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addImagesInputRef.current?.click()}
                  className="shrink-0 w-14 h-14 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 flex flex-col items-center justify-center text-slate-400 hover:text-emerald-600 hover:border-emerald-500 transition cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span className="text-[10px] font-medium mt-0.5">Add</span>
                </button>
              </div>
            </ToolCard>

            {/* Live Canvas Preview Stage */}
            <ToolCard className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    Live Collage Preview
                  </span>
                  <span className="rounded-lg bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-zinc-300">
                    {outputDimensions.width} × {outputDimensions.height} px
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Drag inside a tile to pan · Select tile to zoom/rotate
                </span>
              </div>

              <div
                ref={previewFrameRef}
                onDragOver={(e) => {
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const files = Array.from(e.dataTransfer.files);
                  if (files.length > 0) {
                    void handleAddFiles(files);
                  }
                }}
                className="relative w-full h-90 sm:h-115 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] dark:bg-[repeating-conic-gradient(#27272a_0%_25%,#18181b_0%_50%)] bg-size-[20px_20px] flex items-center justify-center p-3 overflow-hidden"
              >
                <canvas
                  ref={previewCanvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className="max-w-full max-h-full rounded-lg shadow-md cursor-grab active:cursor-grabbing touch-none"
                />
              </div>

              {/* Interactive Slot Reorder & Drag-Swap Strip */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                  <span className="font-semibold text-slate-700 dark:text-zinc-300">
                    Grid Slots (Drag any slot onto another to swap)
                  </span>
                  <span>
                    Active:{' '}
                    {selectedSlotIndex !== null ? `Slot ${selectedSlotIndex + 1}` : 'None'}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {normalizedSlotStates.map((slot, idx) => {
                    const asset = slot.imageId ? assetsById.get(slot.imageId) : undefined;
                    const isSelected = selectedSlotIndex === idx;
                    const isDropTarget = dragOverSlotIndex === idx;
                    return (
                      <div
                        key={`slot-card-${idx}`}
                        draggable
                        onDragStart={(e) => {
                          setDraggedSlotIndex(idx);
                          e.dataTransfer.setData('text/collage-slot-index', String(idx));
                        }}
                        onDragEnd={() => {
                          setDraggedSlotIndex(null);
                          setDragOverSlotIndex(null);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverSlotIndex !== idx) setDragOverSlotIndex(idx);
                        }}
                        onDragLeave={() => {
                          if (dragOverSlotIndex === idx) setDragOverSlotIndex(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlotIndex(null);
                          const droppedAssetId = e.dataTransfer.getData('text/collage-asset-id');
                          if (droppedAssetId) {
                            setSlotStates((prev) => {
                              const next = Array.from(
                                { length: activeLayout.slots.length },
                                (_, sIdx) =>
                                  prev[sIdx] ? { ...prev[sIdx] } : createEmptySlotState(null)
                              );
                              next[idx] = createEmptySlotState(droppedAssetId);
                              return next;
                            });
                            setSelectedSlotIndex(idx);
                            return;
                          }
                          const fromIdxStr = e.dataTransfer.getData('text/collage-slot-index');
                          const fromIdx =
                            fromIdxStr !== '' ? Number(fromIdxStr) : draggedSlotIndex;
                          if (fromIdx !== null && Number.isFinite(fromIdx)) {
                            handleSwapSlots(fromIdx, idx);
                          }
                          setDraggedSlotIndex(null);
                        }}
                        onClick={() => setSelectedSlotIndex(idx)}
                        className={`relative rounded-xl border p-1.5 transition cursor-pointer select-none ${
                          isDropTarget
                            ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30'
                            : isSelected
                              ? 'border-emerald-500 bg-emerald-500/5'
                              : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/60 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-600 dark:text-zinc-300">
                            <GripVertical className="w-3 h-3 text-slate-400" />
                            #{idx + 1}
                          </span>
                          {asset && (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                              {slot.zoom.toFixed(1)}×
                            </span>
                          )}
                        </div>
                        <div className="h-11 w-full rounded-lg overflow-hidden bg-slate-200/60 dark:bg-zinc-800 flex items-center justify-center">
                          {asset ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={asset.objectUrl}
                              alt={asset.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-400">Empty</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Selected Tile Controls */}
              {selectedSlotIndex !== null && selectedSlot && (
                <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/50 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      Tile #{selectedSlotIndex + 1} Controls
                      {selectedAsset ? ` · ${selectedAsset.name}` : ' · Empty Slot'}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolButton
                        variant="secondary"
                        disabled={selectedSlotIndex === 0}
                        onClick={() =>
                          handleSwapSlots(selectedSlotIndex, selectedSlotIndex - 1)
                        }
                        title="Swap left"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Move Left</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        disabled={selectedSlotIndex >= normalizedSlotStates.length - 1}
                        onClick={() =>
                          handleSwapSlots(selectedSlotIndex, selectedSlotIndex + 1)
                        }
                        title="Swap right"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Move Right</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        onClick={() => {
                          pendingReplaceSlotRef.current = selectedSlotIndex;
                          replaceSlotInputRef.current?.click();
                        }}
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{selectedAsset ? 'Replace' : 'Pick Photo'}</span>
                      </ToolButton>
                      {selectedAsset && (
                        <>
                          <ToolButton
                            variant="secondary"
                            onClick={() =>
                              updateSelectedSlot((curr) => ({
                                ...curr,
                                rotationDeg: (curr.rotationDeg + 90) % 360,
                              }))
                            }
                            title="Rotate 90°"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant={selectedSlot.flipH ? 'active' : 'secondary'}
                            onClick={() =>
                              updateSelectedSlot((curr) => ({
                                ...curr,
                                flipH: !curr.flipH,
                              }))
                            }
                            title="Flip Horizontal"
                          >
                            <FlipHorizontal2 className="w-3.5 h-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="secondary"
                            onClick={() =>
                              updateSelectedSlot((curr) => ({
                                ...curr,
                                zoom: 1,
                                panX: 0,
                                panY: 0,
                                rotationDeg: 0,
                                flipH: false,
                              }))
                            }
                            title="Reset zoom & position"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </ToolButton>
                          <ToolButton
                            variant="danger"
                            onClick={() => updateSelectedSlot(() => createEmptySlotState(null))}
                            title="Clear slot"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </ToolButton>
                        </>
                      )}
                    </div>
                  </div>

                  {selectedAsset && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-1">
                      <label className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                          <span className="inline-flex items-center gap-1">
                            <ZoomIn className="w-3 h-3 text-emerald-500" />
                            Zoom
                          </span>
                          <span>{selectedSlot.zoom.toFixed(2)}×</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={3}
                          step={0.05}
                          value={selectedSlot.zoom}
                          onChange={(e) =>
                            updateSelectedSlot((curr) => ({
                              ...curr,
                              zoom: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                          <span>Horizontal Pan</span>
                          <span>{Math.round(selectedSlot.panX * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.02}
                          value={selectedSlot.panX}
                          onChange={(e) =>
                            updateSelectedSlot((curr) => ({
                              ...curr,
                              panX: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                          <span>Vertical Pan</span>
                          <span>{Math.round(selectedSlot.panY * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.02}
                          value={selectedSlot.panY}
                          onChange={(e) =>
                            updateSelectedSlot((curr) => ({
                              ...curr,
                              panY: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </ToolCard>

            {/* Grid Layout Selector & Aspect Ratio Presets */}
            <ToolCard className="p-4 sm:p-5 space-y-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Grid Layouts ({activeLayout.name})
                  </span>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        assets.length >= 2
                          ? { id: 'matched', label: `Match (${assets.length})` }
                          : null,
                        { id: 'all', label: 'All' },
                        { id: '2', label: '2' },
                        { id: '3', label: '3' },
                        { id: '4', label: '4' },
                        { id: '5-6', label: '5–6' },
                        { id: '7-9+', label: '7–9+' },
                      ].filter(Boolean) as Array<{ id: LayoutFilterTab; label: string }>
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setLayoutFilter(chip.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          layoutFilter === chip.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SVG Wireframe Grid Picker */}
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                  {filteredLayouts.map((layout) => {
                    const active = activeLayout.id === layout.id;
                    const isExactCountMatch = layout.photoCount === assets.length;
                    return (
                      <button
                        key={layout.id}
                        type="button"
                        onClick={() => applyLayoutAndPreserveSlots(layout.id, assets)}
                        title={layout.name}
                        className={`group flex flex-col items-center gap-1.5 rounded-xl border p-2 transition cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : isExactCountMatch
                              ? 'border-emerald-500/35 bg-white dark:bg-zinc-900 hover:border-emerald-500'
                              : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <svg
                          viewBox="0 0 36 36"
                          className="w-9 h-9"
                          aria-hidden="true"
                        >
                          {layout.slots.map((s, sIdx) => (
                            <rect
                              key={sIdx}
                              x={s.x * 34 + 1.5}
                              y={s.y * 34 + 1.5}
                              width={Math.max(2, s.width * 34 - 2)}
                              height={Math.max(2, s.height * 34 - 2)}
                              rx={2}
                              className={
                                active
                                  ? 'fill-emerald-500/30 stroke-emerald-600 dark:stroke-emerald-400'
                                  : 'fill-slate-200/80 dark:fill-zinc-700/80 stroke-slate-400 dark:stroke-zinc-500'
                              }
                              strokeWidth={1.1}
                            />
                          ))}
                        </svg>
                        <span className="text-[10px] font-medium text-center leading-tight line-clamp-1">
                          {layout.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Aspect Ratio Presets */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 block">
                  Canvas Aspect Ratio
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COLLAGE_ASPECT_PRESETS.map((preset) => {
                    const active = aspectId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setAspectId(preset.id)}
                        className={`rounded-xl border px-3 py-1.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-700 dark:text-zinc-300 hover:border-emerald-400'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{preset.label}</div>
                        <div
                          className={`text-[10px] ${
                            active ? 'text-emerald-100' : 'text-slate-400 dark:text-zinc-500'
                          }`}
                        >
                          {preset.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {aspectId === 'custom' && (
                  <div className="grid grid-cols-2 gap-3 pt-2 max-w-sm">
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                        Width (px)
                      </span>
                      <input
                        type="number"
                        min={100}
                        max={6000}
                        value={customWidth}
                        onChange={(e) => setCustomWidth(Number(e.target.value) || 1080)}
                        className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 text-xs text-slate-900 dark:text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                        Height (px)
                      </span>
                      <input
                        type="number"
                        min={100}
                        max={6000}
                        value={customHeight}
                        onChange={(e) => setCustomHeight(Number(e.target.value) || 1080)}
                        className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 text-xs text-slate-900 dark:text-zinc-100"
                      />
                    </label>
                  </div>
                )}
              </div>
            </ToolCard>
          </div>

          {/* RIGHT SIDEBAR: Styling, Background, Caption & Export */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-5">
            {/* Spacing & Border Styling */}
            <ToolCard className="p-4 sm:p-5 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Frame & Tile Styling
              </h2>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                  <span>Spacing / Gap</span>
                  <span>{style.gap} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={style.gap}
                  onChange={(e) =>
                    setStyle((prev) => ({ ...prev, gap: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                  <span>Outer Padding / Margin</span>
                  <span>{style.padding} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={style.padding}
                  onChange={(e) =>
                    setStyle((prev) => ({ ...prev, padding: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                  <span>Corner Radius</span>
                  <span>{style.cornerRadius} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={48}
                  step={1}
                  value={style.cornerRadius}
                  onChange={(e) =>
                    setStyle((prev) => ({
                      ...prev,
                      cornerRadius: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Subtle Tile Drop Shadow
                </span>
                <input
                  type="checkbox"
                  checked={style.shadow}
                  onChange={(e) =>
                    setStyle((prev) => ({ ...prev, shadow: e.target.checked }))
                  }
                  className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                />
              </label>

              {/* Background Style */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-zinc-800/80">
                <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300 block">
                  Background Style
                </span>

                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800/80 p-1">
                  {(
                    [
                      { id: 'solid', label: 'Solid' },
                      { id: 'gradient', label: 'Gradient' },
                      { id: 'transparent', label: 'Transparent' },
                    ] as Array<{ id: CollageBackgroundMode; label: string }>
                  ).map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        setStyle((prev) => ({ ...prev, backgroundMode: bg.id }));
                        if (bg.id === 'transparent') {
                          setOutputFormat('image/png');
                        }
                      }}
                      className={`h-8 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        style.backgroundMode === bg.id
                          ? 'bg-white dark:bg-zinc-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>

                {style.backgroundMode === 'solid' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="color"
                      aria-label="Custom background color"
                      value={style.backgroundColor}
                      onChange={(e) =>
                        setStyle((prev) => ({
                          ...prev,
                          backgroundColor: e.target.value,
                        }))
                      }
                      className="w-8 h-8 rounded-lg border border-slate-200 dark:border-zinc-700 cursor-pointer bg-transparent"
                    />
                    {COLLAGE_SOLID_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.color}
                        type="button"
                        title={swatch.label}
                        onClick={() =>
                          setStyle((prev) => ({
                            ...prev,
                            backgroundColor: swatch.color,
                          }))
                        }
                        style={{ backgroundColor: swatch.color }}
                        className={`w-7 h-7 rounded-lg border transition cursor-pointer ${
                          style.backgroundColor.toLowerCase() ===
                          swatch.color.toLowerCase()
                            ? 'border-emerald-500 ring-2 ring-emerald-500/30 scale-105'
                            : 'border-slate-300 dark:border-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                )}

                {style.backgroundMode === 'gradient' && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {COLLAGE_GRADIENT_PRESETS.map((g) => {
                      const active = style.gradientId === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            setStyle((prev) => ({ ...prev, gradientId: g.id }))
                          }
                          className={`rounded-xl border p-1.5 text-center transition cursor-pointer ${
                            active
                              ? 'border-emerald-500 ring-2 ring-emerald-500/25'
                              : 'border-slate-200 dark:border-zinc-800'
                          }`}
                        >
                          <div
                            className="h-6 w-full rounded-lg mb-1"
                            style={{
                              background: `linear-gradient(${g.angleDeg}deg, ${g.from}, ${g.to})`,
                            }}
                          />
                          <span className="text-[10px] font-medium text-slate-600 dark:text-zinc-300">
                            {g.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {style.backgroundMode === 'transparent' && (
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Transparent background exports cleanly as PNG (falls back to white if JPG is chosen).
                  </p>
                )}
              </div>

              {/* Optional Caption / Watermark Title */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-zinc-800/80">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    <Type className="w-3.5 h-3.5 text-emerald-500" />
                    Caption / Title Bar
                  </span>
                  <input
                    type="checkbox"
                    checked={style.caption.enabled}
                    onChange={(e) =>
                      setStyle((prev) => ({
                        ...prev,
                        caption: { ...prev.caption, enabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                  />
                </label>

                {style.caption.enabled && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      placeholder="Write a collage title or caption..."
                      value={style.caption.text}
                      onChange={(e) =>
                        setStyle((prev) => ({
                          ...prev,
                          caption: { ...prev.caption, text: e.target.value },
                        }))
                      }
                      className="w-full h-9 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setStyle((prev) => ({
                            ...prev,
                            caption: { ...prev.caption, position: 'top' },
                          }))
                        }
                        className={`h-8 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                          style.caption.position === 'top'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        Top Bar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setStyle((prev) => ({
                            ...prev,
                            caption: { ...prev.caption, position: 'bottom' },
                          }))
                        }
                        className={`h-8 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                          style.caption.position === 'bottom'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        Bottom Bar
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                        <span>Text Size</span>
                        <span>{style.caption.fontSize} px</span>
                      </div>
                      <input
                        type="range"
                        min={18}
                        max={64}
                        step={1}
                        value={style.caption.fontSize}
                        onChange={(e) =>
                          setStyle((prev) => ({
                            ...prev,
                            caption: {
                              ...prev.caption,
                              fontSize: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-emerald-600 cursor-pointer"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="color"
                        aria-label="Caption color"
                        value={style.caption.color}
                        onChange={(e) =>
                          setStyle((prev) => ({
                            ...prev,
                            caption: { ...prev.caption, color: e.target.value },
                          }))
                        }
                        className="w-7 h-7 rounded-lg border border-slate-200 dark:border-zinc-700 cursor-pointer bg-transparent"
                      />
                      {CAPTION_COLOR_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setStyle((prev) => ({
                              ...prev,
                              caption: { ...prev.caption, color: c },
                            }))
                          }
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded-md border cursor-pointer ${
                            style.caption.color.toLowerCase() === c.toLowerCase()
                              ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                              : 'border-slate-300 dark:border-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ToolCard>

            {/* Export Settings & Action Buttons */}
            <ToolCard className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Export Collage
                </h2>
                <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                  {outputDimensions.width} × {outputDimensions.height} px
                </span>
              </div>

              {/* Format */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 block">
                  Format
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['image/png', 'image/jpeg', 'image/webp'] as ImageOutputFormat[]).map(
                    (fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setOutputFormat(fmt)}
                        className={`h-9 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          outputFormat === fmt
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-700 dark:text-zinc-300 hover:border-emerald-400'
                        }`}
                      >
                        {FORMAT_META[fmt].ext.toUpperCase()}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Resolution */}
              {aspectId !== 'custom' && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 block">
                    Output Resolution
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { value: 1080, title: 'Standard', sub: '1080px' },
                        { value: 2048, title: 'High', sub: '2048px' },
                        { value: 3000, title: 'Ultra Print', sub: '3000px' },
                      ] as Array<{
                        value: CollageResolutionPreset;
                        title: string;
                        sub: string;
                      }>
                    ).map((res) => (
                      <button
                        key={res.value}
                        type="button"
                        onClick={() => setResolutionPreset(res.value)}
                        className={`rounded-xl border px-2 py-1.5 text-center transition cursor-pointer ${
                          resolutionPreset === res.value
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        <div className="text-[11px] font-semibold leading-tight">
                          {res.title}
                        </div>
                        <div className="text-[10px] opacity-75">{res.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quality Slider for JPG / WebP */}
              {FORMAT_META[outputFormat].supportsQuality && (
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                    <span>Quality</span>
                    <span>{qualityPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    step={1}
                    value={qualityPercent}
                    onChange={(e) => setQualityPercent(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </label>
              )}

              <div className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center justify-between">
                <span>
                  Loaded assets total:{' '}
                  {formatFileSize(assets.reduce((acc, a) => acc + a.size, 0))}
                </span>
                <span>{normalizedSlotStates.filter((s) => s.imageId).length}/{normalizedSlotStates.length} filled</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <ToolButton
                  variant="primary"
                  disabled={isExporting}
                  onClick={() => void handleDownloadCollage()}
                  className="w-full"
                >
                  <Download className="w-4 h-4" />
                  <span>{isExporting ? 'Rendering...' : 'Download Collage'}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  disabled={isExporting}
                  onClick={() => void handleCopyCollageImage()}
                  className="w-full"
                >
                  {copiedImage ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Image</span>
                    </>
                  )}
                </ToolButton>
              </div>
            </ToolCard>
          </div>
        </div>
      )}
    </div>
  );
}
