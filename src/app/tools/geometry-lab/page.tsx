"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Lightbulb,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
} from "lucide-react";
import { GeometryCanvas } from "@/components/GeometryCanvas";
import {
  formatGeometryNumber,
  formatUnitText,
  GEOMETRY_SHAPES,
  GEOMETRY_UNITS,
  getDefaultParamsForShape,
  getShapeById,
  type GeometryUnitId,
  type ShapeId,
} from "@/utils/geometryShapes";

const SHAPES_3D = GEOMETRY_SHAPES.filter((s) => s.category === "3d");
const SHAPES_2D = GEOMETRY_SHAPES.filter((s) => s.category === "2d");
const UNIT_ORDER: GeometryUnitId[] = ["unit", "cm", "m", "ft", "in"];

export default function GeometryLabPage() {
  const [selectedShapeId, setSelectedShapeId] = useState<ShapeId>("cone");
  const [paramsByShape, setParamsByShape] = useState<
    Partial<Record<ShapeId, Record<string, number>>>
  >({});
  const [unitId, setUnitId] = useState<GeometryUnitId>("cm");
  const [useBengaliDigits, setUseBengaliDigits] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const shape = useMemo(() => getShapeById(selectedShapeId), [selectedShapeId]);

  const activeParams = useMemo(() => {
    const defaults = getDefaultParamsForShape(shape);
    return { ...defaults, ...(paramsByShape[shape.id] ?? {}) };
  }, [shape, paramsByShape]);

  const formatNum = useMemo(
    () => (n: number) => formatGeometryNumber(n, useBengaliDigits),
    [useBengaliDigits],
  );

  const analysis = useMemo(
    () => shape.analyze(activeParams, formatNum),
    [shape, activeParams, formatNum],
  );

  const currentIndex = GEOMETRY_SHAPES.findIndex((s) => s.id === shape.id);

  const handleSelectPrev = () => {
    const prevIdx =
      (currentIndex - 1 + GEOMETRY_SHAPES.length) % GEOMETRY_SHAPES.length;
    setSelectedShapeId(GEOMETRY_SHAPES[prevIdx].id);
  };

  const handleSelectNext = () => {
    const nextIdx = (currentIndex + 1) % GEOMETRY_SHAPES.length;
    setSelectedShapeId(GEOMETRY_SHAPES[nextIdx].id);
  };

  const handleParamChange = (
    key: string,
    rawValue: number,
    isInteger?: boolean,
  ) => {
    const safeVal = Number.isFinite(rawValue)
      ? Math.max(0.01, isInteger ? Math.round(rawValue) : rawValue)
      : 1;
    setParamsByShape((prev) => ({
      ...prev,
      [shape.id]: {
        ...getDefaultParamsForShape(shape),
        ...(prev[shape.id] ?? {}),
        [key]: safeVal,
      },
    }));
  };

  const handleResetShape = () => {
    setParamsByShape((prev) => ({
      ...prev,
      [shape.id]: getDefaultParamsForShape(shape),
    }));
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyAll = () => {
    const paramSummary = shape.parameters
      .map(
        (p) =>
          `• ${p.symbol} — ${p.label}: ${formatNum(activeParams[p.key])} ${GEOMETRY_UNITS[unitId].linear}`,
      )
      .join("\n");

    const formulaSummary = analysis.formulas
      .map((f) => {
        const unitLabel = formatUnitText(f.unitKind, unitId);
        return `• ${f.title}: ${formatNum(f.value)}${unitLabel ? ` ${unitLabel}` : ""}  [${f.symbolic} = ${f.substituted}]`;
      })
      .join("\n");

    const fullText = `${shape.name}\n\nParameters (পরিমাপ):\n${paramSummary}\n\nResults (ফলাফল):\n${formulaSummary}`;
    handleCopy(fullText, "copy-all-results");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5 sm:space-y-6">
      {/* Header */}
      <header className="flex items-start gap-3.5">
        <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Boxes className="h-5 w-5" />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Boxes className="h-3 w-3 sm:hidden" />
            Interactive 10 3D Solids &amp; 6 2D Shapes
          </div>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-zinc-50 sm:text-3xl">
            2D &amp; 3D Geometry Lab (জ্যামিতি ল্যাব)
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Explore 3D solids &amp; 2D shapes visually with live dimensions,
            step-by-step formulas, and bilingual labels.
          </p>
        </div>
      </header>

      {/* Unified Shape Dropdown, Unit, Digit Toggle & Reset Control Row */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-3.5 sm:p-4 shadow-xs transition-all duration-200">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Shape Selector + Prev/Next */}
          <div className="flex flex-1 items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleSelectPrev}
              aria-label="Previous shape"
              title="Previous Shape (পূর্ববর্তী)"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-600 dark:text-zinc-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="relative flex-1 min-w-0">
              <label htmlFor="geometry-shape-dropdown" className="sr-only">
                Select 2D or 3D Geometry Shape
              </label>
              <select
                id="geometry-shape-dropdown"
                value={shape.id}
                onChange={(e) => setSelectedShapeId(e.target.value as ShapeId)}
                className="h-11 w-full rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-slate-50/80 dark:bg-zinc-950/70 px-3.5 text-sm font-semibold text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all duration-200 cursor-pointer truncate"
              >
                <optgroup label="3D Solids (ত্রিমাত্রিক ঘনবস্তু)">
                  {SHAPES_3D.map((s) => (
                    <option
                      key={s.id}
                      value={s.id}
                      className="dark:bg-zinc-900"
                    >
                      3D · {s.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="2D Plane Shapes (দ্বিমাত্রিক আকৃতি)">
                  {SHAPES_2D.map((s) => (
                    <option
                      key={s.id}
                      value={s.id}
                      className="dark:bg-zinc-900"
                    >
                      2D · {s.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <button
              type="button"
              onClick={handleSelectNext}
              aria-label="Next shape"
              title="Next Shape (পরবর্তী)"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-600 dark:text-zinc-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Unit, Digit Toggle & Reset Buttons (Same h-11 height & clean mobile 3-col grid) */}
          <div className="grid grid-cols-3 gap-2 lg:flex lg:items-center lg:shrink-0">
            <div className="relative inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 sm:px-3.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 transition-all duration-200 cursor-pointer">
              <Ruler className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{GEOMETRY_UNITS[unitId].label}</span>
              <select
                id="geometry-unit-select"
                aria-label="Measurement Unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value as GeometryUnitId)}
                className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
              >
                {UNIT_ORDER.map((id) => (
                  <option key={id} value={id} className="dark:bg-zinc-900">
                    {GEOMETRY_UNITS[id].label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setUseBengaliDigits((prev) => !prev)}
              title="Switch number numerals between English (123) and Bengali (১২৩)"
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                useBengaliDigits
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                  : "border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-700 dark:text-zinc-200 hover:border-emerald-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80"
              }`}
            >
              <span className="truncate">
                {useBengaliDigits ? "১২৩ (বাংলা)" : "123 (EN)"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetShape}
              title="Reset Default Parameters"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 sm:px-3.5 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:border-emerald-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 active:scale-[0.98] transition-all duration-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Reset</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Interactive HTML5 Canvas */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 space-y-4">
          <GeometryCanvas
            shape={shape}
            params={activeParams}
            formatNum={formatNum}
            isValid={analysis.isValid}
          />
        </div>

        {/* RIGHT COLUMN: Overview, Parameter Controls & Formula Analysis */}
        <div className="lg:col-span-5 space-y-5">
          {/* Shape Overview + Legend + Key Concept */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-50">
                {shape.name}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
                {shape.descriptionBangla}
              </p>
            </div>

            {/* Color-Coded Variable Legend Chips */}
            <div className="flex flex-wrap gap-1.5">
              {shape.parameters.map((param) => (
                <span
                  key={param.key}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-zinc-200"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: param.color }}
                  />
                  <span>
                    {param.symbol} — {param.label}
                  </span>
                </span>
              ))}
            </div>

            {/* Key Concept Tip */}
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 flex items-start gap-2.5">
              <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                <span className="font-bold">Key Concept (মনে রাখো): </span>
                {shape.keyConceptBangla.replace(/^মনে রাখো:\s*/, "")}
              </div>
            </div>
          </section>

          {/* Dual Parameter Controls */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-zinc-100">
                <SlidersHorizontal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Dimensions &amp; Controls (পরিমাপ নির্ধারণ)</span>
              </h3>
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {GEOMETRY_UNITS[unitId].linear}
              </span>
            </div>

            <div className="space-y-4">
              {shape.parameters.map((param) => {
                const value = activeParams[param.key] ?? param.defaultValue;
                const sliderVal = Math.max(
                  param.min,
                  Math.min(param.max, value),
                );
                return (
                  <div key={param.key} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`param-num-${param.key}`}
                        className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: param.color }}
                        />
                        <span>
                          {param.symbol} — {param.label}
                        </span>
                      </label>
                      <input
                        id={`param-num-${param.key}`}
                        type="number"
                        min={param.isInteger ? param.min : 0.01}
                        max={param.isInteger ? param.max : 10000}
                        step={param.step}
                        value={value}
                        onChange={(e) =>
                          handleParamChange(
                            param.key,
                            Number(e.target.value),
                            param.isInteger,
                          )
                        }
                        className="w-22 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-right text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500"
                      />
                    </div>

                    <input
                      type="range"
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      value={sliderVal}
                      aria-label={`${param.label} slider`}
                      style={{ accentColor: param.color }}
                      onChange={(e) =>
                        handleParamChange(
                          param.key,
                          Number(e.target.value),
                          param.isInteger,
                        )
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Validation Warning or Formula Cards */}
          {!analysis.isValid ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{analysis.warningMessage}</span>
            </div>
          ) : (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Formulas &amp; Calculations (সূত্র ও হিসাব)
                </h3>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  {copiedId === "copy-all-results" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copied All</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy All Results</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-3">
                {analysis.formulas.map((item) => {
                  const unitLabel = formatUnitText(item.unitKind, unitId);
                  const formattedValue = formatNum(item.value);
                  const copyText = `${item.title}: ${formattedValue}${
                    unitLabel ? ` ${unitLabel}` : ""
                  }`;

                  return (
                    <article
                      key={item.id}
                      className={`rounded-2xl border p-4 shadow-xs transition ${
                        item.highlight
                          ? "border-emerald-200/90 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/25"
                          : "border-slate-200/80 bg-white dark:border-zinc-800/80 dark:bg-zinc-900/90"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <h4 className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                            {item.title}
                          </h4>
                          <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                            {item.symbolic}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopy(copyText, item.id)}
                          aria-label={`Copy ${item.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer shrink-0"
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>

                      <p className="mt-2 rounded-lg bg-slate-100/80 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs font-mono text-slate-600 dark:text-zinc-400 wrap-break-words">
                        = {item.substituted}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
                        <span
                          className={`text-xl font-extrabold tabular-nums ${
                            item.highlight
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-slate-900 dark:text-zinc-50"
                          }`}
                        >
                          {formattedValue}
                        </span>
                        {unitLabel && (
                          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                            {unitLabel}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
