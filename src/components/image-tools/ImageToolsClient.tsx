'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Crop,
  Download,
  FileImage,
  FlipHorizontal2,
  FlipVertical2,
  Gauge,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  PenTool,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Stamp,
  Undo2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  buildDownloadFilename,
  canvasToBlob,
  compressCanvasToTargetKb,
  computeCenteredAspectCrop,
  FORMAT_META,
  formatFileSize,
  FULL_CROP_RECT,
  type ImageOutputFormat,
  inferOutputFormat,
  loadImageFromFile,
  type NormalizedCropRect,
  renderOutputCanvas,
  renderTransformedCanvas,
} from '@/utils/imageProcessor';
import { InteractiveCropper } from '@/components/image-tools/InteractiveCropper';
import { InteractiveLayerCanvas } from '@/components/image-tools/InteractiveLayerCanvas';
import { LayersTabPanel } from '@/components/image-tools/LayersTabPanel';
import { WatermarkTabPanel } from '@/components/image-tools/WatermarkTabPanel';
import { BatchImageEditor } from '@/components/image-tools/BatchImageEditor';
import { ImageToSvgPanel } from '@/components/image-tools/ImageToSvgPanel';
import { CollageMaker } from '@/components/image-tools/CollageMaker';
import {
  compositeImageLayers,
  DEFAULT_LAYER_STUDIO_STATE,
  loadOverlayImage,
  type EditorLayer,
  type ImageOverlayLayer,
  type LayerStudioState,
  type MaskAndOverlayConfig,
  type ShapeKind,
  type ShapeLayer,
  type TextLayer,
  type WatermarkConfig,
} from '@/utils/imageLayerEngine';
import {
  ToolPageContainer,
  ToolPageHeader,
} from '@/components/ui/ToolUI';

type StudioMode = 'single' | 'batch' | 'svg' | 'collage';
type StudioTab = 'resize' | 'compress' | 'crop' | 'convert' | 'layers' | 'watermark';

interface LoadedImageSource {
  file: File;
  name: string;
  size: number;
  mimeType: string;
  width: number;
  height: number;
  image: HTMLImageElement;
  objectUrl: string;
}

function normalizeModeParam(raw: string | null): StudioMode {
  if (raw === 'batch' || raw === 'svg' || raw === 'collage' || raw === 'single') {
    return raw;
  }
  return 'single';
}

interface ProcessedOutputState {
  objectUrl: string;
  size: number;
  width: number;
  height: number;
  format: ImageOutputFormat;
}

interface CompressionFeedback {
  targetKb: number;
  achievedBytes: number;
  qualityPercent: number;
  targetReached: boolean;
  switchedToJpg?: boolean;
}

const ACCEPTED_MIME_HINT = 'image/jpeg,image/png,image/webp,image/bmp,image/gif';

const SCALE_PERCENT_PRESETS = [25, 50, 75, 150, 200] as const;

