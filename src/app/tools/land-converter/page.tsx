'use client';

import React, { Suspense, useMemo, useState } from 'react';
import {
  Box,
  Calculator,
  Check,
  Copy,
  Eraser,
  Gauge,
  HardDrive,
  LandPlot,
  Ruler,
  Scale,
  Thermometer,
} from 'lucide-react';
import {
  convertAllLandUnits,
  formatLandValue,
  KATHA_VARIANTS,
  type KathaVariant,
  LAND_UNITS,
  type LandUnitId,
} from '@/utils/landConverter';
import {
  convertCategoryUnits,
  formatUnitNumber,
  GENERAL_UNIT_CATEGORIES,
  type UnitCategoryId,
} from '@/utils/unitConverter';
import {
  ToolButton,
  ToolPageContainer,
  ToolPageHeader,
} from '@/components/ui/ToolUI';
import { TabQuerySync } from '@/components/ui/TabQuerySync';

const CATEGORY_TABS: Array<{
  id: UnitCategoryId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'land', label: 'Land Area (জমি)', shortLabel: 'Area (জমি)', icon: LandPlot },
  { id: 'length', label: 'Length (দৈর্ঘ্য)', shortLabel: 'Length', icon: Ruler },
  { id: 'weight', label: 'Weight & Gold (ওজন)', shortLabel: 'Weight', icon: Scale },
  { id: 'volume', label: 'Volume & CFT (আয়তন)', shortLabel: 'Volume', icon: Box },
  { id: 'temperature', label: 'Temperature (তাপমাত্রা)', shortLabel: 'Temp', icon: Thermometer },
  { id: 'speed', label: 'Speed (গতি)', shortLabel: 'Speed', icon: Gauge },
  { id: 'data', label: 'Data (ডেটা)', shortLabel: 'Data', icon: HardDrive },
];

type GeneralCategoryId = Exclude<UnitCategoryId, 'land'>;

const UNIT_CATEGORY_VALUES: readonly UnitCategoryId[] = [
  'land',
  'length',
  'weight',
  'volume',
  'temperature',
  'speed',
  'data',
];

