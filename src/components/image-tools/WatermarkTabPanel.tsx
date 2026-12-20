'use client';

import React, { useRef } from 'react';
import { Grid, ImagePlus, Stamp, Type } from 'lucide-react';
import {
  LAYER_FONTS,
  type LayerFontFamily,
  type WatermarkConfig,
  type WatermarkPosition,
} from '@/utils/imageLayerEngine';

interface WatermarkTabPanelProps {
  watermark: WatermarkConfig;
  onUpdateWatermark: (patch: Partial<WatermarkConfig>, commit?: boolean) => void;
  onUploadWatermarkLogo: (file: File) => void;
}

const POSITION_GRID: Array<{ pos: WatermarkPosition; label: string }> = [
  { pos: 'top-left', label: 'TL' },
  { pos: 'top-center', label: 'TC' },
  { pos: 'top-right', label: 'TR' },
  { pos: 'middle-left', label: 'ML' },
  { pos: 'center', label: 'C' },
  { pos: 'middle-right', label: 'MR' },
  { pos: 'bottom-left', label: 'BL' },
  { pos: 'bottom-center', label: 'BC' },
  { pos: 'bottom-right', label: 'BR' },
];

export function WatermarkTabPanel({
  watermark,
  onUpdateWatermark,
  onUploadWatermarkLogo,
}: WatermarkTabPanelProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4 text-xs">
      {/* Master Enable Toggle */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Stamp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <div>
            <div className="font-semibold text-slate-800 dark:text-zinc-100">
              Enable Watermark
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400">
              Non-destructive branding overlay
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={watermark.enabled}
          onClick={() => onUpdateWatermark({ enabled: !watermark.enabled }, true)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer ${
            watermark.enabled
              ? 'bg-emerald-600'
              : 'bg-slate-300 dark:bg-zinc-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
              watermark.enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Source & Mode Switchers */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Source
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60">
            <button
              type="button"
              onClick={() =>
                onUpdateWatermark({ sourceType: 'text', enabled: true }, true)
              }
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium cursor-pointer ${
                watermark.sourceType === 'text'
                  ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateWatermark({ sourceType: 'image', enabled: true }, true)
              }
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium cursor-pointer ${
                watermark.sourceType === 'image'
                  ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Logo</span>
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Pattern Mode
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60">
            <button
              type="button"
              onClick={() =>
                onUpdateWatermark({ mode: 'single', enabled: true }, true)
              }
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium cursor-pointer ${
                watermark.mode === 'single'
                  ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              <Stamp className="w-3.5 h-3.5" />
              <span>Single</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateWatermark({ mode: 'tiled', enabled: true }, true)
              }
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium cursor-pointer ${
                watermark.mode === 'tiled'
                  ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Tiled</span>
            </button>
          </div>
        </div>
      </div>

      {/* Text vs Logo Source Controls */}
      {watermark.sourceType === 'text' ? (
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3 space-y-2.5">
          <input
            type="text"
            value={watermark.text}
            onChange={(e) =>
              onUpdateWatermark({ text: e.target.value, enabled: true })
            }
            onBlur={() => onUpdateWatermark({}, true)}
            placeholder="© Your Brand or বাংলা টেক্সট"
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Watermark font"
              value={watermark.fontFamily}
              onChange={(e) =>
                onUpdateWatermark(
                  { fontFamily: e.target.value as LayerFontFamily },
                  true
                )
              }
              className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs text-slate-800 dark:text-zinc-100 cursor-pointer"
            >
              {LAYER_FONTS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateWatermark({ bold: !watermark.bold }, true)}
                className={`flex-1 rounded-lg border py-1.5 font-bold cursor-pointer ${
                  watermark.bold
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
                }`}
              >
                Bold
              </button>
              <input
                type="color"
                aria-label="Watermark text color"
                value={watermark.color}
                onChange={(e) => onUpdateWatermark({ color: e.target.value }, true)}
                className="h-7 w-9 rounded cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={watermark.hasShadow}
                onChange={(e) =>
                  onUpdateWatermark({ hasShadow: e.target.checked }, true)
                }
                className="rounded text-emerald-600"
              />
              <span>Shadow</span>
            </label>

            <label className="inline-flex items-center gap-2">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                Stroke: {watermark.strokeWidth}px
              </span>
              <input
                type="range"
                min={0}
                max={8}
                value={watermark.strokeWidth}
                onChange={(e) =>
                  onUpdateWatermark({ strokeWidth: Number(e.target.value) })
                }
                onMouseUp={() => onUpdateWatermark({}, true)}
                className="w-20 accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-600 dark:text-zinc-300">
            {watermark.logoUrl
              ? 'Custom logo watermark loaded'
              : 'Upload a transparent PNG or WebP logo'}
          </div>
          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{watermark.logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
          </button>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadWatermarkLogo(f);
              e.target.value = '';
            }}
          />
        </div>
      )}

      {/* Position Grid (Single) or Spacing (Tiled) */}
      {watermark.mode === 'single' ? (
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3 space-y-3">
          <div className="flex items-start gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                9-Point Snap
              </span>
              <div className="grid grid-cols-3 gap-1 w-24">
                {POSITION_GRID.map((cell) => {
                  const active = watermark.position === cell.pos;
                  return (
                    <button
                      key={cell.pos}
                      type="button"
                      onClick={() =>
                        onUpdateWatermark(
                          { position: cell.pos, enabled: true },
                          true
                        )
                      }
                      className={`h-7 rounded-md border text-[10px] font-semibold transition cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 hover:border-emerald-400'
                      }`}
                    >
                      {cell.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 space-y-2">
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                  <span>Margin X</span>
                  <span className="font-mono">{watermark.marginX}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={120}
                  value={watermark.marginX}
                  onChange={(e) =>
                    onUpdateWatermark({ marginX: Number(e.target.value) })
                  }
                  onMouseUp={() => onUpdateWatermark({}, true)}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                  <span>Margin Y</span>
                  <span className="font-mono">{watermark.marginY}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={120}
                  value={watermark.marginY}
                  onChange={(e) =>
                    onUpdateWatermark({ marginY: Number(e.target.value) })
                  }
                  onMouseUp={() => onUpdateWatermark({}, true)}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3 space-y-2">
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
              <span>Tile Spacing</span>
              <span className="font-mono">{watermark.spacing}px</span>
            </div>
            <input
              type="range"
              min={70}
              max={320}
              value={watermark.spacing}
              onChange={(e) =>
                onUpdateWatermark({ spacing: Number(e.target.value) })
              }
              onMouseUp={() => onUpdateWatermark({}, true)}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </label>
        </div>
      )}

      {/* Opacity, Size & Angle */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
        <label className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span>Opacity</span>
            <span className="font-mono">{watermark.opacity}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={watermark.opacity}
            onChange={(e) =>
              onUpdateWatermark({ opacity: Number(e.target.value) })
            }
            onMouseUp={() => onUpdateWatermark({}, true)}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span>Size</span>
            <span className="font-mono">{watermark.size}</span>
          </div>
          <input
            type="range"
            min={12}
            max={120}
            value={watermark.size}
            onChange={(e) => onUpdateWatermark({ size: Number(e.target.value) })}
            onMouseUp={() => onUpdateWatermark({}, true)}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span>Angle</span>
            <span className="font-mono">{watermark.angle}°</span>
          </div>
          <input
            type="range"
            min={-90}
            max={90}
            value={watermark.angle}
            onChange={(e) => onUpdateWatermark({ angle: Number(e.target.value) })}
            onMouseUp={() => onUpdateWatermark({}, true)}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}
