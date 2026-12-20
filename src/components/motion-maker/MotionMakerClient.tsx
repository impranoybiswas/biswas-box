'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Diamond,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Film,
  ImagePlus,
  Layers,
  Lock,
  Pencil,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
} from 'lucide-react';
import { ToolButton, ToolPageContainer, ToolPageHeader } from '@/components/ui/ToolUI';
import { MotionTimeline } from './MotionTimeline';
import { MotionExportModal } from './MotionExportModal';
import {
  ASPECT_RATIOS,
  createEmptyKeyframes,
  createStarterTemplate,
  EASING_OPTIONS,
  evaluateLayerAtTime,
  EXIT_PRESETS,
  GRADIENT_PRESETS,
  hitTestLayer,
  MOTION_FONTS,
  renderMotionFrame,
  SHAPE_IN_PRESETS,
  TEXT_IN_PRESETS,
  type AnimatableProperty,
  type AspectRatioPreset,
  type EasingType,
  type ExitPreset,
  type ImageMotionLayer,
  type Keyframe,
  type MotionFontFamily,
  type MotionLayer,
  type MotionProject,
  type MotionShapeKind,
  type ShapeInPreset,
  type ShapeMotionLayer,
  type TextInPreset,
  type TextMotionLayer,
} from '@/utils/motionEngine';

const STORAGE_KEY = 'biswas-box-motion-maker-draft-v1';

const DEFAULT_PROJECT: MotionProject = createStarterTemplate('title-intro');