export default function UnitConverterPage() {
  const [activeCategory, setActiveCategory] = useState<UnitCategoryId>('land');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Land Area tab state
  const [kathaVariant, setKathaVariant] = useState<KathaVariant>('standard_720');
  const [activeLandUnit, setActiveLandUnit] = useState<LandUnitId>('decimal');
  const [activeLandValue, setActiveLandValue] = useState<string>('10');
  const [lengthFt, setLengthFt] = useState<string>('');
  const [widthFt, setWidthFt] = useState<string>('');

  // General categories state
  const [generalSourceByCategory, setGeneralSourceByCategory] = useState<
    Record<GeneralCategoryId, { unitId: string; rawValue: string }>
  >({
    length: { unitId: 'm', rawValue: '10' },
    weight: { unitId: 'kg', rawValue: '1' },
    volume: { unitId: 'l', rawValue: '100' },
    temperature: { unitId: 'c', rawValue: '37' },
    speed: { unitId: 'kmh', rawValue: '60' },
    data: { unitId: 'gb', rawValue: '1' },
  });

  // Volume CFT helper (Length × Width × Height in Feet)
  const [volLenFt, setVolLenFt] = useState('');
  const [volWidFt, setVolWidFt] = useState('');
  const [volHeightFt, setVolHeightFt] = useState('');

  const landValues = useMemo(
    () => convertAllLandUnits(activeLandValue, activeLandUnit, kathaVariant),
    [activeLandValue, activeLandUnit, kathaVariant]
  );

  const generalValues = useMemo(() => {
    if (activeCategory === 'land') return {};
    const source = generalSourceByCategory[activeCategory];
    return convertCategoryUnits(activeCategory, source.rawValue, source.unitId);
  }, [activeCategory, generalSourceByCategory]);

  const handleCopy = async (value: string, key: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleLandUnitChange = (unit: LandUnitId, val: string) => {
    setActiveLandUnit(unit);
    setActiveLandValue(val);
  };

  const handlePlotChange = (nextLen: string, nextWid: string) => {
    setLengthFt(nextLen);
    setWidthFt(nextWid);

    const l = Number(nextLen);
    const w = Number(nextWid);
    if (
      nextLen.trim() &&
      nextWid.trim() &&
      Number.isFinite(l) &&
      Number.isFinite(w) &&
      l >= 0 &&
      w >= 0
    ) {
      const sqFt = formatLandValue(l * w);
      setActiveLandUnit('sqFt');
      setActiveLandValue(sqFt);
    }
  };

  const handleGeneralUnitChange = (
    catId: GeneralCategoryId,
    unitId: string,
    val: string
  ) => {
    setGeneralSourceByCategory((prev) => ({
      ...prev,
      [catId]: { unitId, rawValue: val },
    }));
  };

  const handleVolumeBoxChange = (nextL: string, nextW: string, nextH: string) => {
    setVolLenFt(nextL);
    setVolWidFt(nextW);
    setVolHeightFt(nextH);

    const l = Number(nextL);
    const w = Number(nextW);
    const h = Number(nextH);
    if (
      nextL.trim() &&
      nextW.trim() &&
      nextH.trim() &&
      Number.isFinite(l) &&
      Number.isFinite(w) &&
      Number.isFinite(h) &&
      l >= 0 &&
      w >= 0 &&
      h >= 0
    ) {
      const cft = formatUnitNumber(l * w * h);
      handleGeneralUnitChange('volume', 'cft', cft);
    }
  };

  const handleClearCurrent = () => {
    if (activeCategory === 'land') {
      setActiveLandValue('');
      setLengthFt('');
      setWidthFt('');
      return;
    }

    setGeneralSourceByCategory((prev) => ({
      ...prev,
      [activeCategory]: { ...prev[activeCategory], rawValue: '' },
    }));
    if (activeCategory === 'volume') {
      setVolLenFt('');
      setVolWidFt('');
      setVolHeightFt('');
    }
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

  const boxCftPreview =
    volLenFt.trim() &&
    volWidFt.trim() &&
    volHeightFt.trim() &&
    Number.isFinite(Number(volLenFt)) &&
    Number.isFinite(Number(volWidFt)) &&
    Number.isFinite(Number(volHeightFt)) &&
    Number(volLenFt) >= 0 &&
    Number(volWidFt) >= 0 &&
    Number(volHeightFt) >= 0
      ? formatUnitNumber(Number(volLenFt) * Number(volWidFt) * Number(volHeightFt))
      : null;

  const currentGeneralConfig =
    activeCategory !== 'land' ? GENERAL_UNIT_CATEGORIES[activeCategory] : null;

  return (
    <ToolPageContainer>
      <Suspense fallback={null}>
        <TabQuerySync
          paramKey="tab"
          validValues={UNIT_CATEGORY_VALUES}
          onSync={setActiveCategory}
        />
      </Suspense>
      <ToolPageHeader
        title="All-in-One Unit Converter"
        description="Instant live conversion for BD Land Area (শতাংশ/কাঠা/বিঘা), Length (গজ/হাত), Weight & Gold (মণ/ভরি), Volume (CFT), Temperature, Speed & Data."
        actions={
          <ToolButton variant="danger" onClick={handleClearCurrent}>
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear Tab</span>
          </ToolButton>
        }
      />

      {/* Category Switcher Tabs Below Header */}
      <nav
        aria-label="Unit Converter Categories"
        className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/90 p-1.5 shadow-xs"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate hidden sm:inline lg:hidden xl:inline">
                  {tab.label}
                </span>
                <span className="truncate sm:hidden lg:inline xl:hidden">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* TAB 1: LAND AREA (BANGLADESHI SURVEY UNITS)                           */}
      {/* ===================================================================== */}
      {activeCategory === 'land' && (
        <div className="space-y-5">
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
                Entering both dimensions updates Square Feet and every land unit below automatically.
              </p>
            </section>

            {/* Katha Standard Toggle */}
            <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-2.5">
              <label
                htmlFor="katha-variant-select"
                className="block text-sm font-semibold text-slate-900 dark:text-zinc-100"
              >
                Katha &amp; Bigha Regional Standard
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

          {/* Live 8-Unit Land Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {LAND_UNITS.map((unit) => {
              const isFocusedSource =
                activeLandUnit === unit.id && activeLandValue !== '';
              const value = landValues[unit.id];
              const copyKey = `land-${unit.id}`;

              return (
                <div
                  key={unit.id}
                  className={`rounded-2xl border p-4 shadow-xs transition-all duration-200 flex flex-col justify-between gap-2.5 ${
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
                      onClick={() => handleCopy(value, copyKey)}
                      disabled={!value}
                      title={`Copy ${unit.labelEn} value`}
                      aria-label={`Copy ${unit.labelEn} value`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      {copiedId === copyKey ? (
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
                      onChange={(e) => handleLandUnitChange(unit.id, e.target.value)}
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
      )}

      {/* ===================================================================== */}
      {/* TABS 2–7: LENGTH, WEIGHT & GOLD, VOLUME & CFT, TEMP, SPEED, DATA      */}
      {/* ===================================================================== */}
      {activeCategory !== 'land' && currentGeneralConfig && (
        <div className="space-y-5">
          {/* Category Intro + Optional Volume CFT Calculator */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                  {currentGeneralConfig.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {currentGeneralConfig.subtitle}
                </p>
              </div>
              <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {currentGeneralConfig.units.length} units
              </span>
            </div>

            {activeCategory === 'volume' && (
              <div className="pt-3 border-t border-dashed border-slate-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    CFT Box / Tank Calculator (Length × Width × Height in Feet)
                  </span>
                  {boxCftPreview !== null && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 tabular-nums">
                      = {boxCftPreview} CFT
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={volLenFt}
                    onChange={(e) =>
                      handleVolumeBoxChange(e.target.value, volWidFt, volHeightFt)
                    }
                    placeholder="Length (ft)"
                    aria-label="Box Length in Feet"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={volWidFt}
                    onChange={(e) =>
                      handleVolumeBoxChange(volLenFt, e.target.value, volHeightFt)
                    }
                    placeholder="Width (ft)"
                    aria-label="Box Width in Feet"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={volHeightFt}
                    onChange={(e) =>
                      handleVolumeBoxChange(volLenFt, volWidFt, e.target.value)
                    }
                    placeholder="Height / Depth (ft)"
                    aria-label="Box Height in Feet"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Simultaneous Live Unit Cards Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {currentGeneralConfig.units.map((unit) => {
              const source = generalSourceByCategory[activeCategory];
              const isFocusedSource =
                source.unitId === unit.id && source.rawValue !== '';
              const value = generalValues[unit.id] ?? '';
              const copyKey = `${activeCategory}-${unit.id}`;

              return (
                <div
                  key={unit.id}
                  className={`rounded-2xl border p-4 shadow-xs transition-all duration-200 flex flex-col justify-between gap-2.5 ${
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
                      onClick={() => handleCopy(value, copyKey)}
                      disabled={!value}
                      title={`Copy ${unit.labelEn} value`}
                      aria-label={`Copy ${unit.labelEn} value`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      {copiedId === copyKey ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type="number"
                      min={currentGeneralConfig.allowNegative ? undefined : '0'}
                      step="any"
                      value={value}
                      onChange={(e) =>
                        handleGeneralUnitChange(activeCategory, unit.id, e.target.value)
                      }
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
      )}
    </ToolPageContainer>
  );
}
