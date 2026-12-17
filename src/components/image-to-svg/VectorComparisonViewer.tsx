'use client';

import React, { useRef, useState } from 'react';
import {
  Columns2,
  Loader2,
  MoveHorizontal,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';

export type PreviewViewMode = 'side-by-side' | 'slider';
export type PreviewBackground = 'checker' | 'white' | 'dark';
export type PreviewZoom = 'fit' | 50 | 100 | 150 | 200;

interface VectorComparisonViewerProps {
  originalUrl: string;
  svgUrl: string | null;
  fileName: string;
  width: number;
  height: number;
  isTracing: boolean;
  isDraggingOver: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onReplaceClick: () => void;
}

const ZOOM_OPTIONS: Array<{ id: PreviewZoom; label: string }> = [
  { id: 'fit', label: 'Fit' },
  { id: 50, label: '50%' },
  { id: 100, label: '100%' },
  { id: 150, label: '150%' },
  { id: 200, label: '200%' },
];

const BG_OPTIONS: Array<{ id: PreviewBackground; label: string }> = [
  { id: 'checker', label: 'Checker' },
  { id: 'white', label: 'White' },
  { id: 'dark', label: 'Dark' },
];

function getBackdropStyle(bg: PreviewBackground): React.CSSProperties {
  if (bg === 'white') {
    return { backgroundColor: '#ffffff' };
  }
  if (bg === 'dark') {
    return { backgroundColor: '#09090b' };
  }
  return {
    backgroundImage:
      'linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.16) 75%)',
    backgroundSize: '16px 16px',
    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
  };
}

export function VectorComparisonViewer({
  originalUrl,
  svgUrl,
  fileName,
  width,
  height,
  isTracing,
  isDraggingOver,
  onDragOver,
  onDragLeave,
  onDrop,
  onReplaceClick,
}: VectorComparisonViewerProps) {
  const [viewMode, setViewMode] = useState<PreviewViewMode>('side-by-side');
  const [background, setBackground] = useState<PreviewBackground>('checker');
  const [zoom, setZoom] = useState<PreviewZoom>('fit');
  const [splitPercent, setSplitPercent] = useState(50);

  const sliderContainerRef = useRef<HTMLDivElement>(null);
  const draggingSliderRef = useRef(false);

  const backdropStyle = getBackdropStyle(background);

  const updateSplitFromClientX = (clientX: number) => {
    const el = sliderContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(2, Math.min(98, Math.round(pct))));
  };

  const imgZoomStyle: React.CSSProperties | undefined =
    zoom === 'fit'
      ? undefined
      : {
          width: `${Math.max(24, Math.round((width * zoom) / 100))}px`,
          height: 'auto',
          maxWidth: 'none',
          maxHeight: 'none',
        };

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs space-y-3.5">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* View Mode Switcher */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950/70 border border-slate-200/70 dark:border-zinc-800"
          role="tablist"
          aria-label="Preview comparison mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'side-by-side'}
            onClick={() => setViewMode('side-by-side')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              viewMode === 'side-by-side'
                ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Side-by-Side</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'slider'}
            onClick={() => setViewMode('slider')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              viewMode === 'slider'
                ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Split Slider</span>
          </button>
        </div>

        {/* Right Controls: Background, Zoom, Replace */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isTracing && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <Loader2 className="w-3 h-3 animate-spin" />
              Tracing...
            </span>
          )}

          {/* SVG Background Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-0.5">
            {BG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBackground(opt.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                  background === opt.id
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onReplaceClick}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Replace</span>
          </button>
        </div>
      </div>

      {/* Preview Stage */}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`rounded-xl transition ${
          isDraggingOver ? 'ring-2 ring-emerald-500' : ''
        }`}
      >
        {viewMode === 'side-by-side' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Raster Pane */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-zinc-400 px-1">
                <span>Original Raster</span>
                <span className="truncate max-w-40">{fileName}</span>
              </div>
              <div
                style={backdropStyle}
                className={`h-64 sm:h-80 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-3 flex items-center justify-center ${
                  zoom === 'fit' ? 'overflow-hidden' : 'overflow-auto items-start justify-start'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={originalUrl}
                  alt="Original raster preview"
                  style={imgZoomStyle}
                  className={
                    zoom === 'fit'
                      ? 'max-w-full max-h-full w-auto h-auto object-contain rounded'
                      : 'rounded shrink-0'
                  }
                />
              </div>
            </div>

            {/* Vector SVG Pane */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-emerald-700 dark:text-emerald-400 px-1">
                <span>Vector SVG</span>
                <span className="tabular-nums">
                  {width} × {height}
                </span>
              </div>
              <div
                style={backdropStyle}
                className={`h-64 sm:h-80 rounded-xl border border-emerald-500/35 p-3 flex items-center justify-center ${
                  zoom === 'fit' ? 'overflow-hidden' : 'overflow-auto items-start justify-start'
                }`}
              >
                {svgUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={svgUrl}
                    alt="Traced SVG vector preview"
                    style={imgZoomStyle}
                    className={
                      zoom === 'fit'
                        ? 'max-w-full max-h-full w-auto h-auto object-contain rounded'
                        : 'rounded shrink-0'
                    }
                  />
                ) : (
                  <span className="text-xs text-slate-400">Tracing vector...</span>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Before / After Split Slider */
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-medium px-1">
              <span className="text-slate-500 dark:text-zinc-400">
                ← Original Raster ({splitPercent}%)
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">
                Vector SVG ({100 - splitPercent}%) →
              </span>
            </div>

            <div
              ref={sliderContainerRef}
              onPointerDown={(e) => {
                draggingSliderRef.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                updateSplitFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingSliderRef.current) return;
                updateSplitFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingSliderRef.current = false;
              }}
              onPointerCancel={() => {
                draggingSliderRef.current = false;
              }}
              style={backdropStyle}
              className="relative h-72 sm:h-96 w-full rounded-xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden select-none touch-none cursor-ew-resize"
            >
              {/* Full Vector SVG Layer (Right / Base) */}
              <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
                {svgUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={svgUrl}
                    alt="Vector SVG layer"
                    style={
                      zoom === 'fit'
                        ? undefined
                        : { transform: `scale(${zoom / 100})` }
                    }
                    className="max-w-full max-h-full w-auto h-auto object-contain transition-transform duration-150"
                  />
                )}
              </div>

              {/* Clipped Original Raster Layer (Left) */}
              <div
                style={{
                  clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
                }}
                className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={originalUrl}
                  alt="Original raster layer"
                  style={
                    zoom === 'fit'
                      ? undefined
                      : { transform: `scale(${zoom / 100})` }
                  }
                  className="max-w-full max-h-full w-auto h-auto object-contain transition-transform duration-150"
                />
              </div>

              {/* Split Handle */}
              <div
                style={{ left: `${splitPercent}%` }}
                className="absolute inset-y-0 -translate-x-1/2 w-0.5 bg-emerald-500 shadow-sm pointer-events-none"
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-emerald-600 text-white border-2 border-white shadow-md flex items-center justify-center">
                  <MoveHorizontal className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-slate-400 dark:text-zinc-500">
          Tip: Zoom in to inspect smooth vector curves vs. pixels
        </span>

        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-0.5">
          {ZOOM_OPTIONS.map((opt) => (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => setZoom(opt.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                zoom === opt.id
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