export function MotionMakerClient() {
  const [project, setProject] = useState<MotionProject>(DEFAULT_PROJECT);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    DEFAULT_PROJECT.layers[0]?.id ?? null
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [activeEasing, setActiveEasing] = useState<EasingType>('ease-out');
  const [showExportModal, setShowExportModal] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'none' | 'layers' | 'inspector'>('none');
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const [imageCache, setImageCache] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageDragRef = useRef<{
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const layerImageInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const jsonImportInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const idCounterRef = useRef(0);

  const nextUid = useCallback((prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current}`;
  }, []);

  // Hydration-safe localStorage draft restore
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as MotionProject;
          if (parsed && Array.isArray(parsed.layers) && parsed.aspectRatio) {
            setProject(parsed);
            setSelectedLayerId(parsed.layers[0]?.id ?? null);
          }
        }
      } catch {
        // Ignore invalid draft
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Auto-save draft locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore quota errors
    }
  }, [project]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  // Spacebar Play/Pause shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setIsPlaying((prev) => !prev);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Playback loop via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= project.duration) {
          if (loop) return 0;
          setIsPlaying(false);
          return project.duration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, loop, project.duration]);

  // Render Canvas Stage whenever project, currentTime, or selectedLayerId changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = ASPECT_RATIOS[project.aspectRatio];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Compute preview backing resolution
    const maxPreview = 720;
    const scale = Math.min(maxPreview / ratio.w1080, maxPreview / ratio.h1080);
    const cssW = Math.round(ratio.w1080 * scale);
    const cssH = Math.round(ratio.h1080 * scale);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderMotionFrame(
      ctx,
      canvas.width,
      canvas.height,
      project,
      currentTime,
      imageCache,
      isPlaying ? null : selectedLayerId
    );
  }, [project, currentTime, selectedLayerId, isPlaying, imageCache]);

  const selectedLayer = useMemo(
    () => project.layers.find((l) => l.id === selectedLayerId) ?? null,
    [project.layers, selectedLayerId]
  );

  const evaluatedSelected = useMemo(
    () => (selectedLayer ? evaluateLayerAtTime(selectedLayer, currentTime) : null),
    [selectedLayer, currentTime]
  );

  const updateLayer = useCallback(
    (id: string, patch: Partial<MotionLayer>) => {
      setProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id === id ? ({ ...l, ...patch } as MotionLayer) : l
        ),
      }));
    },
    []
  );

  const setOrUpdateAnimatableValue = useCallback(
    (layer: MotionLayer, prop: AnimatableProperty, nextValue: number) => {
      const kfs = layer.keyframes[prop];
      if (kfs.length > 0) {
        const roundedTime = Number(currentTime.toFixed(2));
        const existingIdx = kfs.findIndex((k) => Math.abs(k.time - roundedTime) < 0.04);
        let nextKfs: Keyframe[];
        if (existingIdx >= 0) {
          nextKfs = kfs.map((k, idx) =>
            idx === existingIdx ? { ...k, value: nextValue, easing: activeEasing } : k
          );
        } else {
          nextKfs = [
            ...kfs,
            {
              id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              time: roundedTime,
              value: nextValue,
              easing: activeEasing,
            },
          ].sort((a, b) => a.time - b.time);
        }
        updateLayer(layer.id, {
          keyframes: { ...layer.keyframes, [prop]: nextKfs },
        });
      } else {
        updateLayer(layer.id, { [prop]: nextValue } as Partial<MotionLayer>);
      }
    },
    [currentTime, activeEasing, updateLayer]
  );

  const toggleKeyframeAtPlayhead = useCallback(
    (layer: MotionLayer, prop: AnimatableProperty, currentVal: number) => {
      const roundedTime = Number(currentTime.toFixed(2));
      const kfs = layer.keyframes[prop];
      const existingIdx = kfs.findIndex((k) => Math.abs(k.time - roundedTime) < 0.04);

      let nextKfs: Keyframe[];
      if (existingIdx >= 0) {
        nextKfs = kfs.filter((_, idx) => idx !== existingIdx);
      } else {
        nextKfs = [
          ...kfs,
          {
            id: nextUid('kf'),
            time: roundedTime,
            value: currentVal,
            easing: activeEasing,
          },
        ].sort((a, b) => a.time - b.time);
      }

      updateLayer(layer.id, {
        keyframes: { ...layer.keyframes, [prop]: nextKfs },
      });
    },
    [currentTime, activeEasing, nextUid, updateLayer]
  );

  const hasKeyframeAtPlayhead = (layer: MotionLayer, prop: AnimatableProperty): boolean => {
    return layer.keyframes[prop].some((k) => Math.abs(k.time - currentTime) < 0.04);
  };

  // Add Layer Handlers
  const handleAddTextLayer = () => {
    const id = `text-${Date.now()}`;
    const layer: TextMotionLayer = {
      id,
      type: 'text',
      name: `Text ${project.layers.length + 1}`,
      visible: true,
      locked: false,
      startTime: 0,
      endTime: project.duration,
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      opacity: 100,
      keyframes: createEmptyKeyframes(),
      inDuration: 0.7,
      outPreset: 'fade-out',
      outDuration: 0.5,
      text: 'New Motion Text',
      fontFamily: 'Noto Sans Bengali',
      fontSize: 72,
      fontWeight: 'bold',
      color: '#ffffff',
      strokeWidth: 0,
      strokeColor: '#000000',
      hasShadow: true,
      letterSpacing: 0,
      lineHeight: 1.25,
      align: 'center',
      inPreset: 'fade-in',
    };
    setProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(id);
  };

  const handleAddShapeLayer = (shape: MotionShapeKind = 'rect') => {
    const id = `shape-${Date.now()}`;
    const layer: ShapeMotionLayer = {
      id,
      type: 'shape',
      name: `${shape.charAt(0).toUpperCase() + shape.slice(1)} ${project.layers.length + 1}`,
      visible: true,
      locked: false,
      startTime: 0,
      endTime: project.duration,
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      opacity: 100,
      keyframes: createEmptyKeyframes(),
      inDuration: 0.7,
      outPreset: 'fade-out',
      outDuration: 0.5,
      shape,
      width: 0.3,
      height: shape === 'line' || shape === 'arrow' ? 0.04 : 0.25,
      fillColor: '#10b981',
      strokeColor: '#ffffff',
      strokeWidth: 0,
      cornerRadius: 20,
      inPreset: 'scale-pop',
    };
    setProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(id);
  };

  const loadImageCached = (file: File): Promise<{ url: string; img: HTMLImageElement }> => {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.add(url);
      const img = new Image();
      img.onload = () => {
        setImageCache((prev) => {
          const next = new Map(prev);
          next.set(url, img);
          return next;
        });
        resolve({ url, img });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        objectUrlsRef.current.delete(url);
        reject(new Error('Failed to decode image'));
      };
      img.src = url;
    });
  };

  const handleAddImageLayer = async (file: File) => {
    try {
      const { url, img } = await loadImageCached(file);
      const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
      const id = `img-${Date.now()}`;
      const layer: ImageMotionLayer = {
        id,
        type: 'image',
        name: file.name.slice(0, 20),
        visible: true,
        locked: false,
        startTime: 0,
        endTime: project.duration,
        x: 0.5,
        y: 0.5,
        scale: 1,
        rotation: 0,
        opacity: 100,
        keyframes: createEmptyKeyframes(),
        inDuration: 0.7,
        outPreset: 'fade-out',
        outDuration: 0.5,
        imageUrl: url,
        width: 0.35,
        height: Math.max(0.08, Math.min(0.65, 0.35 * aspect)),
        inPreset: 'fade',
      };
      setProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedLayerId(id);
    } catch {
      // Ignore invalid image
    }
  };

  const handleBgImageUpload = async (file: File) => {
    try {
      const { url } = await loadImageCached(file);
      setProject((prev) => ({
        ...prev,
        background: { ...prev.background, type: 'image', imageUrl: url },
      }));
    } catch {
      // Ignore
    }
  };

  // Stage pointer interaction (select & drag to reposition)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    const hit = hitTestLayer(project, currentTime, normX, normY);
    if (!hit) {
      setSelectedLayerId(null);
      return;
    }

    setSelectedLayerId(hit.id);
    if (hit.locked) return;

    const evaluated = evaluateLayerAtTime(hit, currentTime);
    canvas.setPointerCapture(e.pointerId);
    stageDragRef.current = {
      layerId: hit.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: evaluated.x,
      origY: evaluated.y,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = stageDragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;
    const nextX = Number(Math.max(0.02, Math.min(0.98, drag.origX + dx)).toFixed(3));
    const nextY = Number(Math.max(0.02, Math.min(0.98, drag.origY + dy)).toFixed(3));

    const layer = project.layers.find((l) => l.id === drag.layerId);
    if (!layer) return;

    setOrUpdateAnimatableValue(layer, 'x', nextX);
    // Also update y cleanly in the same state if needed:
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => {
        if (l.id !== drag.layerId) return l;
        const kfsY = l.keyframes.y;
        if (kfsY.length > 0) {
          const roundedTime = Number(currentTime.toFixed(2));
          const existingIdx = kfsY.findIndex((k) => Math.abs(k.time - roundedTime) < 0.04);
          const nextKfsY =
            existingIdx >= 0
              ? kfsY.map((k, idx) =>
                  idx === existingIdx ? { ...k, value: nextY, easing: activeEasing } : k
                )
              : [
                  ...kfsY,
                  {
                    id: `kf-y-${Date.now()}`,
                    time: roundedTime,
                    value: nextY,
                    easing: activeEasing,
                  },
                ].sort((a, b) => a.time - b.time);
          return { ...l, keyframes: { ...l.keyframes, y: nextKfsY } };
        }
        return { ...l, y: nextY };
      }),
    }));
  };

  const handleStagePointerUp = () => {
    stageDragRef.current = null;
  };

  // Layer list actions
  const handleMoveLayer = (id: string, dir: 'up' | 'down') => {
    const idx = project.layers.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= project.layers.length) return;
    const copy = [...project.layers];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setProject((prev) => ({ ...prev, layers: copy }));
  };

  const handleDuplicateLayer = (id: string) => {
    const orig = project.layers.find((l) => l.id === id);
    if (!orig) return;
    const copy: MotionLayer = {
      ...orig,
      id: `${orig.id}-copy-${Date.now()}`,
      name: `${orig.name} Copy`,
      x: Math.min(0.92, orig.x + 0.05),
      y: Math.min(0.92, orig.y + 0.05),
      keyframes: {
        x: [...orig.keyframes.x],
        y: [...orig.keyframes.y],
        scale: [...orig.keyframes.scale],
        rotation: [...orig.keyframes.rotation],
        opacity: [...orig.keyframes.opacity],
      },
    };
    setProject((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
    setSelectedLayerId(copy.id);
  };

  const handleDeleteLayer = (id: string) => {
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== id),
    }));
    if (selectedLayerId === id) setSelectedLayerId(null);
  };

  const handleLoadTemplate = (kind: 'title-intro' | 'bangla-quote' | 'promo-badge') => {
    const tpl = createStarterTemplate(kind);
    setProject(tpl);
    setSelectedLayerId(tpl.layers[0]?.id ?? null);
    setCurrentTime(0);
    setIsPlaying(false);
  };

  const handleExportProjectJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'motion-project'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportProjectJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as MotionProject;
      if (parsed && Array.isArray(parsed.layers) && parsed.aspectRatio) {
        setProject(parsed);
        setSelectedLayerId(parsed.layers[0]?.id ?? null);
        setCurrentTime(0);
        setIsPlaying(false);
      }
    } catch {
      // Ignore invalid JSON
    }
  };

  const ratioMeta = ASPECT_RATIOS[project.aspectRatio];

  return (
    <ToolPageContainer className="max-w-7xl space-y-4">
      <ToolPageHeader
        title="Motion Maker"
        description="100% browser-based keyframe motion graphics studio — animate Bangla & English text, shapes, and logos & export MP4/WebM."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportProjectJson}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              <span className="hidden sm:inline">Save JSON</span>
            </button>

            <button
              type="button"
              onClick={() => jsonImportInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">Load JSON</span>
            </button>

            <input
              ref={jsonImportInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportProjectJson(f);
                e.target.value = '';
              }}
            />

            <ToolButton variant="primary" onClick={() => setShowExportModal(true)}>
              <Download className="w-4 h-4" />
              <span>Export Video</span>
            </ToolButton>
          </div>
        }
      />

      {/* Top Toolbar: Templates + Aspect Ratio + Mobile Drawer Toggles */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mr-1">
            Templates:
          </span>
          {(
            [
              { id: 'title-intro', label: 'Minimal Title' },
              { id: 'bangla-quote', label: 'Bangla Quote' },
              { id: 'promo-badge', label: 'Promo Badge' },
            ] as const
          ).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleLoadTemplate(tpl.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-emerald-500" />
              <span>{tpl.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-1">
            {(Object.keys(ASPECT_RATIOS) as AspectRatioPreset[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() =>
                  setProject((prev) => ({ ...prev, aspectRatio: ar }))
                }
                title={ASPECT_RATIOS[ar].tag}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  project.aspectRatio === ar
                    ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>

          {/* Mobile Drawer Toggles */}
          <div className="flex xl:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setMobilePanel((p) => (p === 'layers' ? 'none' : 'layers'))
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                mobilePanel === 'layers'
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Layers</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setMobilePanel((p) => (p === 'inspector' ? 'none' : 'inspector'))
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                mobilePanel === 'inspector'
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Inspector</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Pane Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANE: Layers & Background */}
        <aside
          className={`xl:col-span-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs space-y-4 ${
            mobilePanel === 'layers' ? 'block' : 'hidden xl:block'
          }`}
        >
          {/* Add Layer Buttons */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleAddTextLayer}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
            >
              <Type className="w-3.5 h-3.5" />
              <span>+ Text</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddShapeLayer('rect')}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 cursor-pointer"
            >
              <Shapes className="w-3.5 h-3.5" />
              <span>+ Shape</span>
            </button>
            <button
              type="button"
              onClick={() => layerImageInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>+ Image</span>
            </button>
            <input
              ref={layerImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleAddImageLayer(f);
                e.target.value = '';
              }}
            />
          </div>

          {/* Layer Stack */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Layers ({project.layers.length})
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
              {[...project.layers].reverse().map((layer) => {
                const active = layer.id === selectedLayerId;
                return (
                  <div
                    key={layer.id}
                    onClick={() => setSelectedLayerId(layer.id)}
                    className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-xs transition cursor-pointer ${
                      active
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 text-slate-700 dark:text-zinc-200'
                    }`}
                  >
                    {renamingId === layer.id ? (
                      <input
                        type="text"
                        autoFocus
                        value={layer.name}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => updateLayer(layer.id, { name: e.target.value })}
                        onBlur={() => setRenamingId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') {
                            setRenamingId(null);
                          }
                        }}
                        className="w-full rounded border border-emerald-500 bg-white dark:bg-zinc-900 px-1.5 py-0.5 text-xs"
                      />
                    ) : (
                      <span className="truncate font-medium">{layer.name}</span>
                    )}

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setRenamingId(layer.id)}
                        title="Rename"
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 opacity-60" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
                        title={layer.visible ? 'Hide' : 'Show'}
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {layer.visible ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3 opacity-40" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
                        title={layer.locked ? 'Unlock' : 'Lock'}
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {layer.locked ? (
                          <Lock className="w-3 h-3 text-amber-500" />
                        ) : (
                          <Unlock className="w-3 h-3 opacity-50" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveLayer(layer.id, 'up')}
                        title="Move Up"
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveLayer(layer.id, 'down')}
                        title="Move Down"
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateLayer(layer.id)}
                        title="Duplicate"
                        className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLayer(layer.id)}
                        title="Delete"
                        className="p-1 rounded text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Background Controls */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-zinc-800/80 space-y-2.5 text-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Canvas Background
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60">
              {(['solid', 'gradient', 'image'] as const).map((bgType) => (
                <button
                  key={bgType}
                  type="button"
                  onClick={() => {
                    if (bgType === 'image' && !project.background.imageUrl) {
                      bgImageInputRef.current?.click();
                    } else {
                      setProject((prev) => ({
                        ...prev,
                        background: { ...prev.background, type: bgType },
                      }));
                    }
                  }}
                  className={`rounded-lg py-1.5 capitalize font-medium cursor-pointer ${
                    project.background.type === bgType
                      ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {bgType}
                </button>
              ))}
            </div>

            <input
              ref={bgImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleBgImageUpload(f);
                e.target.value = '';
              }}
            />

            {project.background.type === 'solid' && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-1.5">
                <span className="text-slate-600 dark:text-zinc-300">Fill Color</span>
                <input
                  type="color"
                  value={project.background.color}
                  onChange={(e) =>
                    setProject((prev) => ({
                      ...prev,
                      background: { ...prev.background, color: e.target.value },
                    }))
                  }
                  className="h-6 w-9 rounded cursor-pointer"
                />
              </div>
            )}

            {project.background.type === 'gradient' && (
              <div className="grid grid-cols-5 gap-1.5">
                {GRADIENT_PRESETS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    title={g.label}
                    onClick={() =>
                      setProject((prev) => ({
                        ...prev,
                        background: { ...prev.background, gradientId: g.id },
                      }))
                    }
                    style={{
                      background: `linear-gradient(135deg, ${g.stops[0]}, ${g.stops[1]})`,
                    }}
                    className={`h-8 rounded-lg border cursor-pointer ${
                      project.background.gradientId === g.id
                        ? 'ring-2 ring-emerald-500 border-white'
                        : 'border-slate-300 dark:border-zinc-700'
                    }`}
                  />
                ))}
              </div>
            )}

            {project.background.type === 'image' && (
              <button
                type="button"
                onClick={() => bgImageInputRef.current?.click()}
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 py-2 font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-400 cursor-pointer"
              >
                {project.background.imageUrl ? 'Change Background Image' : 'Upload Background Image'}
              </button>
            )}
          </div>
        </aside>

        {/* CENTER STAGE: High-DPI HTML5 Canvas */}
        <section className="xl:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs flex flex-col items-center justify-center space-y-3">
          <div className="w-full flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                {ratioMeta.label} · {ratioMeta.w1080}×{ratioMeta.h1080}
              </span>
            </span>
            <span>Click &amp; drag layers on canvas</span>
          </div>

          <div className="w-full min-h-80 sm:min-h-105 rounded-xl bg-slate-100/80 dark:bg-zinc-950/80 border border-slate-200/70 dark:border-zinc-800 p-4 flex items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              style={{
                touchAction: 'none',
                aspectRatio: `${ratioMeta.w1080} / ${ratioMeta.h1080}`,
              }}
              className="max-w-full max-h-100 w-auto h-auto rounded-lg shadow-lg cursor-crosshair"
            />
          </div>
        </section>

        {/* RIGHT PANE: Properties & Keyframe Inspector */}
        <aside
          className={`xl:col-span-4 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs space-y-4 ${
            mobilePanel === 'inspector' ? 'block' : 'hidden xl:block'
          }`}
        >
          {!selectedLayer || !evaluatedSelected ? (
            <div className="py-12 text-center text-xs text-slate-400 dark:text-zinc-500">
              Select a layer on the canvas or layer list to edit keyframes, easing, presets, and styling.
            </div>
          ) : (
            <div className="space-y-4 text-xs max-h-[540px] overflow-y-auto pr-1">
              {/* Easing Curve for New Keyframes */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-zinc-800">
                <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-zinc-400">
                  Transform &amp; Keyframes
                </span>
                <select
                  aria-label="Keyframe easing curve"
                  value={activeEasing}
                  onChange={(e) => setActiveEasing(e.target.value as EasingType)}
                  className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-zinc-200 cursor-pointer"
                >
                  {EASING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Easing: {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Animatable Properties with Keyframe Diamond Toggles */}
              <div className="space-y-2.5">
                {(
                  [
                    {
                      prop: 'x' as AnimatableProperty,
                      label: 'Position X',
                      value: evaluatedSelected.x,
                      display: `${Math.round(evaluatedSelected.x * 100)}%`,
                      min: 0,
                      max: 1,
                      step: 0.01,
                    },
                    {
                      prop: 'y' as AnimatableProperty,
                      label: 'Position Y',
                      value: evaluatedSelected.y,
                      display: `${Math.round(evaluatedSelected.y * 100)}%`,
                      min: 0,
                      max: 1,
                      step: 0.01,
                    },
                    {
                      prop: 'scale' as AnimatableProperty,
                      label: 'Scale',
                      value: evaluatedSelected.scale,
                      display: `${evaluatedSelected.scale.toFixed(2)}×`,
                      min: 0.1,
                      max: 3,
                      step: 0.05,
                    },
                    {
                      prop: 'rotation' as AnimatableProperty,
                      label: 'Rotation',
                      value: evaluatedSelected.rotation,
                      display: `${Math.round(evaluatedSelected.rotation)}°`,
                      min: -180,
                      max: 180,
                      step: 1,
                    },
                    {
                      prop: 'opacity' as AnimatableProperty,
                      label: 'Opacity',
                      value: evaluatedSelected.opacity,
                      display: `${Math.round(evaluatedSelected.opacity)}%`,
                      min: 0,
                      max: 100,
                      step: 1,
                    },
                  ] as const
                ).map((item) => {
                  const hasKf = hasKeyframeAtPlayhead(selectedLayer, item.prop);
                  const totalKfs = selectedLayer.keyframes[item.prop].length;
                  return (
                    <div key={item.prop} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-zinc-300 font-medium">
                          {item.label}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                            {item.display}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              toggleKeyframeAtPlayhead(
                                selectedLayer,
                                item.prop,
                                item.value
                              )
                            }
                            title={
                              hasKf
                                ? 'Remove keyframe at playhead'
                                : 'Add keyframe at playhead'
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-mono border transition cursor-pointer ${
                              hasKf
                                ? 'border-amber-400 bg-amber-400/20 text-amber-600 dark:text-amber-300'
                                : totalKfs > 0
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'border-slate-200 dark:border-zinc-800 text-slate-400 hover:text-amber-500'
                            }`}
                          >
                            <Diamond className="w-2.5 h-2.5 fill-current" />
                            {totalKfs > 0 && <span>{totalKfs}</span>}
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={item.value}
                        onChange={(e) =>
                          setOrUpdateAnimatableValue(
                            selectedLayer,
                            item.prop,
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-emerald-600 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>

              {/* One-Click In & Out Animation Presets */}
              <div className="pt-3 border-t border-slate-200/70 dark:border-zinc-800 space-y-2.5">
                <div className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-zinc-400">
                  One-Click Animation Presets
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      In Animation
                    </span>
                    {selectedLayer.type === 'text' ? (
                      <select
                        value={selectedLayer.inPreset}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, {
                            inPreset: e.target.value as TextInPreset,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1.5 text-xs cursor-pointer"
                      >
                        {TEXT_IN_PRESETS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={selectedLayer.inPreset}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, {
                            inPreset: e.target.value as ShapeInPreset,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1.5 text-xs cursor-pointer"
                      >
                        {SHAPE_IN_PRESETS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      In Duration ({selectedLayer.inDuration.toFixed(1)}s)
                    </span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.0}
                      step={0.1}
                      value={selectedLayer.inDuration}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, {
                          inDuration: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-600 cursor-pointer mt-2"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Exit Animation
                    </span>
                    <select
                      value={selectedLayer.outPreset}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, {
                          outPreset: e.target.value as ExitPreset,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1.5 text-xs cursor-pointer"
                    >
                      {EXIT_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Out Duration ({selectedLayer.outDuration.toFixed(1)}s)
                    </span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.0}
                      step={0.1}
                      value={selectedLayer.outDuration}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, {
                          outDuration: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-600 cursor-pointer mt-2"
                    />
                  </label>
                </div>
              </div>

              {/* Type-Specific Styling Controls */}
              {selectedLayer.type === 'text' && (
                <div className="pt-3 border-t border-slate-200/70 dark:border-zinc-800 space-y-2.5">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-zinc-400">
                    Typography
                  </div>

                  <textarea
                    rows={2}
                    value={selectedLayer.text}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, { text: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-2 text-xs focus:border-emerald-500 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedLayer.fontFamily}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, {
                          fontFamily: e.target.value as MotionFontFamily,
                        })
                      }
                      className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1.5 text-xs cursor-pointer"
                    >
                      {MOTION_FONTS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            fontWeight:
                              selectedLayer.fontWeight === 'bold' ? 'normal' : 'bold',
                          })
                        }
                        className={`flex-1 rounded-lg border py-1.5 font-bold cursor-pointer ${
                          selectedLayer.fontWeight === 'bold'
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        B
                      </button>
                      <input
                        type="color"
                        value={selectedLayer.color}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { color: e.target.value })
                        }
                        className="h-7 w-9 rounded cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Size ({selectedLayer.fontSize}px)
                      </span>
                      <input
                        type="range"
                        min={18}
                        max={220}
                        value={selectedLayer.fontSize}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, {
                            fontSize: Number(e.target.value),
                          })
                        }
                        className="w-full accent-emerald-600 cursor-pointer"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Letter Spacing ({selectedLayer.letterSpacing}px)
                      </span>
                      <input
                        type="range"
                        min={-4}
                        max={24}
                        value={selectedLayer.letterSpacing}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, {
                            letterSpacing: Number(e.target.value),
                          })
                        }
                        className="w-full accent-emerald-600 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedLayer.hasShadow}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { hasShadow: e.target.checked })
                        }
                        className="rounded text-emerald-600"
                      />
                      <span>Drop Shadow</span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-500">Stroke:</span>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        value={selectedLayer.strokeWidth}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, {
                            strokeWidth: Number(e.target.value),
                          })
                        }
                        className="w-16 accent-emerald-600 cursor-pointer"
                      />
                      <input
                        type="color"
                        value={selectedLayer.strokeColor}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { strokeColor: e.target.value })
                        }
                        className="h-5 w-6 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedLayer.type === 'shape' && (
                <div className="pt-3 border-t border-slate-200/70 dark:border-zinc-800 space-y-2.5">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-zinc-400">
                    Shape Style
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      ['rect', 'circle', 'triangle', 'star', 'line', 'arrow'] as MotionShapeKind[]
                    ).map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => updateLayer(selectedLayer.id, { shape: sk })}
                        className={`rounded-lg border py-1 capitalize text-[11px] font-medium cursor-pointer ${
                          selectedLayer.shape === sk
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        {sk}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-zinc-800 px-2.5 py-1.5">
                      <span>Fill</span>
                      <input
                        type="color"
                        value={selectedLayer.fillColor}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { fillColor: e.target.value })
                        }
                        className="h-5 w-7 rounded cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-zinc-800 px-2.5 py-1.5">
                      <span>Stroke</span>
                      <input
                        type="color"
                        value={selectedLayer.strokeColor}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { strokeColor: e.target.value })
                        }
                        className="h-5 w-7 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM TIMELINE */}
      <MotionTimeline
        layers={project.layers}
        selectedLayerId={selectedLayerId}
        currentTime={currentTime}
        duration={project.duration}
        fps={project.fps}
        isPlaying={isPlaying}
        loop={loop}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onJumpToStart={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onToggleLoop={() => setLoop((l) => !l)}
        onSeek={(t) => {
          setIsPlaying(false);
          setCurrentTime(t);
        }}
        onChangeDuration={(dur) => {
          setProject((prev) => ({
            ...prev,
            duration: dur,
            layers: prev.layers.map((l) => ({
              ...l,
              endTime: Math.min(dur, Math.max(l.startTime + 0.3, l.endTime)),
            })),
          }));
          if (currentTime > dur) setCurrentTime(dur);
        }}
        onChangeFps={(fps) => setProject((prev) => ({ ...prev, fps }))}
        onSelectLayer={(id) => setSelectedLayerId(id)}
        onUpdateLayerTiming={(id, startTime, endTime) =>
          updateLayer(id, { startTime, endTime })
        }
      />

      {/* Export Modal */}
      <MotionExportModal
        open={showExportModal}
        project={project}
        imageCache={imageCache}
        onClose={() => setShowExportModal(false)}
      />
    </ToolPageContainer>
  );
}
