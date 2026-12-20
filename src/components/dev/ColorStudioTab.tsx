'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  Pipette,
  Plus,
  Redo2,
  RefreshCw,
  Trash2,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';
import {
  DEFAULT_PALETTE,
  downloadPalettePng,
  exportPaletteCssVariables,
  exportPaletteJson,
  exportPaletteTailwindConfig,
  formatColorAll,
  generateHarmoniousPalette,
  generateShadeRamp,
  getAccessibleTextColor,
  getContrastRatio,
  HARMONY_MODES,
  parseColorInput,
  type HarmonyMode,
  type PaletteSwatch,
} from '@/utils/colorStudio';

export function ColorStudioTab() {
  // Palette generator state (deterministic initial state for SSR hydration safety)
  const [swatches, setSwatches] = useState<PaletteSwatch[]>(DEFAULT_PALETTE);
  const [history, setHistory] = useState<PaletteSwatch[][]>([DEFAULT_PALETTE]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>('balanced');
  const [openShadeId, setOpenShadeId] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Multi-format converter state
  const [converterHex, setConverterHex] = useState('#059669');
  const [converterInput, setConverterInput] = useState('#059669');
  const [converterError, setConverterError] = useState<string | null>(null);

  // Live CSS preview & contrast tester state
  const [previewBg, setPreviewBg] = useState('#0f172a');
  const [previewText, setPreviewText] = useState('#f8fafc');
  const [previewBorder, setPreviewBorder] = useState('#34d399');
  const [previewAccent, setPreviewAccent] = useState('#059669');
  const [borderWidth, setBorderWidth] = useState(2);
  const [borderRadius, setBorderRadius] = useState(16);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const pushPalette = useCallback(
    (next: PaletteSwatch[]) => {
      setSwatches(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, next].slice(-30);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  const handleGenerate = useCallback(() => {
    setOpenShadeId(null);
    const next = generateHarmoniousPalette(swatches.length, harmonyMode, swatches);
    pushPalette(next);
  }, [swatches, harmonyMode, pushPalette]);

  // Spacebar shortcut outside inputs/textareas/selects
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'BUTTON' ||
          target.isContentEditable
        ) {
          return;
        }
      }
      e.preventDefault();
      handleGenerate();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleGenerate]);

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setSwatches(history[nextIdx]);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setSwatches(history[nextIdx]);
  };

  const toggleLock = (id: string) => {
    setSwatches((prev) =>
      prev.map((s) => (s.id === id ? { ...s, locked: !s.locked } : s))
    );
  };

  const updateSwatchHex = (id: string, hex: string) => {
    const next = swatches.map((s) => (s.id === id ? { ...s, hex } : s));
    pushPalette(next);
  };

  const moveSwatch = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= swatches.length) return;
    const copy = [...swatches];
    [copy[index], copy[targetIdx]] = [copy[targetIdx], copy[index]];
    pushPalette(copy);
  };

  const removeSwatch = (id: string) => {
    if (swatches.length <= 2) return;
    pushPalette(swatches.filter((s) => s.id !== id));
  };

  const addSwatch = () => {
    if (swatches.length >= 6) return;
    const [extra] = generateHarmoniousPalette(1, harmonyMode);
    pushPalette([...swatches, { ...extra, id: `swatch-${Date.now()}` }]);
  };

  const copyText = async (val: string, label?: string) => {
    await navigator.clipboard.writeText(val);
    showToast(label ? `Copied ${label}` : `Copied ${val}`);
  };

  const handleConverterInputChange = (val: string) => {
    setConverterInput(val);
    const parsed = parseColorInput(val);
    if (parsed) {
      setConverterHex(parsed);
      setConverterError(null);
    } else if (val.trim()) {
      setConverterError('Enter a valid HEX, RGB, HSL, OKLCH, or CMYK color.');
    } else {
      setConverterError(null);
    }
  };

  const formattedColor = useMemo(() => formatColorAll(converterHex), [converterHex]);

  const contrastRatio = useMemo(
    () => getContrastRatio(previewText, previewBg),
    [previewText, previewBg]
  );

  const passAANormal = contrastRatio >= 4.5;
  const passAALarge = contrastRatio >= 3.0;
  const passAAA = contrastRatio >= 7.0;

  const accentTextColor = useMemo(
    () => getAccessibleTextColor(previewAccent),
    [previewAccent]
  );

  const testedCssSnippet = useMemo(
    () =>
      `background-color: ${previewBg};\ncolor: ${previewText};\nborder: ${borderWidth}px solid ${previewBorder};\nborder-radius: ${borderRadius}px;`,
    [previewBg, previewText, previewBorder, borderWidth, borderRadius]
  );

  const paletteHexes = useMemo(() => swatches.map((s) => s.hex), [swatches]);

  return (
    <div className="space-y-6">
      {/* 1. Coolors-Style Harmonious Palette Generator */}
      <ToolCard className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Palette Generator
              </h2>
            </div>

            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Press Space to generate
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Harmony mode"
              value={harmonyMode}
              onChange={(e) => setHarmonyMode(e.target.value as HarmonyMode)}
              className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-slate-700 dark:text-zinc-200 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              {HARMONY_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <ToolButton variant="primary" onClick={handleGenerate}>
              <RefreshCw className="w-4 h-4" />
              <span>Generate</span>
            </ToolButton>

            <div className="inline-flex items-center gap-1">
              <ToolButton
                variant="secondary"
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                title="Undo palette"
                aria-label="Undo palette"
                className="px-2.5"
              >
                <Undo2 className="w-4 h-4" />
              </ToolButton>
              <ToolButton
                variant="secondary"
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                title="Redo palette"
                aria-label="Redo palette"
                className="px-2.5"
              >
                <Redo2 className="w-4 h-4" />
              </ToolButton>
            </div>

            <ToolButton
              variant="secondary"
              onClick={addSwatch}
              disabled={swatches.length >= 6}
              title="Add color swatch (max 6)"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Color</span>
            </ToolButton>

            {/* Export Palette Menu */}
            <div className="relative" ref={exportMenuRef}>
              <ToolButton
                variant="secondary"
                onClick={() => setShowExportMenu((prev) => !prev)}
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
              </ToolButton>

              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5 shadow-xl z-30 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      void copyText(
                        exportPaletteCssVariables(paletteHexes),
                        'CSS Variables'
                      );
                      setShowExportMenu(false);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copy CSS Variables (:root)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void copyText(
                        exportPaletteTailwindConfig(paletteHexes),
                        'Tailwind Config'
                      );
                      setShowExportMenu(false);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Copy Tailwind CSS Config</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void copyText(exportPaletteJson(paletteHexes), 'Palette JSON');
                      setShowExportMenu(false);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Copy JSON</span>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />

                  <button
                    type="button"
                    onClick={() => {
                      downloadPalettePng(paletteHexes);
                      setShowExportMenu(false);
                      showToast('Downloaded PNG Palette Card');
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                    <span>Download PNG Palette Card</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Swatches Grid */}
        <div
          className="grid grid-cols-1 md:grid-cols-5 gap-3"
          style={
            swatches.length !== 5
              ? {
                  gridTemplateColumns: undefined,
                }
              : undefined
          }
        >
          {swatches.map((swatch, idx) => {
            const textColor = getAccessibleTextColor(swatch.hex);
            const isLightText = textColor === '#ffffff';
            const pillBg = isLightText
              ? 'bg-white/15 hover:bg-white/25 text-white'
              : 'bg-slate-900/10 hover:bg-slate-900/20 text-slate-900';
            const rampOpen = openShadeId === swatch.id;
            const shades = rampOpen ? generateShadeRamp(swatch.hex) : [];

            return (
              <div
                key={swatch.id}
                style={{ backgroundColor: swatch.hex, color: textColor }}
                className={`relative rounded-2xl border border-slate-200/30 dark:border-zinc-700/40 p-4 flex md:flex-col justify-between items-center md:items-stretch min-h-28 md:min-h-72 transition-colors duration-200 shadow-xs ${
                  swatches.length === 6 && idx === 5 ? 'md:col-span-5 lg:col-span-1' : ''
                }`}
              >
                {/* Top / Left Controls */}
                <div className="flex md:justify-between items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleLock(swatch.id)}
                    title={swatch.locked ? 'Unlock swatch' : 'Lock swatch'}
                    aria-label={swatch.locked ? 'Unlock swatch' : 'Lock swatch'}
                    className={`p-2 rounded-xl transition cursor-pointer ${pillBg}`}
                  >
                    {swatch.locked ? (
                      <Lock className="w-4 h-4" />
                    ) : (
                      <Unlock className="w-4 h-4 opacity-75" />
                    )}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSwatch(idx, -1)}
                      disabled={idx === 0}
                      title="Move left"
                      aria-label="Move swatch left"
                      className={`p-1.5 rounded-lg transition disabled:opacity-30 cursor-pointer ${pillBg}`}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSwatch(idx, 1)}
                      disabled={idx === swatches.length - 1}
                      title="Move right"
                      aria-label="Move swatch right"
                      className={`p-1.5 rounded-lg transition disabled:opacity-30 cursor-pointer ${pillBg}`}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    {swatches.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeSwatch(swatch.id)}
                        title="Remove swatch"
                        aria-label="Remove swatch"
                        className={`p-1.5 rounded-lg transition cursor-pointer ${pillBg}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom / Right HEX + Picker + Shades */}
                <div className="flex md:flex-col items-center md:items-start gap-2 md:gap-2.5">
                  <button
                    type="button"
                    onClick={() => void copyText(swatch.hex.toUpperCase())}
                    title="Copy HEX"
                    className="font-mono text-base sm:text-lg font-bold tracking-tight uppercase hover:opacity-80 cursor-pointer"
                  >
                    {swatch.hex.toUpperCase()}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      title="Pick custom color"
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer transition ${pillBg}`}
                    >
                      <Pipette className="w-3 h-3" />
                      <span>Edit</span>
                      <input
                        type="color"
                        value={swatch.hex}
                        onChange={(e) => updateSwatchHex(swatch.id, e.target.value)}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenShadeId((prev) => (prev === swatch.id ? null : swatch.id))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer transition ${pillBg}`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>Shades</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setConverterHex(swatch.hex);
                        setConverterInput(swatch.hex);
                        setConverterError(null);
                        showToast(`Loaded ${swatch.hex.toUpperCase()} into Inspector`);
                      }}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer transition ${pillBg}`}
                    >
                      Inspect
                    </button>
                  </div>
                </div>

                {/* Shade / Tint Ramp Popup */}
                {rampOpen && (
                  <div className="absolute inset-2 z-20 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-2 shadow-2xl flex flex-col">
                    <div className="flex items-center justify-between px-1 pb-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        Shades (50–950)
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenShadeId(null)}
                        aria-label="Close shades"
                        className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 grid grid-cols-1 gap-0.5 overflow-y-auto">
                      {shades.map((sh) => {
                        const shText = getAccessibleTextColor(sh.hex);
                        return (
                          <button
                            key={sh.stop}
                            type="button"
                            onClick={() => {
                              updateSwatchHex(swatch.id, sh.hex);
                              setOpenShadeId(null);
                            }}
                            style={{ backgroundColor: sh.hex, color: shText }}
                            className="flex items-center justify-between rounded-md px-2 py-1 text-[11px] font-mono font-semibold hover:scale-[1.01] transition cursor-pointer"
                          >
                            <span>{sh.stop}</span>
                            <span>{sh.hex.toUpperCase()}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ToolCard>

      {/* 2. Multi-Format Color Converter & Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <ToolCard className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Color Converter &amp; Inspector
            </h2>
            <div
              className="w-8 h-8 rounded-xl border border-slate-200 dark:border-zinc-700 shadow-xs"
              style={{ backgroundColor: converterHex }}
            />
          </div>

          {/* Input + Color Picker */}
          <div className="flex items-center gap-2">
            <label className="relative flex h-10 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
              <span
                className="absolute inset-0"
                style={{ backgroundColor: converterHex }}
              />
              <input
                type="color"
                aria-label="Pick color to convert"
                value={converterHex}
                onChange={(e) => {
                  setConverterHex(e.target.value);
                  setConverterInput(e.target.value);
                  setConverterError(null);
                }}
                className="sr-only"
              />
            </label>

            <input
              type="text"
              value={converterInput}
              onChange={(e) => handleConverterInputChange(e.target.value)}
              placeholder="#10b981, rgb(16,185,129), hsl(...), oklch(...)"
              aria-label="Color value input"
              className="h-10 flex-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 px-3 font-mono text-xs sm:text-sm text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {converterError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{converterError}</p>
          )}

          {/* Format Rows */}
          <div className="space-y-2">
            {(
              [
                { label: 'HEX', value: formattedColor.hex },
                { label: 'RGB', value: formattedColor.rgb },
                { label: 'HSL', value: formattedColor.hsl },
                { label: 'OKLCH', value: formattedColor.oklch },
                { label: 'CMYK', value: formattedColor.cmyk },
              ] as const
            ).map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                    {item.label}
                  </span>
                  <span className="font-mono text-xs text-slate-800 dark:text-zinc-100 truncate block">
                    {item.value}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(item.value, item.label)}
                  aria-label={`Copy ${item.label}`}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* CSS Snippets */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Quick CSS Snippets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                `color: ${formattedColor.hex};`,
                `background-color: ${formattedColor.hex};`,
                `border-color: ${formattedColor.hex};`,
              ].map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => void copyText(snippet, 'CSS snippet')}
                  className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
                >
                  {snippet}
                </button>
              ))}
            </div>
          </div>
        </ToolCard>

        {/* 3. Live CSS Preview & Contrast Tester */}
        <ToolCard className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Live CSS Preview &amp; WCAG Contrast Tester
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const prevBg = previewBg;
                  setPreviewBg(previewText);
                  setPreviewText(prevBg);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Swap Text ⇄ BG</span>
              </button>

              <button
                type="button"
                onClick={() => void copyText(testedCssSnippet, 'CSS block')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy CSS</span>
              </button>
            </div>
          </div>

          {/* Role Color Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: 'Background (bg)', value: previewBg, setter: setPreviewBg },
              { label: 'Text (color)', value: previewText, setter: setPreviewText },
              { label: 'Border (border)', value: previewBorder, setter: setPreviewBorder },
              { label: 'Button / Accent', value: previewAccent, setter: setPreviewAccent },
            ].map((slot) => (
              <div
                key={slot.label}
                className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                    {slot.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 uppercase">
                      {slot.value}
                    </span>
                    <input
                      type="color"
                      aria-label={slot.label}
                      value={slot.value}
                      onChange={(e) => slot.setter(e.target.value)}
                      className="h-6 w-8 rounded border border-slate-300 dark:border-zinc-700 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {swatches.map((sw) => (
                    <button
                      key={`${slot.label}-${sw.id}`}
                      type="button"
                      onClick={() => slot.setter(sw.hex)}
                      title={`Use ${sw.hex}`}
                      aria-label={`Set ${slot.label} to ${sw.hex}`}
                      style={{ backgroundColor: sw.hex }}
                      className={`h-5 flex-1 rounded-md border transition cursor-pointer ${
                        slot.value.toLowerCase() === sw.hex.toLowerCase()
                          ? 'ring-2 ring-emerald-500 border-white'
                          : 'border-slate-300/60 dark:border-zinc-700/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Border Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2">
              <span className="text-slate-600 dark:text-zinc-300">
                Border Width: <strong className="font-mono">{borderWidth}px</strong>
              </span>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={borderWidth}
                onChange={(e) => setBorderWidth(Number(e.target.value))}
                className="w-28 accent-emerald-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2">
              <span className="text-slate-600 dark:text-zinc-300">
                Border Radius: <strong className="font-mono">{borderRadius}px</strong>
              </span>
              <input
                type="range"
                min={0}
                max={24}
                step={2}
                value={borderRadius}
                onChange={(e) => setBorderRadius(Number(e.target.value))}
                className="w-28 accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>

          {/* WCAG Contrast Ratio Bar */}
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400 dark:text-zinc-500 font-semibold">
                Contrast Ratio (Text vs BG)
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-zinc-100">
                {contrastRatio.toFixed(2)} : 1
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {[
                { label: 'AA Normal (4.5:1)', pass: passAANormal },
                { label: 'AA Large (3.0:1)', pass: passAALarge },
                { label: 'AAA (7.0:1)', pass: passAAA },
              ].map((badge) => (
                <span
                  key={badge.label}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 border ${
                    badge.pass
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {badge.pass ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <X className="w-3.5 h-3.5" />
                  )}
                  <span>{badge.label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Real-Time Preview Card */}
          <div
            style={{
              backgroundColor: previewBg,
              color: previewText,
              borderColor: previewBorder,
              borderWidth: `${borderWidth}px`,
              borderStyle: 'solid',
              borderRadius: `${borderRadius}px`,
            }}
            className="p-5 sm:p-6 space-y-4 transition-all"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                style={{
                  backgroundColor: previewAccent,
                  color: accentTextColor,
                }}
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              >
                UI Preview Badge
              </span>
              <span className="text-xs opacity-75 font-mono">
                {previewText} on {previewBg}
              </span>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight">
                Design System Contrast &amp; Component Preview
              </h3>
              <p className="text-xs sm:text-sm opacity-90 leading-relaxed">
                Evaluate how your heading, body copy,{' '}
                <a
                  href="#preview-link"
                  onClick={(e) => e.preventDefault()}
                  style={{ color: previewAccent }}
                  className="underline font-semibold"
                >
                  inline accent link
                </a>
                , form input, and action buttons look together before shipping to production.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                readOnly
                value="Sample input field"
                aria-label="Preview sample input"
                style={{
                  borderColor: previewBorder,
                  color: previewText,
                }}
                className="h-10 flex-1 rounded-xl border bg-transparent px-3 text-xs sm:text-sm focus:outline-none"
              />
              <button
                type="button"
                style={{
                  backgroundColor: previewAccent,
                  color: accentTextColor,
                }}
                className="h-10 rounded-xl px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Primary Action</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                style={{
                  borderColor: previewBorder,
                  color: previewText,
                }}
                className="h-10 rounded-xl border px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Outline</span>
              </button>
            </div>
          </div>
        </ToolCard>
      </div>

      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-slate-900 dark:bg-zinc-800 text-white px-4 py-2.5 text-xs font-medium shadow-lg"
        >
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
