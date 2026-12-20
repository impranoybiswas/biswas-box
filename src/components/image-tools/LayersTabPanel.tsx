'use client';

import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import {
  BLEND_MODES,
  LAYER_FONTS,
  type EditorLayer,
  type GradientOverlayMode,
  type LayerBlendMode,
  type LayerFontFamily,
  type MaskAndOverlayConfig,
  type MaskShapePreset,
  type ShapeKind,
  type ShapeLayer,
  type TextLayer,
} from '@/utils/imageLayerEngine';

interface LayersTabPanelProps {
  layers: EditorLayer[];
  selectedLayerId: string | null;
  maskConfig: MaskAndOverlayConfig;
  onSelectLayer: (id: string | null) => void;
  onAddTextLayer: () => void;
  onAddShapeLayer: (shape?: ShapeKind) => void;
  onAddImageOverlay: (file: File) => void;
  onUpdateLayer: (id: string, patch: Partial<EditorLayer>, commit?: boolean) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onUpdateMask: (patch: Partial<MaskAndOverlayConfig>, commit?: boolean) => void;
}

const MASK_PRESETS: Array<{ value: MaskShapePreset; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'circle', label: 'Circle' },
  { value: 'squircle', label: 'Squircle' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'star', label: 'Star' },
];

export function LayersTabPanel({
  layers,
  selectedLayerId,
  maskConfig,
  onSelectLayer,
  onAddTextLayer,
  onAddShapeLayer,
  onAddImageOverlay,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayer,
  onUpdateMask,
}: LayersTabPanelProps) {
  const overlayInputRef = useRef<HTMLInputElement>(null);
  const [maskSectionOpen, setMaskSectionOpen] = useState(true);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? null;

  return (
    <div className="space-y-4">
      {/* Add Layer Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onAddTextLayer}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 py-2.5 px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
        >
          <Type className="w-3.5 h-3.5" />
          <span>+ Text</span>
        </button>

        <button
          type="button"
          onClick={() => overlayInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 py-2.5 px-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>+ Logo</span>
        </button>

        <button
          type="button"
          onClick={() => onAddShapeLayer('pill')}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 py-2.5 px-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
        >
          <Shapes className="w-3.5 h-3.5" />
          <span>+ Shape</span>
        </button>

        <input
          ref={overlayInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onAddImageOverlay(f);
            e.target.value = '';
          }}
        />
      </div>

      {/* Layer Stack List (Rendered Top-to-Bottom) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
          <span>Layers ({layers.length})</span>
          {layers.length > 0 && (
            <span className="font-normal normal-case">Click on canvas or list to edit</span>
          )}
        </div>

        {layers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-4 text-center text-xs text-slate-400 dark:text-zinc-500">
            No layers yet. Add a Bangla/English text caption, transparent logo, or badge above.
          </div>
        ) : (
          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
            {[...layers].reverse().map((layer) => {
              const isSelected = layer.id === selectedLayerId;
              const Icon =
                layer.type === 'text'
                  ? Type
                  : layer.type === 'image'
                    ? ImagePlus
                    : Shapes;
              const displayName =
                layer.type === 'text' ? layer.text.trim() || 'Text Layer' : layer.name;

              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 text-slate-700 dark:text-zinc-200 hover:border-slate-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="truncate font-medium">{displayName}</span>
                  </div>

                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(layer.id, { visible: !layer.visible }, true)
                      }
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      {layer.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 opacity-45" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(layer.id, { locked: !layer.locked }, true)
                      }
                      title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                      className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      {layer.locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-500" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5 opacity-60" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onMoveLayer(layer.id, 'up')}
                      title="Move up"
                      className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onMoveLayer(layer.id, 'down')}
                      title="Move down"
                      className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDuplicateLayer(layer.id)}
                      title="Duplicate layer"
                      className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteLayer(layer.id)}
                      title="Delete layer"
                      className="p-1 rounded-md hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Layer Properties */}
      {selectedLayer && (
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3.5 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Selected {selectedLayer.type} Properties
          </div>

          {/* Text Specific Controls */}
          {selectedLayer.type === 'text' && (
            <TextLayerControls
              layer={selectedLayer}
              onChange={(patch, commit) =>
                onUpdateLayer(selectedLayer.id, patch, commit)
              }
            />
          )}

          {/* Shape Specific Controls */}
          {selectedLayer.type === 'shape' && (
            <ShapeLayerControls
              layer={selectedLayer}
              onChange={(patch, commit) =>
                onUpdateLayer(selectedLayer.id, patch, commit)
              }
            />
          )}

          {/* Common Controls: Opacity, Rotation, Blend Mode */}
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70 dark:border-zinc-800 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>Opacity</span>
                <span className="font-mono">{selectedLayer.opacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedLayer.opacity}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { opacity: Number(e.target.value) })
                }
                onMouseUp={() => onUpdateLayer(selectedLayer.id, {}, true)}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>Rotation</span>
                <span className="font-mono">{selectedLayer.rotation}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={selectedLayer.rotation}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { rotation: Number(e.target.value) })
                }
                onMouseUp={() => onUpdateLayer(selectedLayer.id, {}, true)}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>

          <label className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-zinc-300">Blend Mode</span>
            <select
              value={selectedLayer.blendMode}
              onChange={(e) =>
                onUpdateLayer(
                  selectedLayer.id,
                  { blendMode: e.target.value as LayerBlendMode },
                  true
                )
              }
              className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 cursor-pointer"
            >
              {BLEND_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Mask & Frame Collapsible Section */}
      <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setMaskSectionOpen((prev) => !prev)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-100/70 dark:hover:bg-zinc-900 transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Mask, Vignette &amp; Gradient Frame</span>
          </span>
          {maskSectionOpen ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </button>

        {maskSectionOpen && (
          <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-slate-200/70 dark:border-zinc-800 text-xs">
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Shape Mask Preset
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {MASK_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => onUpdateMask({ maskShape: p.value }, true)}
                    className={`rounded-lg border py-1.5 px-2 text-[11px] font-medium transition cursor-pointer ${
                      maskConfig.maskShape === p.value
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {maskConfig.maskShape === 'rounded' && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                  <span>Corner Radius</span>
                  <span className="font-mono">{maskConfig.maskRadius}%</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={45}
                  value={maskConfig.maskRadius}
                  onChange={(e) =>
                    onUpdateMask({ maskRadius: Number(e.target.value) })
                  }
                  onMouseUp={() => onUpdateMask({}, true)}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>
            )}

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>Soft Edge / Vignette</span>
                <span className="font-mono">{maskConfig.vignette}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={maskConfig.vignette}
                onChange={(e) => onUpdateMask({ vignette: Number(e.target.value) })}
                onMouseUp={() => onUpdateMask({}, true)}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Gradient Fade Scrim (for Captions)
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { value: 'none', label: 'None' },
                    { value: 'bottom', label: 'Bottom' },
                    { value: 'top', label: 'Top' },
                    { value: 'both', label: 'Both' },
                  ] as Array<{ value: GradientOverlayMode; label: string }>
                ).map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => onUpdateMask({ gradientMode: g.value }, true)}
                    className={`rounded-lg border py-1.5 px-2 text-[11px] font-medium transition cursor-pointer ${
                      maskConfig.gradientMode === g.value
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {maskConfig.gradientMode !== 'none' && (
                <label className="block space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                    <span>Gradient Strength</span>
                    <span className="font-mono">{maskConfig.gradientStrength}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={maskConfig.gradientStrength}
                    onChange={(e) =>
                      onUpdateMask({ gradientStrength: Number(e.target.value) })
                    }
                    onMouseUp={() => onUpdateMask({}, true)}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </label>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TextLayerControls({
  layer,
  onChange,
}: {
  layer: TextLayer;
  onChange: (patch: Partial<TextLayer>, commit?: boolean) => void;
}) {
  return (
    <div className="space-y-2.5 text-xs">
      <textarea
        rows={2}
        value={layer.text}
        onChange={(e) => onChange({ text: e.target.value })}
        onBlur={() => onChange({}, true)}
        placeholder="Enter Bangla or English text..."
        className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 text-xs text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
      />

      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Font family"
          value={layer.fontFamily}
          onChange={(e) =>
            onChange({ fontFamily: e.target.value as LayerFontFamily }, true)
          }
          className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs text-slate-800 dark:text-zinc-100 cursor-pointer"
        >
          {LAYER_FONTS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChange(
                { fontWeight: layer.fontWeight === 'bold' ? 'normal' : 'bold' },
                true
              )
            }
            className={`flex-1 rounded-lg border py-1.5 font-bold cursor-pointer ${
              layer.fontWeight === 'bold'
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
            }`}
          >
            B
          </button>
          {(['left', 'center', 'right'] as const).map((align) => (
            <button
              key={align}
              type="button"
              onClick={() => onChange({ align }, true)}
              className={`flex-1 rounded-lg border py-1.5 capitalize cursor-pointer ${
                layer.align === align
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
              }`}
            >
              {align[0].toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 items-center">
        <label className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span>Size</span>
            <span className="font-mono">{layer.fontSize}px</span>
          </div>
          <input
            type="range"
            min={14}
            max={160}
            value={layer.fontSize}
            onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            onMouseUp={() => onChange({}, true)}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5">
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">Color</span>
          <input
            type="color"
            value={layer.color}
            onChange={(e) => onChange({ color: e.target.value }, true)}
            className="h-5 w-8 rounded cursor-pointer"
          />
        </div>
      </div>

      {/* Background Pill, Stroke, Shadow */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={layer.hasBackground}
            onChange={(e) => onChange({ hasBackground: e.target.checked }, true)}
            className="rounded text-emerald-600"
          />
          <span>Background Box</span>
        </label>

        {layer.hasBackground && (
          <input
            type="color"
            aria-label="Background box color"
            value={layer.backgroundColor}
            onChange={(e) => onChange({ backgroundColor: e.target.value }, true)}
            className="h-5 w-7 rounded cursor-pointer"
          />
        )}

        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={layer.hasShadow}
            onChange={(e) => onChange({ hasShadow: e.target.checked }, true)}
            className="rounded text-emerald-600"
          />
          <span>Drop Shadow</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 items-center">
        <label className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span>Outline Stroke</span>
            <span className="font-mono">{layer.strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            value={layer.strokeWidth}
            onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })}
            onMouseUp={() => onChange({}, true)}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>

        {layer.strokeWidth > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5">
            <span className="text-[11px] text-slate-500 dark:text-zinc-400">Stroke</span>
            <input
              type="color"
              value={layer.strokeColor}
              onChange={(e) => onChange({ strokeColor: e.target.value }, true)}
              className="h-5 w-8 rounded cursor-pointer"
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ShapeLayerControls({
  layer,
  onChange,
}: {
  layer: ShapeLayer;
  onChange: (patch: Partial<ShapeLayer>, commit?: boolean) => void;
}) {
  return (
    <div className="space-y-2.5 text-xs">
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            { value: 'rect', label: 'Rect' },
            { value: 'pill', label: 'Pill' },
            { value: 'circle', label: 'Circle' },
            { value: 'line', label: 'Line' },
          ] as Array<{ value: ShapeKind; label: string }>
        ).map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => onChange({ shape: s.value }, true)}
            className={`rounded-lg border py-1.5 text-[11px] font-medium cursor-pointer ${
              layer.shape === s.value
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5">
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">Fill</span>
          <input
            type="color"
            value={layer.fillColor === 'transparent' ? '#10b981' : layer.fillColor}
            onChange={(e) => onChange({ fillColor: e.target.value }, true)}
            className="h-5 w-8 rounded cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5">
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">Stroke</span>
          <input
            type="color"
            value={layer.strokeColor}
            onChange={(e) => onChange({ strokeColor: e.target.value }, true)}
            className="h-5 w-8 rounded cursor-pointer"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span>Stroke Width</span>
            <span className="font-mono">{layer.strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={20}
            value={layer.strokeWidth}
            onChange={(e) => onChange({ strokeWidth: Number(e.target.value) })}
            onMouseUp={() => onChange({}, true)}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>

        {layer.shape === 'rect' && (
          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
              <span>Radius</span>
              <span className="font-mono">{layer.cornerRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              value={layer.cornerRadius}
              onChange={(e) => onChange({ cornerRadius: Number(e.target.value) })}
              onMouseUp={() => onChange({}, true)}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </label>
        )}
      </div>
    </div>
  );
}
