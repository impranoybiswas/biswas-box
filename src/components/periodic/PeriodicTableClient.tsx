'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Atom,
  Beaker,
  ChevronLeft,
  ChevronRight,
  Flame,
  GitCompareArrows,
  Globe2,
  Search,
  Thermometer,
  X,
} from 'lucide-react';
import { ToolButton, ToolCard, ToolModal, ToolPageContainer, ToolPageHeader } from '@/components/ui/ToolUI';
import { ELEMENTS_DATA } from '@/data/elementsData';
import type { ChemicalElement, ElementCategory } from '@/types/periodic';
import {
  calculateMolarMass,
  CATEGORY_COLORS,
  getHeatmapBgStyle,
  getPhaseAtTemperature,
  kelvinToCelsius,
} from '@/utils/periodicUtils';
import { BohrModel } from './BohrModel';

type HeatmapMode = 'category' | 'electronegativity' | 'radius';
type DetailTab = 'overview' | 'electrons' | 'physical' | 'nuclear' | 'prevalence';

const CATEGORIES = Object.keys(CATEGORY_COLORS) as ElementCategory[];
const FORMULA_PRESETS = ['H2SO4', 'C6H12O6', 'CaCO3', 'Ca(OH)2', 'NaCl', 'NH4NO3'] as const;

