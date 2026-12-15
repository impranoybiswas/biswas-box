'use client';

import React, { useMemo, useState } from 'react';
import {
  Cake,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  calculateExactAge,
  getTodayParsedDate,
  parseFlexibleDate,
  toDMYDateString,
  toISODateString,
} from '@/utils/ageCalculator';
import { useMounted } from '@/hooks/useClientStorage';

export default function AgeCalculatorPage() {
  const mounted = useMounted();

  const [dobIso, setDobIso] = useState('1998-06-15');
  const [dobManual, setDobManual] = useState('15/06/1998');

  // null means "use today's date" (computed client-side after mount)
  const [targetOverrideIso, setTargetOverrideIso] = useState<string | null>(null);
  const [targetManualOverride, setTargetManualOverride] = useState<string | null>(null);

  const [enableLimitCheck, setEnableLimitCheck] = useState(true);
  const [maxAgeYears, setMaxAgeYears] = useState<number>(30);
  const [copied, setCopied] = useState(false);

  const todayParsed = mounted ? getTodayParsedDate() : null;
  const todayIso = todayParsed ? toISODateString(todayParsed) : '';
  const todayDmy = todayParsed ? toDMYDateString(todayParsed) : '';

  const effectiveTargetIso = targetOverrideIso ?? todayIso;
  const effectiveTargetManual = targetManualOverride ?? todayDmy;

  const handleDobPickerChange = (iso: string) => {
    setDobIso(iso);
    const parsed = parseFlexibleDate(iso);
    if (parsed) {
      setDobManual(toDMYDateString(parsed));
    }
  };

  const handleDobManualChange = (val: string) => {
    setDobManual(val);
    const parsed = parseFlexibleDate(val);
    if (parsed) {
      setDobIso(toISODateString(parsed));
    }
  };

  const handleTargetPickerChange = (iso: string) => {
    setTargetOverrideIso(iso);
    const parsed = parseFlexibleDate(iso);
    if (parsed) {
      setTargetManualOverride(toDMYDateString(parsed));
    }
  };

  const handleTargetManualChange = (val: string) => {
    setTargetManualOverride(val);
    const parsed = parseFlexibleDate(val);
    if (parsed) {
      setTargetOverrideIso(toISODateString(parsed));
    }
  };

  const applyTargetPreset = (preset: 'today' | 'first_of_month' | 'end_of_month') => {
    if (!todayParsed) return;
    if (preset === 'today') {
      setTargetOverrideIso(null);
      setTargetManualOverride(null);
      return;
    }
    if (preset === 'first_of_month') {
      const target = { year: todayParsed.year, month: todayParsed.month, day: 1 };
      setTargetOverrideIso(toISODateString(target));
      setTargetManualOverride(toDMYDateString(target));
      return;
    }
    const lastDay = new Date(Date.UTC(todayParsed.year, todayParsed.month, 0)).getUTCDate();
    const target = { year: todayParsed.year, month: todayParsed.month, day: lastDay };
    setTargetOverrideIso(toISODateString(target));
    setTargetManualOverride(toDMYDateString(target));
  };

  const result = useMemo(() => {
    if (!mounted || !effectiveTargetManual) return null;
    const activeDob = parseFlexibleDate(dobManual) ? dobManual : dobIso;
    const activeTarget = parseFlexibleDate(effectiveTargetManual)
      ? effectiveTargetManual
      : effectiveTargetIso;
    return calculateExactAge(
      activeDob,
      activeTarget,
      enableLimitCheck ? maxAgeYears : undefined
    );
  }, [
    mounted,
    dobManual,
    dobIso,
    effectiveTargetManual,
    effectiveTargetIso,
    enableLimitCheck,
    maxAgeYears,
  ]);

  const handleCopyResult = async () => {
    if (!result?.isValid) return;
    await navigator.clipboard.writeText(result.formattedAge);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              Exact Age Calculator
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Bangladeshi Govt. Job (BPSC, Bank, Ministry) circular age & eligibility calculator
            </p>
          </div>
        </div>
      </div>

      {/* Inputs Card */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Date of Birth */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-zinc-200">
              Date of Birth (DOB)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="date"
                value={dobIso}
                onChange={(e) => handleDobPickerChange(e.target.value)}
                aria-label="Date of Birth Picker"
                className="h-11 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
              <input
                type="text"
                value={dobManual}
                onChange={(e) => handleDobManualChange(e.target.value)}
                placeholder="DD/MM/YYYY"
                aria-label="Date of Birth DD/MM/YYYY"
                className="h-11 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-mono text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500">
              Pick a date or type directly in <code className="font-mono">DD/MM/YYYY</code>
            </p>
          </div>

          {/* Age as of / Target Date */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-zinc-200">
              Age as of / Circular Cut-off Date
            </label>
            {!mounted ? (
              <div className="h-11 rounded-xl bg-slate-100 dark:bg-zinc-800 animate-pulse" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={effectiveTargetIso}
                  onChange={(e) => handleTargetPickerChange(e.target.value)}
                  aria-label="Target Date Picker"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={effectiveTargetManual}
                  onChange={(e) => handleTargetManualChange(e.target.value)}
                  placeholder="DD/MM/YYYY"
                  aria-label="Target Date DD/MM/YYYY"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-mono text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => applyTargetPreset('today')}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-700 dark:text-zinc-300 transition cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => applyTargetPreset('first_of_month')}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-700 dark:text-zinc-300 transition cursor-pointer"
              >
                1st of Current Month
              </button>
              <button
                type="button"
                onClick={() => applyTargetPreset('end_of_month')}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-700 dark:text-zinc-300 transition cursor-pointer"
              >
                Last Day of Month
              </button>
            </div>
          </div>
        </div>

        {/* Max Age Limit Check Controls */}
        <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enableLimitCheck}
              onChange={(e) => setEnableLimitCheck(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
            <span>Max Age Limit Check (Job Eligibility)</span>
          </label>

          {enableLimitCheck && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { label: '30 yrs (General)', value: 30 },
                  { label: '32 yrs (Quota / FF)', value: 32 },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setMaxAgeYears(preset.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    maxAgeYears === preset.value
                      ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent'
                      : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                <span>Custom:</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={maxAgeYears}
                  onChange={(e) => setMaxAgeYears(Math.max(1, Number(e.target.value) || 30))}
                  aria-label="Custom maximum age in years"
                  className="w-16 h-8 px-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-medium text-slate-900 dark:text-zinc-100 text-center"
                />
                <span>yrs</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Results Section */}
      {!mounted || !result ? (
        <div className="h-56 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 animate-pulse" />
      ) : !result.isValid ? (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 p-5 text-sm text-rose-700 dark:text-rose-300">
          {result.errorMessage}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Primary Exact Age Card */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Exact Age Result
                </h2>
              </div>

              <button
                type="button"
                onClick={handleCopyResult}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Result</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  { label: 'Years', value: result.age.years },
                  { label: 'Months', value: result.age.months },
                  { label: 'Days', value: result.age.days },
                ] as const
              ).map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 p-4 text-center"
                >
                  <div className="text-3xl sm:text-4xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {unit.value}
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400 mt-1">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Eligibility Banner */}
            {result.eligibility && (
              <div
                className={`rounded-xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
                  result.eligibility.isEligible
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {result.eligibility.isEligible ? (
                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-semibold">
                      {result.eligibility.isEligible
                        ? `Eligible (Within ${result.eligibility.maxAgeYears} Years Limit)`
                        : `Over Age Limit (Exceeds ${result.eligibility.maxAgeYears} Years)`}
                    </div>
                    <div className="text-xs opacity-85">
                      {result.eligibility.isEligible
                        ? `${result.eligibility.differenceBreakdown.years}y ${result.eligibility.differenceBreakdown.months}m ${result.eligibility.differenceBreakdown.days}d (${result.eligibility.differenceDays.toLocaleString()} days) remaining before limit`
                        : `Over-age by ${result.eligibility.differenceBreakdown.years}y ${result.eligibility.differenceBreakdown.months}m ${result.eligibility.differenceBreakdown.days}d (${result.eligibility.differenceDays.toLocaleString()} days)`}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                    result.eligibility.isEligible
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {result.eligibility.isEligible ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Eligible</span>
                    </>
                  ) : (
                    <span>Ineligible</span>
                  )}
                </span>
              </div>
            )}
          </section>

          {/* Equivalents & Birthday Metadata */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-3">
                Total Duration Equivalents
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">Total Months</div>
                  <div className="text-base font-semibold tabular-nums mt-0.5">
                    {result.totalMonths.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">Total Weeks</div>
                  <div className="text-base font-semibold tabular-nums mt-0.5">
                    {result.totalWeeks.toLocaleString()}
                    <span className="text-xs font-normal text-slate-400">
                      {' '}
                      +{result.remainingWeekDays}d
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">Total Days</div>
                  <div className="text-base font-semibold tabular-nums mt-0.5">
                    {result.totalDays.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">Total Hours</div>
                  <div className="text-base font-semibold tabular-nums mt-0.5">
                    {result.totalHours.toLocaleString()}
                  </div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cake className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                    Birth & Next Birthday
                  </h3>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium">
                  Born on {result.bornWeekday}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    Next Birthday ({result.nextBirthdayDateFormatted})
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
                    Turning {result.upcomingAge}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {result.nextBirthdayDays}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">days left</div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