const CROP_ASPECT_PRESETS: Array<{ label: string; value: number | null }> = [
  { label: 'Free', value: null },
  { label: '1:1 Square', value: 1 },
  { label: '300:80 Signature', value: 300 / 80 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
];

const BG_COLOR_SWATCHES = ['#ffffff', '#f8fafc', '#e2e8f0', '#000000'] as const;

export function ImageToolsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const studioMode = normalizeModeParam(
    searchParams.get('tab') ?? searchParams.get('mode')
  );

  const handleModeChange = useCallback(
    (nextMode: StudioMode) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextMode === 'collage') {
        params.delete('mode');
        params.set('tab', 'collage');
      } else {
        params.delete('tab');
        params.set('mode', nextMode);
      }
      router.replace(`/tools/image-tools?${params.toString()}`, { scroll: false });
    },
    [router, searchParams]
  );

  const [pendingBatchFiles, setPendingBatchFiles] = useState<File[]>([]);
  const [pendingSvgFile, setPendingSvgFile] = useState<File | null>(null);
  const [source, setSource] = useState<LoadedImageSource | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('resize');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Transform & Crop
  const [rotationDeg, setRotationDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<NormalizedCropRect>(FULL_CROP_RECT);
  const [cropAspect, setCropAspect] = useState<number | null>(null);

  // Resize
  const [targetWidth, setTargetWidth] = useState(300);
  const [targetHeight, setTargetHeight] = useState(300);
  const [lockAspect, setLockAspect] = useState(true);
  const [scalePercent, setScalePercent] = useState(100);
  const [isFixedDimensionMode, setIsFixedDimensionMode] = useState(false);

  // BD Govt Presets auto-compress flags
  const [autoPassportUnder100, setAutoPassportUnder100] = useState(true);
  const [autoSignatureUnder60, setAutoSignatureUnder60] = useState(true);

  // Format & Compression
  const [outputFormat, setOutputFormat] = useState<ImageOutputFormat>('image/jpeg');
  const [quality, setQuality] = useState(90);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [targetKbInput, setTargetKbInput] = useState('100');
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionFeedback, setCompressionFeedback] =
    useState<CompressionFeedback | null>(null);

  // Processed output preview
  const [processed, setProcessed] = useState<ProcessedOutputState | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isFullscreen]);

  // Non-destructive Layers, Masking & Watermark + Undo/Redo history
  const [layerStudio, setLayerStudio] = useState<LayerStudioState>(
    DEFAULT_LAYER_STUDIO_STATE
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [historyStack, setHistoryStack] = useState<LayerStudioState[]>([
    DEFAULT_LAYER_STUDIO_STATE,
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [overlayImages, setOverlayImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const outputUrlRef = useRef<string | null>(null);
  const overlayUrlsRef = useRef<Set<string>>(new Set());

  // Revoke object URLs on unmount to prevent memory leaks
  useEffect(() => {
    const urls = overlayUrlsRef.current;
    return () => {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current);
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const commitLayerSnapshot = useCallback(
    (nextState?: LayerStudioState) => {
      const snapshot = nextState ?? layerStudio;
      setHistoryStack((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, snapshot].slice(-30);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [layerStudio, historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setLayerStudio(historyStack[nextIdx]);
  }, [historyIndex, historyStack]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= historyStack.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setLayerStudio(historyStack[nextIdx]);
  }, [historyIndex, historyStack]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z (or Cmd on macOS)
  useEffect(() => {
    if (studioMode !== 'single' || !source) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studioMode, source, handleUndo, handleRedo]);

  // Stage 1: Rotated & flipped intermediate canvas
  const transformedCanvas = useMemo(() => {
    if (!source) return null;
    return renderTransformedCanvas(source.image, {
      rotationDeg,
      flipH,
      flipV,
      fillBg: outputFormat === 'image/jpeg' ? backgroundColor : undefined,
    });
  }, [source, rotationDeg, flipH, flipV, outputFormat, backgroundColor]);

  const transformedW = transformedCanvas?.width ?? source?.width ?? 1;
  const transformedH = transformedCanvas?.height ?? source?.height ?? 1;

  // Stage 2: Cropped & resized base canvas
  const baseOutputCanvas = useMemo(() => {
    if (!transformedCanvas) return null;
    return renderOutputCanvas(transformedCanvas, {
      crop,
      targetWidth: Math.max(1, targetWidth),
      targetHeight: Math.max(1, targetHeight),
      format: outputFormat,
      backgroundColor,
    });
  }, [transformedCanvas, crop, targetWidth, targetHeight, outputFormat, backgroundColor]);

  // Stage 3: Composite Shape Mask + Vignette + Gradient + Layers + Watermark
  const outputCanvas = useMemo(() => {
    if (!baseOutputCanvas) return null;
    const hasOverlayEdits =
      layerStudio.layers.some((l) => l.visible) ||
      layerStudio.maskConfig.maskShape !== 'none' ||
      layerStudio.maskConfig.vignette > 0 ||
      layerStudio.maskConfig.gradientMode !== 'none' ||
      layerStudio.watermark.enabled;

    if (!hasOverlayEdits) return baseOutputCanvas;
    return compositeImageLayers(
      baseOutputCanvas,
      layerStudio,
      overlayImages,
      outputFormat,
      backgroundColor
    );
  }, [baseOutputCanvas, layerStudio, overlayImages, outputFormat, backgroundColor]);

  // Encode live preview Blob whenever outputCanvas / format / quality changes
  useEffect(() => {
    if (!outputCanvas) return;
    let cancelled = false;
    const normalizedQ = Math.max(0.01, Math.min(1, quality / 100));

    canvasToBlob(outputCanvas, outputFormat, normalizedQ)
      .then((blob) => {
        if (cancelled) return;
        const nextUrl = URL.createObjectURL(blob);
        if (outputUrlRef.current) {
          URL.revokeObjectURL(outputUrlRef.current);
        }
        outputUrlRef.current = nextUrl;
        setProcessed({
          objectUrl: nextUrl,
          size: blob.size,
          width: outputCanvas.width,
          height: outputCanvas.height,
          format: outputFormat,
        });
      })
      .catch(() => {
        // Ignore transient encoding errors
      });

    return () => {
      cancelled = true;
    };
  }, [outputCanvas, outputFormat, quality]);

  const resetEditsForSource = useCallback((loaded: LoadedImageSource) => {
    setRotationDeg(0);
    setFlipH(false);
    setFlipV(false);
    setCrop({ ...FULL_CROP_RECT });
    setCropAspect(null);
    setTargetWidth(loaded.width);
    setTargetHeight(loaded.height);
    setScalePercent(100);
    setLockAspect(true);
    setIsFixedDimensionMode(false);
    setOutputFormat(inferOutputFormat(loaded.mimeType));
    setQuality(90);
    setBackgroundColor('#ffffff');
    setCompressionFeedback(null);
    setCompareOriginal(false);
    setLayerStudio(DEFAULT_LAYER_STUDIO_STATE);
    setSelectedLayerId(null);
    setHistoryStack([DEFAULT_LAYER_STUDIO_STATE]);
    setHistoryIndex(0);
  }, []);

  // Layer, Mask & Watermark Mutation Handlers
  const handleAddTextLayer = () => {
    const id = `layer-text-${Date.now()}`;
    const nextLayer: TextLayer = {
      id,
      type: 'text',
      name: 'Text Caption',
      visible: true,
      locked: false,
      x: 0.5,
      y: 0.82,
      width: 0.6,
      height: 0.14,
      rotation: 0,
      opacity: 100,
      blendMode: 'source-over',
      text: 'Biswas Box Studio',
      fontFamily: 'Noto Sans Bengali',
      fontSize: 48,
      fontWeight: 'bold',
      color: '#ffffff',
      align: 'center',
      hasBackground: false,
      backgroundColor: '#0f172a',
      backgroundPadding: 14,
      backgroundRadius: 12,
      strokeWidth: 0,
      strokeColor: '#000000',
      hasShadow: true,
    };
    const nextState: LayerStudioState = {
      ...layerStudio,
      layers: [...layerStudio.layers, nextLayer],
    };
    setLayerStudio(nextState);
    setSelectedLayerId(id);
    commitLayerSnapshot(nextState);
  };

  const handleAddShapeLayer = (shape: ShapeKind = 'pill') => {
    const id = `layer-shape-${Date.now()}`;
    const nextLayer: ShapeLayer = {
      id,
      type: 'shape',
      name: `${shape.charAt(0).toUpperCase() + shape.slice(1)} Badge`,
      visible: true,
      locked: false,
      x: 0.5,
      y: 0.5,
      width: 0.32,
      height: shape === 'line' ? 0.04 : 0.14,
      rotation: 0,
      opacity: 90,
      blendMode: 'source-over',
      shape,
      fillColor: '#10b981',
      strokeColor: '#ffffff',
      strokeWidth: 0,
      cornerRadius: 16,
    };
    const nextState: LayerStudioState = {
      ...layerStudio,
      layers: [...layerStudio.layers, nextLayer],
    };
    setLayerStudio(nextState);
    setSelectedLayerId(id);
    commitLayerSnapshot(nextState);
  };

  const handleAddImageOverlay = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    overlayUrlsRef.current.add(objectUrl);
    try {
      const img = await loadOverlayImage(objectUrl);
      setOverlayImages((prev) => {
        const next = new Map(prev);
        next.set(objectUrl, img);
        return next;
      });
      const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
      const baseW = 0.28;
      const baseH = Math.max(0.05, Math.min(0.6, baseW * ratio));
      const id = `layer-img-${Date.now()}`;
      const nextLayer: ImageOverlayLayer = {
        id,
        type: 'image',
        name: file.name,
        visible: true,
        locked: false,
        x: 0.5,
        y: 0.5,
        width: baseW,
        height: baseH,
        rotation: 0,
        opacity: 100,
        blendMode: 'source-over',
        objectUrl,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      };
      const nextState: LayerStudioState = {
        ...layerStudio,
        layers: [...layerStudio.layers, nextLayer],
      };
      setLayerStudio(nextState);
      setSelectedLayerId(id);
      commitLayerSnapshot(nextState);
    } catch {
      URL.revokeObjectURL(objectUrl);
      overlayUrlsRef.current.delete(objectUrl);
    }
  };

  const handleUpdateLayer = useCallback(
    (id: string, patch: Partial<EditorLayer>, commit = false) => {
      setLayerStudio((prev) => {
        const nextLayers = prev.layers.map((l) =>
          l.id === id ? ({ ...l, ...patch } as EditorLayer) : l
        );
        const nextState = { ...prev, layers: nextLayers };
        if (commit) {
          commitLayerSnapshot(nextState);
        }
        return nextState;
      });
    },
    [commitLayerSnapshot]
  );

  const handleDuplicateLayer = (id: string) => {
    const orig = layerStudio.layers.find((l) => l.id === id);
    if (!orig) return;
    const copy: EditorLayer = {
      ...orig,
      id: `${orig.id}-copy-${Date.now()}`,
      name: `${orig.name} (Copy)`,
      x: Math.min(0.92, orig.x + 0.04),
      y: Math.min(0.92, orig.y + 0.04),
    };
    const nextState: LayerStudioState = {
      ...layerStudio,
      layers: [...layerStudio.layers, copy],
    };
    setLayerStudio(nextState);
    setSelectedLayerId(copy.id);
    commitLayerSnapshot(nextState);
  };

  const handleDeleteLayer = (id: string) => {
    const nextState: LayerStudioState = {
      ...layerStudio,
      layers: layerStudio.layers.filter((l) => l.id !== id),
    };
    setLayerStudio(nextState);
    if (selectedLayerId === id) setSelectedLayerId(null);
    commitLayerSnapshot(nextState);
  };

  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    const idx = layerStudio.layers.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= layerStudio.layers.length) return;
    const copy = [...layerStudio.layers];
    [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
    const nextState = { ...layerStudio, layers: copy };
    setLayerStudio(nextState);
    commitLayerSnapshot(nextState);
  };

  const handleUpdateMask = (
    patch: Partial<MaskAndOverlayConfig>,
    commit = false
  ) => {
    setLayerStudio((prev) => {
      const nextState = {
        ...prev,
        maskConfig: { ...prev.maskConfig, ...patch },
      };
      if (commit) commitLayerSnapshot(nextState);
      return nextState;
    });
  };

  const handleUpdateWatermark = (
    patch: Partial<WatermarkConfig>,
    commit = false
  ) => {
    setLayerStudio((prev) => {
      const nextState = {
        ...prev,
        watermark: { ...prev.watermark, ...patch },
      };
      if (commit) commitLayerSnapshot(nextState);
      return nextState;
    });
  };

  const handleUploadWatermarkLogo = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    overlayUrlsRef.current.add(objectUrl);
    try {
      const img = await loadOverlayImage(objectUrl);
      setOverlayImages((prev) => {
        const next = new Map(prev);
        next.set(objectUrl, img);
        return next;
      });
      handleUpdateWatermark(
        {
          enabled: true,
          sourceType: 'image',
          logoUrl: objectUrl,
          logoWidth: img.naturalWidth,
          logoHeight: img.naturalHeight,
        },
        true
      );
    } catch {
      URL.revokeObjectURL(objectUrl);
      overlayUrlsRef.current.delete(objectUrl);
    }
  };

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setLoadError('Please select a valid image file (JPG, PNG, WebP, BMP, or GIF).');
      return;
    }

    setLoadError(null);
    try {
      const loaded = await loadImageFromFile(file);
      if (sourceUrlRef.current) {
        URL.revokeObjectURL(sourceUrlRef.current);
      }
      sourceUrlRef.current = loaded.objectUrl;

      const nextSource: LoadedImageSource = {
        file,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'image/jpeg',
        width: loaded.width,
        height: loaded.height,
        image: loaded.image,
        objectUrl: loaded.objectUrl,
      };
      setSource(nextSource);
      resetEditsForSource(nextSource);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load the selected image.'
      );
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const dropped = Array.from(e.dataTransfer.files ?? []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (dropped.length > 1) {
      setPendingBatchFiles(dropped);
      handleModeChange('batch');
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileSelect(file);
  };

  const handleOpenInSingleFromBatch = (file: File) => {
    handleModeChange('single');
    void handleFileSelect(file);
  };

  const handleSendCurrentToSvg = () => {
    if (!source) return;
    setPendingSvgFile(source.file);
    handleModeChange('svg');
  };

  const handleWidthChange = (raw: string) => {
    const w = Math.max(1, Math.min(10000, Math.round(Number(raw) || 1)));
    setTargetWidth(w);
    setIsFixedDimensionMode(true);
    setCompressionFeedback(null);
    if (lockAspect) {
      const cropPxW = Math.max(1, crop.width * transformedW);
      const cropPxH = Math.max(1, crop.height * transformedH);
      setTargetHeight(Math.max(1, Math.round((w * cropPxH) / cropPxW)));
    }
  };

  const handleHeightChange = (raw: string) => {
    const h = Math.max(1, Math.min(10000, Math.round(Number(raw) || 1)));
    setTargetHeight(h);
    setIsFixedDimensionMode(true);
    setCompressionFeedback(null);
    if (lockAspect) {
      const cropPxW = Math.max(1, crop.width * transformedW);
      const cropPxH = Math.max(1, crop.height * transformedH);
      setTargetWidth(Math.max(1, Math.round((h * cropPxW) / cropPxH)));
    }
  };

  const applyScalePercentage = (pct: number) => {
    const clamped = Math.max(10, Math.min(300, pct));
    setScalePercent(clamped);
    setIsFixedDimensionMode(false);
    setCompressionFeedback(null);
    const cropPxW = Math.max(1, crop.width * transformedW);
    const cropPxH = Math.max(1, crop.height * transformedH);
    setTargetWidth(Math.max(1, Math.round((cropPxW * clamped) / 100)));
    setTargetHeight(Math.max(1, Math.round((cropPxH * clamped) / 100)));
  };

  const runTargetKbCompression = async (
    canvasToCompress: HTMLCanvasElement,
    kbLimit: number,
    formatOverride?: 'image/jpeg' | 'image/webp'
  ) => {
    if (!Number.isFinite(kbLimit) || kbLimit <= 0) return;

    const switchedToJpg = !formatOverride && outputFormat === 'image/png';
    const effectiveFormat: 'image/jpeg' | 'image/webp' =
      formatOverride ?? (outputFormat === 'image/png' ? 'image/jpeg' : outputFormat);

    if (switchedToJpg || (formatOverride && formatOverride !== outputFormat)) {
      setOutputFormat(effectiveFormat);
    }

    setIsCompressing(true);
    try {
      const res = await compressCanvasToTargetKb(
        canvasToCompress,
        effectiveFormat,
        kbLimit
      );
      const qualityPct = Math.round(res.quality * 100);
      setQuality(qualityPct);
      setCompressionFeedback({
        targetKb: kbLimit,
        achievedBytes: res.blob.size,
        qualityPercent: qualityPct,
        targetReached: res.targetReached,
        switchedToJpg,
      });
    } finally {
      setIsCompressing(false);
    }
  };

  const applyGovtPreset = async (
    presetW: number,
    presetH: number,
    targetKbLimit?: number
  ) => {
    if (!transformedCanvas) return;

    const aspect = presetW / presetH;
    const centeredCrop = computeCenteredAspectCrop(
      transformedCanvas.width,
      transformedCanvas.height,
      aspect
    );

    setCrop(centeredCrop);
    setCropAspect(aspect);
    setTargetWidth(presetW);
    setTargetHeight(presetH);
    setIsFixedDimensionMode(true);
    setCompressionFeedback(null);

    if (targetKbLimit) {
      const nextFormat: 'image/jpeg' | 'image/webp' =
        outputFormat === 'image/webp' ? 'image/webp' : 'image/jpeg';
      setOutputFormat(nextFormat);
      setTargetKbInput(String(targetKbLimit));

      const presetCanvas = renderOutputCanvas(transformedCanvas, {
        crop: centeredCrop,
        targetWidth: presetW,
        targetHeight: presetH,
        format: nextFormat,
        backgroundColor,
      });
      await runTargetKbCompression(presetCanvas, targetKbLimit, nextFormat);
    }
  };

  const handleCropChange = useCallback(
    (nextCrop: NormalizedCropRect) => {
      setCrop(nextCrop);
      setCompressionFeedback(null);
      if (!isFixedDimensionMode) {
        setTargetWidth(Math.max(1, Math.round(nextCrop.width * transformedW)));
        setTargetHeight(Math.max(1, Math.round(nextCrop.height * transformedH)));
      }
    },
    [isFixedDimensionMode, transformedW, transformedH]
  );

  const handleAspectPresetSelect = (aspect: number | null) => {
    setCropAspect(aspect);
    if (aspect === null) return;
    const centered = computeCenteredAspectCrop(transformedW, transformedH, aspect);
    handleCropChange(centered);
  };

  const handleRotateStep = (deltaDeg: number) => {
    if (!source) return;
    const nextDeg = ((rotationDeg + deltaDeg + 540) % 360) - 180;
    setRotationDeg(nextDeg);
    setCrop({ ...FULL_CROP_RECT });
    setCropAspect(null);
    setCompressionFeedback(null);

    if (!isFixedDimensionMode) {
      const nextCanvas = renderTransformedCanvas(source.image, {
        rotationDeg: nextDeg,
        flipH,
        flipV,
      });
      setTargetWidth(Math.max(1, Math.round((nextCanvas.width * scalePercent) / 100)));
      setTargetHeight(Math.max(1, Math.round((nextCanvas.height * scalePercent) / 100)));
    }
  };

  const handleAngleSliderChange = (deg: number) => {
    if (!source) return;
    setRotationDeg(deg);
    setCompressionFeedback(null);
    if (!isFixedDimensionMode) {
      const nextCanvas = renderTransformedCanvas(source.image, {
        rotationDeg: deg,
        flipH,
        flipV,
      });
      setTargetWidth(
        Math.max(1, Math.round((crop.width * nextCanvas.width * scalePercent) / 100))
      );
      setTargetHeight(
        Math.max(1, Math.round((crop.height * nextCanvas.height * scalePercent) / 100))
      );
    }
  };

  const handleDownload = () => {
    if (!processed || !source) return;
    const link = document.createElement('a');
    link.href = processed.objectUrl;
    link.download = buildDownloadFilename(
      source.name,
      processed.width,
      processed.height,
      processed.format
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const sizeDeltaPercent =
    source && processed
      ? Math.round(((processed.size - source.size) / Math.max(1, source.size)) * 100)
      : 0;

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-dvh w-screen overflow-y-auto bg-slate-50 dark:bg-zinc-950 p-3 sm:p-5'
          : ''
      }
    >
    <ToolPageContainer className={isFullscreen ? 'max-w-7xl py-0 sm:py-0' : ''}>
      <ToolPageHeader
        title="All-in-One Image Tools Studio"
        description="100% client-side HTML5 Canvas editor — single precision edits, batch processing, Image to SVG & Collage Maker"
        actions={
          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
              isFullscreen
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70'
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span className="hidden sm:inline">Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                <span className="hidden sm:inline">Fullscreen</span>
              </>
            )}
          </button>
        }
      />

      {/* Mode Switcher Bar */}
      <nav
        aria-label="Image Studio Modes"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/90 p-1.5 shadow-xs w-full"
      >
        {(
          [
            { id: 'single', label: 'Single Image', shortLabel: 'Single', icon: ImageIcon },
            { id: 'batch', label: 'Batch Edit', shortLabel: 'Batch', icon: Layers },
            { id: 'svg', label: 'Image to SVG', shortLabel: 'To SVG', icon: PenTool },
            { id: 'collage', label: 'Image Collage', shortLabel: 'Collage', icon: LayoutGrid },
          ] as const
        ).map((mode) => {
          const Icon = mode.icon;
          const active = studioMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => handleModeChange(mode.id)}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline truncate">{mode.label}</span>
              <span className="sm:hidden truncate">{mode.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Hidden File Input (Supports multi-select to auto-switch into Batch Edit) */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_MIME_HINT}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 1) {
            const validImages = files.filter((f) => f.type.startsWith('image/'));
            if (validImages.length > 1) {
              setPendingBatchFiles(validImages);
              handleModeChange('batch');
              e.target.value = '';
              return;
            }
          }
          const file = files[0];
          if (file) void handleFileSelect(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div className={studioMode === 'batch' ? 'block' : 'hidden'}>
        <BatchImageEditor
          initialFiles={pendingBatchFiles}
          onConsumeInitialFiles={() => setPendingBatchFiles([])}
          onEditSingleFile={handleOpenInSingleFromBatch}
        />
      </div>

      <div className={studioMode === 'svg' ? 'block' : 'hidden'}>
        <ImageToSvgPanel
          isActive={studioMode === 'svg'}
          initialFile={pendingSvgFile}
          onConsumeInitialFile={() => setPendingSvgFile(null)}
        />
      </div>

      <div className={studioMode === 'collage' ? 'block' : 'hidden'}>
        <CollageMaker isActive={studioMode === 'collage'} />
      </div>

      {studioMode === 'single' && (
        <>
          {loadError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
              {loadError}
            </div>
          )}

          {/* Upload Dropzone (Initial Empty State) */}
          {!source ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-3xl border-2 border-dashed p-10 sm:p-16 text-center transition cursor-pointer flex flex-col items-center justify-center gap-4 ${
            isDraggingOver
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/80 hover:border-emerald-500/60 hover:bg-slate-50/70 dark:hover:bg-zinc-900'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Upload className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Drop your image(s) here, or click to browse
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Supports JPG, PNG, WebP, BMP, and GIF. Select 1 image for precision editing or multiple images to automatically launch Batch Edit.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-medium shadow-xs">
            <FileImage className="w-4 h-4" />
            <span>Choose Image(s)</span>
          </span>
        </div>
      ) : (
        /* Studio Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left / Top: Interactive Preview & Comparison */}
          <div className="lg:col-span-7 space-y-4">
            {/* Comparison Stats Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-4 py-3 shadow-xs">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Original Image
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-sm sm:text-base font-semibold tabular-nums text-slate-800 dark:text-zinc-100">
                    {source.width} × {source.height} px
                  </span>
                  <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-zinc-400">
                    {formatFileSize(source.size)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/15 px-4 py-3 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Processed ({FORMAT_META[outputFormat].ext.toUpperCase()})
                  </span>
                  {processed && (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                        sizeDeltaPercent <= 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {sizeDeltaPercent <= 0
                        ? `${sizeDeltaPercent}% smaller`
                        : `+${sizeDeltaPercent}% larger`}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-sm sm:text-base font-semibold tabular-nums text-slate-900 dark:text-zinc-50">
                    {processed ? `${processed.width} × ${processed.height} px` : `${targetWidth} × ${targetHeight} px`}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {processed ? formatFileSize(processed.size) : 'Rendering...'}
                  </span>
                </div>
              </div>
            </div>

            {/* Canvas / Preview Stage */}
            <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-medium text-slate-600 dark:text-zinc-300 truncate max-w-65">
                  {activeTab === 'crop'
                    ? 'Drag corners or edges to crop'
                    : activeTab === 'layers'
                      ? 'Click/drag layers to position, resize or rotate'
                      : compareOriginal
                        ? `Previewing Original (${source.name})`
                        : `Live Output Preview (${source.name})`}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={historyIndex <= 0}
                      title="Undo (Ctrl+Z)"
                      aria-label="Undo"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={historyIndex >= historyStack.length - 1}
                      title="Redo (Ctrl+Shift+Z)"
                      aria-label="Redo"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {activeTab !== 'crop' && (
                    <button
                      type="button"
                      onClick={() => setCompareOriginal((prev) => !prev)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
                        compareOriginal
                          ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent'
                          : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {compareOriginal ? 'Showing Original' : 'Compare Original'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSendCurrentToSvg}
                    title="Trace this image into pure vector SVG"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">To SVG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Replace</span>
                  </button>
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={handleDrop}
                className={`min-h-75 sm:min-h-95 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-4 flex items-center justify-center overflow-hidden ${
                  isDraggingOver ? 'ring-2 ring-emerald-500' : ''
                }`}
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.14) 75%)',
                  backgroundSize: '18px 18px',
                  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                }}
              >
                {activeTab === 'crop' ? (
                  <InteractiveCropper
                    transformedCanvas={transformedCanvas}
                    crop={crop}
                    aspectRatio={cropAspect}
                    onChange={handleCropChange}
                  />
                ) : activeTab === 'layers' && !compareOriginal ? (
                  <InteractiveLayerCanvas
                    previewUrl={processed?.objectUrl ?? null}
                    layers={layerStudio.layers}
                    selectedLayerId={selectedLayerId}
                    onSelectLayer={setSelectedLayerId}
                    onUpdateLayer={(id, patch) => handleUpdateLayer(id, patch, false)}
                    onCommitSnapshot={() => commitLayerSnapshot()}
                  />
                ) : compareOriginal ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={source.objectUrl}
                    alt="Original image preview"
                    className="max-w-full max-h-105 w-auto h-auto object-contain rounded-lg shadow-xs"
                  />
                ) : processed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={processed.objectUrl}
                    alt="Processed image preview"
                    className="max-w-full max-h-105 w-auto h-auto object-contain rounded-lg shadow-xs"
                  />
                ) : (
                  <div className="text-xs text-slate-400">Rendering preview...</div>
                )}
              </div>

              {/* Export & Reset Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => resetEditsForSource(source)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-200 transition cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Reset All Edits</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!processed}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs sm:text-sm font-medium shadow-xs disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Processed Image</span>
                </button>
              </div>
            </section>
          </div>

          {/* Right: Modular Tool Control Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs space-y-5">
            {/* Mode Tabs */}
            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950/70 border border-slate-200/70 dark:border-zinc-800"
              role="tablist"
            >
              {(
                [
                  { id: 'resize', label: 'Resize', icon: Maximize2 },
                  { id: 'compress', label: 'Compress', icon: Gauge },
                  { id: 'crop', label: 'Trim', icon: Crop },
                  { id: 'convert', label: 'Convert', icon: SlidersHorizontal },
                  { id: 'layers', label: 'Layers', icon: Layers },
                  { id: 'watermark', label: 'Watermark', icon: Stamp },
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
              <div className="space-y-5">
                {/* BD Govt Job / Teletalk Presets */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    BD Govt. Job / Teletalk Presets
                  </div>

                  <div className="space-y-2">
                    <div className="p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                            Passport Photo (300 × 300 px)
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                            Centered 1:1 crop · BPSC / Teletalk standard
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void applyGovtPreset(
                              300,
                              300,
                              autoPassportUnder100 ? 100 : undefined
                            )
                          }
                          disabled={isCompressing}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Apply
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={autoPassportUnder100}
                          onChange={(e) => setAutoPassportUnder100(e.target.checked)}
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>Auto-compress under 100 KB</span>
                      </label>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                            Signature (300 × 80 px)
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                            Centered 300:80 crop · Govt. application forms
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void applyGovtPreset(
                              300,
                              80,
                              autoSignatureUnder60 ? 60 : undefined
                            )
                          }
                          disabled={isCompressing}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Apply
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={autoSignatureUnder60}
                          onChange={(e) => setAutoSignatureUnder60(e.target.checked)}
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>Auto-compress under 60 KB</span>
                      </label>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                          NID / Standard Passport (413 × 531 px)
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          35 × 45 mm at 300 DPI
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void applyGovtPreset(413, 531)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:border-emerald-500/40 text-xs font-medium text-slate-800 dark:text-zinc-100 transition cursor-pointer shrink-0"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>

                {/* Custom Dimensions */}
                <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Custom Dimensions (px)
                    </span>
                    <button
                      type="button"
                      onClick={() => setLockAspect((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                        lockAspect
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {lockAspect ? (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Aspect Locked</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3 h-3" />
                          <span>Aspect Unlocked</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                        Width (px)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={targetWidth}
                        onChange={(e) => handleWidthChange(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                        Height (px)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={targetHeight}
                        onChange={(e) => handleHeightChange(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Percentage Scaling */}
                <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Percentage Scaling
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {scalePercent}%
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {SCALE_PERCENT_PRESETS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyScalePercentage(pct)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          scalePercent === pct && !isFixedDimensionMode
                            ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>

                  <input
                    type="range"
                    min={10}
                    max={300}
                    step={5}
                    value={scalePercent}
                    onChange={(e) => applyScalePercentage(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: Target File Size Compressor */}
            {activeTab === 'compress' && (
              <div className="space-y-5">
                {/* Manual Quality Slider */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Manual Quality Slider
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {FORMAT_META[outputFormat].supportsQuality ? `${quality}%` : 'Lossless (PNG)'}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={1}
                    max={100}
                    step={1}
                    disabled={!FORMAT_META[outputFormat].supportsQuality}
                    value={quality}
                    onChange={(e) => {
                      setQuality(Number(e.target.value));
                      setCompressionFeedback(null);
                    }}
                    className="w-full accent-emerald-600 cursor-pointer disabled:opacity-40"
                  />

                  {!FORMAT_META[outputFormat].supportsQuality && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      PNG uses lossless compression. Switch to JPG or WebP (or use Target KB below) for quality-based compression.
                    </p>
                  )}
                </div>

                {/* Exact Target KB Mode */}
                <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Exact Target File Size (Binary Search)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                      Automatically finds the highest quality that stays at or below your KB limit.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        min={5}
                        max={20000}
                        value={targetKbInput}
                        onChange={(e) => setTargetKbInput(e.target.value)}
                        placeholder="e.g. 100"
                        className="w-full h-11 pl-3.5 pr-12 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold tabular-nums"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                        KB
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={!outputCanvas || isCompressing}
                      onClick={() => {
                        if (!outputCanvas) return;
                        void runTargetKbCompression(outputCanvas, Number(targetKbInput));
                      }}
                      className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium shadow-xs disabled:opacity-40 transition cursor-pointer shrink-0"
                    >
                      {isCompressing ? 'Compressing...' : 'Compress to Target KB'}
                    </button>
                  </div>

                  {/* Quick Target KB Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                      Quick targets:
                    </span>
                    {[20, 50, 60, 100, 200, 500].map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => {
                          setTargetKbInput(String(kb));
                          if (outputCanvas) {
                            void runTargetKbCompression(outputCanvas, kb);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-700 dark:text-zinc-300 transition cursor-pointer"
                      >
                        {kb} KB
                      </button>
                    ))}
                  </div>

                  {compressionFeedback && (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        compressionFeedback.targetReached
                          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
                          : 'bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      <div className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {compressionFeedback.targetReached
                            ? `Compressed to ${formatFileSize(compressionFeedback.achievedBytes)} at ${compressionFeedback.qualityPercent}% quality`
                            : `Lowest quality (1%) produced ${formatFileSize(compressionFeedback.achievedBytes)} — reduce dimensions to reach ${compressionFeedback.targetKb} KB`}
                        </span>
                      </div>
                      {compressionFeedback.switchedToJpg && (
                        <div className="text-[11px] opacity-85">
                          Automatically switched export format from PNG to JPG for KB targeting.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Crop & Transform */}
            {activeTab === 'crop' && (
              <div className="space-y-5">
                {/* Aspect Ratio Crop Presets */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Crop Aspect Ratio
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCropAspect(null);
                        handleCropChange({ ...FULL_CROP_RECT });
                      }}
                      className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Reset Crop
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CROP_ASPECT_PRESETS.map((preset) => {
                      const active =
                        preset.value === null
                          ? cropAspect === null
                          : cropAspect !== null && Math.abs(cropAspect - preset.value) < 0.01;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleAspectPresetSelect(preset.value)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent'
                              : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {isFixedDimensionMode && (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 text-[11px] text-slate-600 dark:text-zinc-300">
                      <span>
                        Output dimensions locked to <strong>{targetWidth} × {targetHeight} px</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsFixedDimensionMode(false);
                          setTargetWidth(Math.max(1, Math.round(crop.width * transformedW)));
                          setTargetHeight(Math.max(1, Math.round(crop.height * transformedH)));
                        }}
                        className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer shrink-0"
                      >
                        Match Crop Size
                      </button>
                    </div>
                  )}
                </div>

                {/* Flip & Rotate */}
                <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Flip &amp; Rotate
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFlipH((prev) => !prev)}
                      className={`h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                        flipH
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200'
                      }`}
                    >
                      <FlipHorizontal2 className="w-4 h-4" />
                      <span>Flip Horizontal</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFlipV((prev) => !prev)}
                      className={`h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                        flipV
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200'
                      }`}
                    >
                      <FlipVertical2 className="w-4 h-4" />
                      <span>Flip Vertical</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRotateStep(-90)}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Rotate 90° Left</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRotateStep(90)}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Rotate 90° Right</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-zinc-300 font-medium">
                        Fine Angle Rotation
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {rotationDeg}°
                        </span>
                        {rotationDeg !== 0 && (
                          <button
                            type="button"
                            onClick={() => handleAngleSliderChange(0)}
                            className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={rotationDeg}
                      onChange={(e) => handleAngleSliderChange(Number(e.target.value))}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Format Converter */}
            {activeTab === 'convert' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Output Format (WebP ⇄ PNG ⇄ JPG)
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['image/jpeg', 'image/png', 'image/webp'] as const).map((fmt) => {
                      const active = outputFormat === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setOutputFormat(fmt);
                            setCompressionFeedback(null);
                          }}
                          className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${
                            active
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {FORMAT_META[fmt].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {outputFormat === 'image/jpeg' && (
                  <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                        Transparent Background Fill Color
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        JPG does not support transparency. Transparent PNG/WebP pixels are filled with this color instead of black.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950/60 text-xs font-mono cursor-pointer">
                        <input
                          type="color"
                          value={backgroundColor}
                          onChange={(e) => setBackgroundColor(e.target.value)}
                          className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                        />
                        <span>{backgroundColor.toUpperCase()}</span>
                      </label>

                      <div className="flex items-center gap-1.5">
                        {BG_COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setBackgroundColor(hex)}
                            aria-label={`Set background color ${hex}`}
                            style={{ backgroundColor: hex }}
                            className={`w-7 h-7 rounded-lg border border-slate-300 dark:border-zinc-600 cursor-pointer ${
                              backgroundColor.toLowerCase() === hex
                                ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-zinc-900'
                                : ''
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 text-xs text-slate-600 dark:text-zinc-300 space-y-1">
                  <div className="font-semibold">Format Tips:</div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                    Use <strong>JPG</strong> for Bangladeshi Govt. job portals &amp; Teletalk forms, <strong>WebP</strong> for smallest web file sizes with transparency, and <strong>PNG</strong> for crisp lossless graphics.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 5: Layers & Masking */}
            {activeTab === 'layers' && (
              <LayersTabPanel
                layers={layerStudio.layers}
                selectedLayerId={selectedLayerId}
                maskConfig={layerStudio.maskConfig}
                onSelectLayer={setSelectedLayerId}
                onAddTextLayer={handleAddTextLayer}
                onAddShapeLayer={handleAddShapeLayer}
                onAddImageOverlay={(f) => void handleAddImageOverlay(f)}
                onUpdateLayer={handleUpdateLayer}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onMoveLayer={handleMoveLayer}
                onUpdateMask={handleUpdateMask}
              />
            )}

            {/* TAB 6: Smart Watermark Studio */}
            {activeTab === 'watermark' && (
              <WatermarkTabPanel
                watermark={layerStudio.watermark}
                onUpdateWatermark={handleUpdateWatermark}
                onUploadWatermarkLogo={(f) => void handleUploadWatermarkLogo(f)}
              />
            )}
          </div>
        </div>
      )}
        </>
      )}
    </ToolPageContainer>
    </div>
  );
}