export function PeriodicTableClient() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ElementCategory | 'All'>('All');
  const [temperatureK, setTemperatureK] = useState(298);
  const [heatmap, setHeatmap] = useState<HeatmapMode>('category');
  const [showBangla, setShowBangla] = useState(true);

  // Modals
  const [activeElement, setActiveElement] = useState<ChemicalElement | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareA, setCompareA] = useState<number>(11); // Na
  const [compareB, setCompareB] = useState<number>(17); // Cl
  const [showMolarModal, setShowMolarModal] = useState(false);
  const [formulaInput, setFormulaInput] = useState('H2SO4');

  // Keyboard Left/Right navigation inside Element Detail Modal
  useEffect(() => {
    if (!activeElement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && activeElement.number > 1) {
        const prev = ELEMENTS_DATA.find((el) => el.number === activeElement.number - 1);
        if (prev) setActiveElement(prev);
      } else if (e.key === 'ArrowRight' && activeElement.number < 118) {
        const next = ELEMENTS_DATA.find((el) => el.number === activeElement.number + 1);
        if (next) setActiveElement(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeElement]);

  const matchingNumbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const set = new Set<number>();
    for (const el of ELEMENTS_DATA) {
      const catOk = selectedCategory === 'All' || el.category === selectedCategory;
      if (!catOk) continue;
      if (!q) {
        set.add(el.number);
        continue;
      }
      const hay = `${el.number} ${el.symbol} ${el.nameEn} ${el.nameBn} ${el.latinName}`.toLowerCase();
      if (hay.includes(q)) {
        set.add(el.number);
      }
    }
    return set;
  }, [searchQuery, selectedCategory]);

  const isFiltering = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  // Grid placement lookup for main 18-col table (excluding Lanthanides 57-71 & Actinides 89-103)
  const mainGridMap = useMemo(() => {
    const map = new Map<string, ChemicalElement>();
    for (const el of ELEMENTS_DATA) {
      if ((el.number >= 57 && el.number <= 71) || (el.number >= 89 && el.number <= 103)) {
        continue;
      }
      map.set(`${el.period}-${el.group}`, el);
    }
    return map;
  }, []);

  const lanthanides = useMemo(
    () => ELEMENTS_DATA.filter((el) => el.number >= 57 && el.number <= 71),
    []
  );
  const actinides = useMemo(
    () => ELEMENTS_DATA.filter((el) => el.number >= 89 && el.number <= 103),
    []
  );

  const molarResult = useMemo(() => {
    try {
      return { data: calculateMolarMass(formulaInput, ELEMENTS_DATA), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : 'Invalid chemical formula',
      };
    }
  }, [formulaInput]);

  const elemA = ELEMENTS_DATA.find((e) => e.number === compareA) ?? ELEMENTS_DATA[0];
  const elemB = ELEMENTS_DATA.find((e) => e.number === compareB) ?? ELEMENTS_DATA[1];

  const renderTile = (el: ChemicalElement) => {
    const matched = matchingNumbers.has(el.number);
    const catStyle = CATEGORY_COLORS[el.category];
    const phase = getPhaseAtTemperature(el, temperatureK);
    const heatmapBg =
      heatmap === 'electronegativity'
        ? getHeatmapBgStyle(el.electronegativity, 0.7, 3.98)
        : heatmap === 'radius'
          ? getHeatmapBgStyle(el.atomicRadiusPm, 31, 348)
          : undefined;

    const phaseDot =
      phase === 'Gas'
        ? 'text-sky-500'
        : phase === 'Liquid'
          ? 'text-amber-500'
          : 'text-emerald-500';

    return (
      <button
        key={el.number}
        type="button"
        onClick={() => {
          setActiveElement(el);
          setDetailTab('overview');
        }}
        style={heatmapBg ? { backgroundColor: heatmapBg } : undefined}
        className={`relative flex flex-col justify-between rounded-lg border border-slate-200/90 dark:border-zinc-800 border-b-3 ${
          catStyle.accent
        } bg-white dark:bg-zinc-900/95 p-1.5 text-left transition hover:scale-105 hover:z-10 hover:shadow-md cursor-pointer min-h-16 ${
          isFiltering && !matched ? 'opacity-20' : 'opacity-100'
        }`}
      >
        <div className="flex items-center justify-between text-[9px] font-mono leading-none">
          <span className="text-slate-500 dark:text-zinc-400 font-semibold">
            {el.number}
          </span>
          <span
            title={`Phase at ${temperatureK}K: ${phase}`}
            className={`font-bold ${phaseDot}`}
          >
            {phase === 'Gas' ? 'G' : phase === 'Liquid' ? 'L' : 'S'}
          </span>
        </div>

        <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-zinc-50 leading-tight">
          {el.symbol}
        </div>

        <div className="space-y-0.5">
          <div className="text-[9px] font-medium text-slate-600 dark:text-zinc-300 truncate leading-tight">
            {el.nameEn}
          </div>
          {showBangla && (
            <div className="text-[8.5px] text-emerald-700 dark:text-emerald-400 truncate leading-tight">
              {el.nameBn}
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <ToolPageContainer className="space-y-4">
      <ToolPageHeader
        title="Periodic Table Studio"
        description="Interactive 118-element periodic table with animated Bohr atom model, Bangla/English names, temperature phase simulator, NFPA hazard diamond, element comparison & molar mass calculator."
        guideSteps={[
          {
            title: '1. Explore & Filter 118 Elements',
            body: 'Search by English or Bangla name, symbol (Zn), or atomic number (30). Click any category pill or switch Heatmap mode between Category, Electronegativity, and Atomic Radius.',
          },
          {
            title: '2. Interactive Bohr Model & Details',
            body: 'Click any element tile to inspect its animated solar-system Bohr model, electron configuration, physical properties, NFPA 704 hazard diamond, and abundance. Use ← / → arrow keys to step through elements.',
          },
          {
            title: '3. Temperature Simulator & Student Tools',
            body: 'Scrub the Temperature slider (0 K – 6000 K) to see Solid (S), Liquid (L), and Gas (G) states live, or open Compare (2 Elements) and Molar Mass Calculator.',
          },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="secondary"
              onClick={() => setShowCompareModal(true)}
            >
              <GitCompareArrows className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Compare (2 Elements)</span>
            </ToolButton>

            <ToolButton
              variant="primary"
              onClick={() => setShowMolarModal(true)}
            >
              <Beaker className="w-4 h-4" />
              <span>Molar Mass Calculator</span>
            </ToolButton>
          </div>
        }
      />

      {/* Top Control Bar */}
      <ToolCard className="space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search English, বাংলা, Symbol (Zn) or #..."
              aria-label="Search elements"
              className="h-10 w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 pl-9 pr-8 text-xs sm:text-sm text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Temperature Slider */}
          <div className="md:col-span-4 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-1.5 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-zinc-300">
                <Thermometer className="w-3.5 h-3.5 text-rose-500" />
                <span>Temp:</span>
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">
                {temperatureK} K ({kelvinToCelsius(temperatureK)} °C)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={6000}
              step={10}
              value={temperatureK}
              onChange={(e) => setTemperatureK(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          {/* Heatmap & Bangla Toggle */}
          <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-2">
            <select
              aria-label="Color heatmap mode"
              value={heatmap}
              onChange={(e) => setHeatmap(e.target.value as HeatmapMode)}
              className="h-10 flex-1 sm:flex-none rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer"
            >
              <option value="category">Category Colors</option>
              <option value="electronegativity">Heatmap: Electronegativity</option>
              <option value="radius">Heatmap: Atomic Radius</option>
            </select>

            <button
              type="button"
              onClick={() => setShowBangla((p) => !p)}
              className={`h-10 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                showBangla
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
              }`}
            >
              বাংলা {showBangla ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-xl border px-3 py-1 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              selectedCategory === 'All'
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
            }`}
          >
            All (118)
          </button>
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const style = CATEGORY_COLORS[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(active ? 'All' : cat)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? style.badge
                    : 'border-slate-200/80 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      </ToolCard>

      {/* Main 18-Column Periodic Table */}
      <ToolCard className="p-3 sm:p-4 overflow-x-auto">
        <div className="min-w-245 space-y-3">
          {/* Periods 1..7 x Groups 1..18 */}
          <div className="grid grid-cols-18 gap-1">
            {Array.from({ length: 7 }, (_, pIdx) => {
              const period = pIdx + 1;
              return Array.from({ length: 18 }, (_, gIdx) => {
                const group = gIdx + 1;
                const el = mainGridMap.get(`${period}-${group}`);

                if (period === 6 && group === 3) {
                  return (
                    <button
                      key="lanth-marker"
                      type="button"
                      onClick={() => setSelectedCategory('Lanthanide')}
                      className="rounded-lg border border-dashed border-pink-400/60 bg-pink-500/5 p-1 text-[9px] font-mono font-bold text-pink-600 dark:text-pink-300 flex flex-col items-center justify-center cursor-pointer"
                    >
                      <span>57–71</span>
                      <span>La–Lu</span>
                    </button>
                  );
                }
                if (period === 7 && group === 3) {
                  return (
                    <button
                      key="act-marker"
                      type="button"
                      onClick={() => setSelectedCategory('Actinide')}
                      className="rounded-lg border border-dashed border-fuchsia-400/60 bg-fuchsia-500/5 p-1 text-[9px] font-mono font-bold text-fuchsia-600 dark:text-fuchsia-300 flex flex-col items-center justify-center cursor-pointer"
                    >
                      <span>89–103</span>
                      <span>Ac–Lr</span>
                    </button>
                  );
                }

                if (!el) {
                  return <div key={`empty-${period}-${group}`} />;
                }
                return renderTile(el);
              });
            })}
          </div>

          {/* Separated Lanthanides & Actinides Rows */}
          <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-zinc-800/70">
            <div className="grid grid-cols-18 gap-1">
              <div className="col-span-3 flex items-center justify-end pr-2 text-[10px] font-semibold text-pink-600 dark:text-pink-400">
                Lanthanides
              </div>
              {lanthanides.map((el) => renderTile(el))}
            </div>
            <div className="grid grid-cols-18 gap-1">
              <div className="col-span-3 flex items-center justify-end pr-2 text-[10px] font-semibold text-fuchsia-600 dark:text-fuchsia-400">
                Actinides
              </div>
              {actinides.map((el) => renderTile(el))}
            </div>
          </div>
        </div>
      </ToolCard>

      {/* ELEMENT DETAIL MODAL */}
      {activeElement && (
        <ToolModal
          open={Boolean(activeElement)}
          onClose={() => setActiveElement(null)}
          title={`${activeElement.number}. ${activeElement.nameEn} (${activeElement.symbol})`}
          subtitle={`${activeElement.nameBn} · ${activeElement.latinName} · ${activeElement.category}`}
          icon={<Atom className="w-4 h-4" />}
          maxWidthClass="max-w-4xl"
        >
          {/* Prev / Next Element Navigation */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-zinc-800 text-xs">
            <button
              type="button"
              disabled={activeElement.number <= 1}
              onClick={() => {
                const prev = ELEMENTS_DATA.find(
                  (e) => e.number === activeElement.number - 1
                );
                if (prev) setActiveElement(prev);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-1.5 font-semibold disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>
                {activeElement.number > 1
                  ? `${activeElement.number - 1} ${
                      ELEMENTS_DATA.find((e) => e.number === activeElement.number - 1)
                        ?.nameEn ?? ''
                    }`
                  : 'Start'}
              </span>
            </button>

            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                CATEGORY_COLORS[activeElement.category].badge
              }`}
            >
              {activeElement.category}
            </span>

            <button
              type="button"
              disabled={activeElement.number >= 118}
              onClick={() => {
                const next = ELEMENTS_DATA.find(
                  (e) => e.number === activeElement.number + 1
                );
                if (next) setActiveElement(next);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-1.5 font-semibold disabled:opacity-35 cursor-pointer"
            >
              <span>
                {activeElement.number < 118
                  ? `${
                      ELEMENTS_DATA.find((e) => e.number === activeElement.number + 1)
                        ?.nameEn ?? ''
                    } ${activeElement.number + 1}`
                  : 'End'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start max-h-[70vh] overflow-y-auto pr-1">
            {/* Left: Bohr Model */}
            <div className="md:col-span-5">
              <BohrModel element={activeElement} />
            </div>

            {/* Right: 5 Organized Detail Tabs */}
            <div className="md:col-span-7 space-y-3">
              <div className="flex flex-wrap gap-1 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60">
                {(
                  [
                    { id: 'overview', label: 'Overview' },
                    { id: 'electrons', label: 'Electron Config' },
                    { id: 'physical', label: 'Physical' },
                    { id: 'nuclear', label: 'Nuclear & Hazard' },
                    { id: 'prevalence', label: 'Prevalence' },
                  ] as Array<{ id: DetailTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDetailTab(t.id)}
                    className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      detailTab === t.id
                        ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {detailTab === 'overview' && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: 'English Name', value: activeElement.nameEn },
                    { label: 'Bangla Name', value: activeElement.nameBn },
                    { label: 'Latin Name', value: activeElement.latinName },
                    {
                      label: 'Period / Group / Block',
                      value: `P${activeElement.period} · G${activeElement.group} · ${activeElement.block}-block`,
                    },
                    { label: 'Discovered Year', value: activeElement.discoveredYear },
                    { label: 'Discovered By', value: activeElement.discoveredBy },
                    { label: 'Country', value: activeElement.countryOfDiscovery },
                    { label: 'Phase at STP', value: activeElement.phaseAtSTP },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-2.5"
                    >
                      <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                        {item.label}
                      </div>
                      <div className="font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {detailTab === 'electrons' && (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
                    <div className="text-[10px] uppercase text-slate-400 mb-1">
                      Full Electron Configuration (s/p/d/f)
                    </div>
                    <div className="font-mono text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 wrap-break-word">
                      {activeElement.electronConfig}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
                    <div className="text-[10px] uppercase text-slate-400 mb-1">
                      Noble Gas Shortcut
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-800 dark:text-zinc-100">
                      {activeElement.nobleConfig}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
                    <div className="text-[10px] uppercase text-slate-400 mb-1">
                      Electrons per Shell
                    </div>
                    <div className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                      [{activeElement.shells.join(', ')}]
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'physical' && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: 'Atomic Mass', value: `${activeElement.atomicMass} g/mol` },
                    { label: 'Phase (STP)', value: activeElement.phaseAtSTP },
                    {
                      label: 'Melting Point',
                      value:
                        activeElement.meltingPointK !== null
                          ? `${activeElement.meltingPointK} K (${kelvinToCelsius(activeElement.meltingPointK)} °C)`
                          : 'N/A',
                    },
                    {
                      label: 'Boiling Point',
                      value:
                        activeElement.boilingPointK !== null
                          ? `${activeElement.boilingPointK} K (${kelvinToCelsius(activeElement.boilingPointK)} °C)`
                          : 'N/A',
                    },
                    {
                      label: 'Density',
                      value:
                        activeElement.density !== null
                          ? `${activeElement.density} g/cm³`
                          : 'N/A',
                    },
                    {
                      label: 'Electronegativity',
                      value: activeElement.electronegativity ?? 'N/A',
                    },
                    {
                      label: 'Atomic Radius',
                      value:
                        activeElement.atomicRadiusPm !== null
                          ? `${activeElement.atomicRadiusPm} pm`
                          : 'N/A',
                    },
                    {
                      label: 'Ionization Energy',
                      value:
                        activeElement.ionizationEnergy !== null
                          ? `${activeElement.ionizationEnergy} kJ/mol`
                          : 'N/A',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-2.5"
                    >
                      <div className="text-[10px] text-slate-400">{item.label}</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
                        {String(item.value)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {detailTab === 'nuclear' && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-2.5">
                      <div className="text-[10px] text-slate-400">Radioactive</div>
                      <div className="font-semibold mt-0.5">
                        {activeElement.radioactive ? 'Yes (Radioactive)' : 'No (Stable)'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-2.5">
                      <div className="text-[10px] text-slate-400">Half-Life</div>
                      <div className="font-mono font-semibold mt-0.5">
                        {activeElement.halfLife}
                      </div>
                    </div>
                  </div>

                  {/* Visual NFPA 704 Hazard Diamond */}
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-4 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="font-semibold inline-flex items-center gap-1.5 text-slate-800 dark:text-zinc-100">
                        <Flame className="w-4 h-4 text-rose-500" />
                        <span>NFPA 704 Hazard Diamond</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Blue: Health · Red: Fire · Yellow: Reactivity · White: Special
                      </p>
                    </div>

                    <div className="relative w-24 h-24 shrink-0 rotate-45 grid grid-cols-2 grid-rows-2 border-2 border-slate-900 dark:border-zinc-200 overflow-hidden rounded-sm">
                      <div className="bg-red-600 text-white flex items-center justify-center font-mono font-bold text-sm">
                        <span className="-rotate-45">
                          {activeElement.nfpa704.flammability}
                        </span>
                      </div>
                      <div className="bg-yellow-400 text-slate-950 flex items-center justify-center font-mono font-bold text-sm">
                        <span className="-rotate-45">
                          {activeElement.nfpa704.reactivity}
                        </span>
                      </div>
                      <div className="bg-blue-600 text-white flex items-center justify-center font-mono font-bold text-sm">
                        <span className="-rotate-45">
                          {activeElement.nfpa704.health}
                        </span>
                      </div>
                      <div className="bg-white text-slate-950 flex items-center justify-center font-mono font-bold text-xs">
                        <span className="-rotate-45">
                          {activeElement.nfpa704.specific || '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'prevalence' && (
                <div className="space-y-3 text-xs">
                  {[
                    {
                      label: 'Universe',
                      value: activeElement.universePercent,
                      color: 'bg-violet-500',
                    },
                    {
                      label: 'Sun',
                      value: activeElement.sunPercent,
                      color: 'bg-amber-500',
                    },
                    {
                      label: "Earth's Crust",
                      value: activeElement.earthCrustPercent,
                      color: 'bg-emerald-500',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Globe2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.label}</span>
                        </span>
                        <span className="font-mono font-bold">
                          {item.value > 0 ? `${item.value}%` : 'Trace / 0%'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(item.value > 0 ? 3 : 0, item.value))}%` }}
                          className={`h-full ${item.color}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ToolModal>
      )}

      {/* COMPARE 2 ELEMENTS MODAL */}
      <ToolModal
        open={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        title="Compare 2 Elements"
        icon={<GitCompareArrows className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
      >
        <div className="grid grid-cols-2 gap-3 text-xs">
          <select
            aria-label="First element"
            value={compareA}
            onChange={(e) => setCompareA(Number(e.target.value))}
            className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3 font-semibold"
          >
            {ELEMENTS_DATA.map((el) => (
              <option key={el.number} value={el.number}>
                {el.number}. {el.nameEn} ({el.symbol})
              </option>
            ))}
          </select>

          <select
            aria-label="Second element"
            value={compareB}
            onChange={(e) => setCompareB(Number(e.target.value))}
            className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3 font-semibold"
          >
            {ELEMENTS_DATA.map((el) => (
              <option key={el.number} value={el.number}>
                {el.number}. {el.nameEn} ({el.symbol})
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 text-left">
                <th className="py-2 text-slate-400">Property</th>
                <th className="py-2 font-bold text-emerald-600 dark:text-emerald-400">
                  {elemA.nameEn} ({elemA.symbol})
                </th>
                <th className="py-2 font-bold text-sky-600 dark:text-sky-400">
                  {elemB.nameEn} ({elemB.symbol})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 font-mono">
              {[
                { label: 'Atomic Mass', a: `${elemA.atomicMass} g/mol`, b: `${elemB.atomicMass} g/mol` },
                { label: 'Electronegativity', a: elemA.electronegativity ?? 'N/A', b: elemB.electronegativity ?? 'N/A' },
                { label: 'Melting Point', a: elemA.meltingPointK ? `${elemA.meltingPointK} K` : 'N/A', b: elemB.meltingPointK ? `${elemB.meltingPointK} K` : 'N/A' },
                { label: 'Boiling Point', a: elemA.boilingPointK ? `${elemA.boilingPointK} K` : 'N/A', b: elemB.boilingPointK ? `${elemB.boilingPointK} K` : 'N/A' },
                { label: 'Density', a: elemA.density ? `${elemA.density} g/cm³` : 'N/A', b: elemB.density ? `${elemB.density} g/cm³` : 'N/A' },
                { label: 'Atomic Radius', a: elemA.atomicRadiusPm ? `${elemA.atomicRadiusPm} pm` : 'N/A', b: elemB.atomicRadiusPm ? `${elemB.atomicRadiusPm} pm` : 'N/A' },
                { label: 'Shells', a: elemA.shells.join(', '), b: elemB.shells.join(', ') },
              ].map((row) => (
                <tr key={row.label}>
                  <td className="py-2 font-sans text-slate-500">{row.label}</td>
                  <td className="py-2 font-semibold">{String(row.a)}</td>
                  <td className="py-2 font-semibold">{String(row.b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ToolModal>

      {/* MOLAR MASS CALCULATOR MODAL */}
      <ToolModal
        open={showMolarModal}
        onClose={() => setShowMolarModal(false)}
        title="Molar Mass Calculator"
        subtitle="Supports parentheses & subscripts (e.g., H2SO4, Ca(OH)2, Al2(SO4)3)"
        icon={<Beaker className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-3 text-xs">
          <input
            type="text"
            value={formulaInput}
            onChange={(e) => setFormulaInput(e.target.value)}
            placeholder="Enter formula (e.g. H2SO4)..."
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3.5 font-mono text-sm font-bold focus:border-emerald-500 focus:outline-none"
          />

          <div className="flex flex-wrap gap-1.5">
            {FORMULA_PRESETS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormulaInput(f)}
                className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1 font-mono font-semibold hover:border-emerald-500 cursor-pointer"
              >
                {f}
              </button>
            ))}
          </div>

          {molarResult.error ? (
            <div className="rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-rose-700 dark:text-rose-300">
              {molarResult.error}
            </div>
          ) : molarResult.data ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center justify-between">
                <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Total Molar Mass
                </span>
                <span className="font-mono text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                  {molarResult.data.totalMass.toFixed(3)} g/mol
                </span>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {molarResult.data.breakdown.map((item) => (
                  <div
                    key={item.element.symbol}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-zinc-800 px-3 py-2"
                  >
                    <div>
                      <span className="font-bold">
                        {item.element.nameEn} ({item.element.symbol})
                      </span>{' '}
                      <span className="text-slate-400">× {item.count}</span>
                    </div>
                    <div className="font-mono text-right">
                      <span className="font-semibold">
                        {item.subtotal.toFixed(3)} g/mol
                      </span>{' '}
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ({item.percent.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </ToolModal>
    </ToolPageContainer>
  );
}
