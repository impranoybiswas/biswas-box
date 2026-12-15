'use client';

import React, { useState } from 'react';
import { Calculator, Check, Copy, Eraser, LandPlot } from 'lucide-react';
import {
  convertAllLandUnits,
  formatLandValue,
  KATHA_VARIANTS,
  type KathaVariant,
  LAND_UNITS,
  type LandUnitId,
} from '@/utils/landConverter';

export default function LandConverterPage() {
  const [kathaVariant, setKathaVariant] = useState<KathaVariant>('standard_720');
  const [activeUnit, setActiveUnit] = useState<LandUnitId>('decimal');
  const [activeRawValue, setActiveRawValue] = useState<string>('10');
  const [copiedUnit, setCopiedUnit] = useState<LandUnitId | null>(null);

  // Plot Area Calculator (Length × Width in Feet)
  const [lengthFt, setLengthFt] = useState<string>('');
  const [widthFt, setWidthFt] = useState<string>('');

  const values = convertAllLandUnits(activeRawValue, activeUnit, kathaVariant);

  const handleUnitChange = (unit: LandUnitId, val: string) => {
    setActiveUnit(unit);
    setActiveRawValue(val);
  };

  const handleCopy = async (unit: LandUnitId) => {
    const val = values[unit];
    if (!val) return;
    await navigator.clipboard.writeText(val);
    setCopiedUnit(unit);
    setTimeout(() => setCopiedUnit(null), 1600);
  };

  const handlePlotChange = (nextLen: string, nextWid: string) => {
    setLengthFt(nextLen);
    setWidthFt(nextWid);

    const l = Number(nextLen);
    const w = Number(nextWid);
    if (nextLen.trim() && nextWid.trim() && Number.isFinite(l) && Number.isFinite(w) && l >= 0 && w >= 0) {
      const sqFt = formatLandValue(l * w);
      setActiveUnit('sqFt');
      setActiveRawValue(sqFt);
    }
  };

  const handleClear = () => {
    setActiveRawValue('');
    setLengthFt('');
    setWidthFt('');
  };

  const plotSqFtPreview =
    lengthFt.trim() &&
    widthFt.trim() &&
    Number.isFinite(Number(lengthFt)) &&
    Number.isFinite(Number(widthFt)) &&
    Number(lengthFt) >= 0 &&
    Number(widthFt) >= 0
      ? formatLandValue(Number(lengthFt) * Number(widthFt))
      : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <LandPlot className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              Bangladeshi Land Area Converter
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Simultaneous live survey conversion (1 Decimal / শতাংশ = 435.6 sq. ft.)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 text-xs font-medium text-slate-600 dark:text-zinc-300 transition cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>Clear All</span>
        </button>
      </div>

      {/* Katha Standard Variant & Plot Area Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Plot Area Calculator */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Plot Area Calculator (Length × Width in Feet)
              </h2>
            </div>
            {plotSqFtPreview !== null && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 tabular-nums">
                = {Number(plotSqFtPreview).toLocaleString()} sq. ft.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="plot-length"
                className="block text-xs text-slate-500 dark:text-zinc-400 mb-1"
              >
                Length (Feet / ফুট)
              </label>
              <input
                id="plot-length"
                type="number"
                min="0"
                step="any"
                value={lengthFt}
                onChange={(e) => handlePlotChange(e.target.value, widthFt)}
                placeholder="e.g. 60"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="plot-width"
                className="block text-xs text-slate-500 dark:text-zinc-400 mb-1"
              >
                Width (Feet / ফুট)
              </label>
              <input
                id="plot-width"
                type="number"
                min="0"
                step="any"
                value={widthFt}
                onChange={(e) => handlePlotChange(lengthFt, e.target.value)}
                placeholder="e.g. 40"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-zinc-500">
            Entering both dimensions automatically updates Square Feet and every land unit below.
          </p>
        </section>

        {/* Katha Standard Toggle */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-2.5">
          <label
            htmlFor="katha-variant-select"
            className="block text-sm font-semibold text-slate-900 dark:text-zinc-100"
          >
            Katha & Bigha Regional Standard
          </label>
          <select
            id="katha-variant-select"
            value={kathaVariant}
            onChange={(e) => setKathaVariant(e.target.value as KathaVariant)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
          >
            {(Object.keys(KATHA_VARIANTS) as KathaVariant[]).map((key) => (
              <option key={key} value={key}>
                {KATHA_VARIANTS[key].label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
            {KATHA_VARIANTS[kathaVariant].description}
          </p>
        </section>
      </div>

      {/* Live 8-Unit Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {LAND_UNITS.map((unit) => {
          const isFocusedSource = activeUnit === unit.id && activeRawValue !== '';
          const value = values[unit.id];
          return (
            <div
              key={unit.id}
              className={`rounded-2xl border p-4 shadow-xs transition flex flex-col justify-between gap-2.5 ${
                isFocusedSource
                  ? 'border-emerald-500/60 bg-emerald-50/30 dark:bg-emerald-950/10 ring-1 ring-emerald-500/20'
                  : 'border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {unit.labelEn}
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    {unit.labelBn}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(unit.id)}
                  disabled={!value}
                  title={`Copy ${unit.labelEn} value`}
                  aria-label={`Copy ${unit.labelEn} value`}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {copiedUnit === unit.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(e) => handleUnitChange(unit.id, e.target.value)}
                  placeholder="0"
                  aria-label={`${unit.labelEn} (${unit.labelBn})`}
                  className="w-full h-11 px-3 pr-16 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-950/70 text-base font-semibold tabular-nums text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400 dark:text-zinc-500 pointer-events-none">
                  {unit.shortUnit}
                </span>
              </div>

              <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                {unit.note}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
