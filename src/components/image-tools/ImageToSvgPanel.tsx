'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileImage,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { loadImageFromFile } from '@/utils/imageProcessor';
import {
  buildSvgFilename,
  DEFAULT_VECTOR_CONFIG,
  formatSvgBytes,
  getVectorPresetConfig,
  traceImageToSvg,
  VECTOR_PRESETS,
  type VectorPresetId,
  type VectorTraceResult,
  type VectorTracingConfig,
} from '@/utils/imageToSvg';
import { VectorComparisonViewer } from '@/components/image-to-svg/VectorComparisonViewer';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';

interface LoadedRasterSource {
  name: string;
  size: number;
  width: number;
  height: number;
  image: HTMLImageElement;
  objectUrl: string;
}

interface ImageToSvgPanelProps {
  isActive: boolean;
  initialFile?: File | null;
  onConsumeInitialFile?: () => void;
}

const ACCEPTED_MIME_HINT = 'image/jpeg,image/png,image/webp,image/bmp,image/gif';

export function ImageToSvgPanel({
  isActive,
  initialFile,
  onConsumeInitialFile,
}: ImageToSvgPanelProps) {
  const [source, setSource] = useState<LoadedRasterSource | null>(null);
  const [config, setConfig] = useState<VectorTracingConfig>(DEFAULT_VECTOR_CONFIG);
  const [traceResult, setTraceResult] = useState<VectorTraceResult | null>(null);
  const [svgBlobUrl, setSvgBlobUrl] = useState<string | null>(null);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isTracing, setIsTracing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [showRawSvg, setShowRawSvg] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const svgUrlRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (svgUrlRef.current) URL.revokeObjectURL(svgUrlRef.current);
    };
  }, []);

  const executeTrace = useCallback(
    (loaded: LoadedRasterSource, traceConfig: VectorTracingConfig) => {
      try {
        const result = traceImageToSvg(loaded.image, loaded.size, traceConfig);
        const nextSvgUrl = URL.createObjectURL(
          new Blob([result.svgString], {
            type: 'image/svg+xml;charset=utf-8',
          })
        );
        if (svgUrlRef.current) {
          URL.revokeObjectURL(svgUrlRef.current);
        }
        svgUrlRef.current = nextSvgUrl;
        setTraceResult(result);
        setSvgBlobUrl(nextSvgUrl);
        setLoadError(null);
      } catch (err: unknown) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Failed to vectorize the selected image.'
        );
      } finally {
        setIsTracing(false);
      }
    },
    []
  );

  // Debounced auto-trace whenever source or tracing config changes
  useEffect(() => {
    if (!source) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    let cancelled = false;
    debounceTimerRef.current = setTimeout(() => {
      if (cancelled) return;
      setIsTracing(true);
      requestAnimationFrame(() => {
        if (!cancelled) {
          executeTrace(source, config);
        }
      });
    }, 220);

    return () => {
      cancelled = true;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [source, config, executeTrace]);

  const handleFileSelect = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setLoadError(
        'Please select a valid raster image file (JPG, PNG, WebP, BMP, or GIF).'
      );
      return;
    }

    setLoadError(null);
    try {
      const loaded = await loadImageFromFile(file);
      if (sourceUrlRef.current) {
        URL.revokeObjectURL(sourceUrlRef.current);
      }
      sourceUrlRef.current = loaded.objectUrl;

      setSource({
        name: file.name || 'image.png',
        size: file.size,
        width: loaded.width,
        height: loaded.height,
        image: loaded.image,
        objectUrl: loaded.objectUrl,
      });
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to decode selected image.'
      );
    }
  }, []);

  // Load initial file handed off from Single Image mode
  useEffect(() => {
    if (!initialFile) return;
    let active = true;
    const fileCopy = initialFile;
    Promise.resolve().then(() => {
      if (!active) return;
      void handleFileSelect(fileCopy);
      onConsumeInitialFile?.();
    });
    return () => {
      active = false;
    };
  }, [initialFile, handleFileSelect, onConsumeInitialFile]);

  // Support Ctrl+V clipboard image paste only when this tab is active
  useEffect(() => {
    if (!isActive) return;

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && items[i].type.startsWith('image/')) {
          const pasted = items[i].getAsFile();
          if (pasted) {
            e.preventDefault();
            const named = new File(
              [pasted],
              pasted.name && pasted.name !== 'image.png'
                ? pasted.name
                : 'pasted-vector-source.png',
              { type: pasted.type || 'image/png' }
            );
            void handleFileSelect(named);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isActive, handleFileSelect]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileSelect(file);
  };

  const updateCustomConfig = (patch: Partial<VectorTracingConfig>) => {
    setConfig((prev) => ({
      ...prev,
      ...patch,
      presetId: 'custom',
    }));
  };

  const applyPreset = (presetId: VectorPresetId) => {
    setConfig((prev) => getVectorPresetConfig(presetId, prev.maxDimension));
  };

  const handleDownloadSvg = () => {
    if (!svgBlobUrl || !source) return;
    const link = document.createElement('a');
    link.href = svgBlobUrl;
    link.download = buildSvgFilename(source.name);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopySvgCode = async () => {
    if (!traceResult?.svgString) return;
    try {
      await navigator.clipboard.writeText(traceResult.svgString);
      setCopiedSvg(true);
      setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-5">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_MIME_HINT}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileSelect(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      {loadError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {loadError}
        </div>
      )}

      {!source ? (
        /* Initial Upload Dropzone */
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
              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/85 hover:border-emerald-500/60 hover:bg-slate-50/70 dark:hover:bg-zinc-900'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Upload className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-lg">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Drop a raster image here, browse, or press Ctrl+V to paste
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Converts JPG, PNG, WebP, BMP, and GIF into crisp, scalable vector paths (<code>&lt;svg&gt;</code> with editable <code>&lt;path&gt;</code> nodes) right in your browser.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold shadow-xs">
            <FileImage className="w-4 h-4" />
            <span>Choose Image to Vectorize</span>
          </span>
        </div>
      ) : (
        /* Vectorizer Studio Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Stats, Comparison Stage & Export */}
          <div className="lg:col-span-7 space-y-4">
            {/* Vector Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Vector Paths
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                  {traceResult ? traceResult.pathCount.toLocaleString() : '—'}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/15 px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  SVG Output
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {traceResult ? formatSvgBytes(traceResult.svgByteSize) : '—'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Colors
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                  {traceResult ? traceResult.colorCount : '—'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Trace Speed
                </div>
                <div className="mt-0.5 text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                  {traceResult ? `${traceResult.durationMs} ms` : '—'}
                </div>
              </div>
            </div>

            {/* Interactive Split Preview */}
            <VectorComparisonViewer
              originalUrl={source.objectUrl}
              svgUrl={svgBlobUrl}
              fileName={source.name}
              width={traceResult?.width ?? source.width}
              height={traceResult?.height ?? source.height}
              isTracing={isTracing}
              isDraggingOver={isDraggingOver}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={handleDrop}
              onReplaceClick={() => fileInputRef.current?.click()}
            />

            {/* Export & Raw SVG Code Card */}
            <ToolCard className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                  Original: <strong>{formatSvgBytes(source.size)}</strong> (
                  {source.width}×{source.height})
                  {traceResult?.downscaled && (
                    <span className="ml-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                      · Traced at {traceResult.width}×{traceResult.height} for speed
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <ToolButton
                    variant={showRawSvg ? 'active' : 'secondary'}
                    onClick={() => setShowRawSvg((prev) => !prev)}
                  >
                    <Code2 className="w-4 h-4" />
                    <span>{showRawSvg ? 'Hide Code' : 'View SVG Code'}</span>
                  </ToolButton>

                  <ToolButton
                    variant="secondary"
                    onClick={() => void handleCopySvgCode()}
                    disabled={!traceResult}
                  >
                    {copiedSvg ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Copied SVG
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy SVG Code</span>
                      </>
                    )}
                  </ToolButton>

                  <ToolButton
                    variant="primary"
                    onClick={handleDownloadSvg}
                    disabled={!svgBlobUrl}
                    className="flex-1 sm:flex-none"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download .SVG</span>
                  </ToolButton>
                </div>
              </div>

              {showRawSvg && traceResult && (
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                    <span>
                      Pure <code>&lt;svg&gt;</code> vector markup ·{' '}
                      <strong>{traceResult.pathCount}</strong> <code>&lt;path&gt;</code> nodes
                    </span>
                    <span className="tabular-nums">
                      {formatSvgBytes(traceResult.svgByteSize)}
                    </span>
                  </div>
                  <pre className="max-h-64 overflow-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-3.5 text-[11px] font-mono text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap break-all">
                    <code>{traceResult.svgString}</code>
                  </pre>
                </div>
              )}
            </ToolCard>
          </div>

          {/* Right: Tracing Presets & Fine-Tuning Panel */}
          <ToolCard className="lg:col-span-5 space-y-5">
            {/* One-Click Presets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Tracing Presets</span>
                </div>
                <button
                  type="button"
                  onClick={() => applyPreset('logo')}
                  className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Reset Default
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                {VECTOR_PRESETS.map((preset) => {
                  const active = config.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`text-left rounded-xl border px-3 py-2 transition-all duration-150 cursor-pointer ${
                        active
                          ? 'border-emerald-500/50 bg-emerald-500/10 ring-1 ring-emerald-500/25'
                          : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 hover:border-emerald-500/40'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          active
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-800 dark:text-zinc-100'
                        }`}
                      >
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {preset.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pre-Processing & Background Controls */}
            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Pre-processing &amp; Background
              </div>

              <div className="space-y-2.5">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
                  <span>Exclude White Background (Transparent SVG)</span>
                  <input
                    type="checkbox"
                    checked={config.excludeWhiteBg}
                    onChange={(e) =>
                      updateCustomConfig({ excludeWhiteBg: e.target.checked })
                    }
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
                  <span>B&amp;W / Signature Threshold Mode</span>
                  <input
                    type="checkbox"
                    checked={config.grayscaleThreshold}
                    onChange={(e) =>
                      updateCustomConfig({
                        grayscaleThreshold: e.target.checked,
                        numberOfColors: e.target.checked ? 2 : config.numberOfColors,
                      })
                    }
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                </label>

                {config.grayscaleThreshold && (
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/40 p-2.5 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-600 dark:text-zinc-300 font-medium">
                        B&amp;W Cutoff Threshold
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {config.thresholdLevel}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={225}
                      step={1}
                      value={config.thresholdLevel}
                      onChange={(e) =>
                        updateCustomConfig({ thresholdLevel: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                )}

                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
                  <span>Invert Colors</span>
                  <input
                    type="checkbox"
                    checked={config.invertColors}
                    onChange={(e) =>
                      updateCustomConfig({ invertColors: e.target.checked })
                    }
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Expandable Advanced Sliders */}
            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 space-y-3.5">
              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Advanced Fine-Tuning</span>
                </span>
                {showAdvanced ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="space-y-3.5">
                  {/* Colors */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-zinc-200">
                        Number of Colors
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {config.numberOfColors}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={64}
                      step={1}
                      value={config.numberOfColors}
                      onChange={(e) =>
                        updateCustomConfig({ numberOfColors: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>

                  {/* Line Precision (ltres) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-zinc-200">
                        Line Precision (ltres)
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {config.ltres.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={5}
                      step={0.1}
                      value={config.ltres}
                      onChange={(e) =>
                        updateCustomConfig({ ltres: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>

                  {/* Curve Precision (qtres) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-zinc-200">
                        Curve Precision (qtres)
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {config.qtres.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={5}
                      step={0.1}
                      value={config.qtres}
                      onChange={(e) =>
                        updateCustomConfig({ qtres: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>

                  {/* Speckle / Noise Filter (pathomit) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-zinc-200">
                        Speckle / Noise Filter (pathomit)
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {config.pathomit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={64}
                      step={1}
                      value={config.pathomit}
                      onChange={(e) =>
                        updateCustomConfig({ pathomit: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>

                  {/* Blur / Pre-smoothing (blurradius) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-zinc-200">
                        Pre-Smoothing Blur (blurradius)
                      </span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {config.blurradius}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={1}
                      value={config.blurradius}
                      onChange={(e) =>
                        updateCustomConfig({ blurradius: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>

                  {/* Hairline Gap-Fill Stroke */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-slate-700 dark:text-zinc-200">
                      Hairline Gap-Fill Stroke Width
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0, 0.5, 1, 1.5].map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          onClick={() => updateCustomConfig({ strokewidth: sw })}
                          className={`py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                            Math.abs(config.strokewidth - sw) < 0.01
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300'
                          }`}
                        >
                          {sw === 0 ? 'None' : `${sw}px`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Manual Re-Trace CTA */}
            <div className="pt-2">
              <ToolButton
                variant="secondary"
                disabled={isTracing || !source}
                onClick={() => {
                  if (!source) return;
                  setIsTracing(true);
                  requestAnimationFrame(() => executeTrace(source, config));
                }}
                className="w-full"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isTracing ? 'animate-spin' : ''}`}
                />
                <span>{isTracing ? 'Tracing Vector...' : 'Re-trace Vector'}</span>
              </ToolButton>
            </div>
          </ToolCard>
        </div>
      )}
    </div>
  );
}
