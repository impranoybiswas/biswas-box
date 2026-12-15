"use client";

import React, { useMemo, useState } from "react";
import {
  Cake,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  Check,
  Copy,
} from "lucide-react";
import {
  calculateExactAge,
  getTodayParsedDate,
  parseFlexibleDate,
  toISODateString,
} from "@/utils/ageCalculator";
import { useMounted } from "@/hooks/useClientStorage";

function formatReadableDate(iso: string): string {
  const parsed = parseFlexibleDate(iso);
  if (!parsed) return "";
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  return dt.toLocaleDateString("en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AgeCalculatorPage() {
  const mounted = useMounted();

  const [dobIso, setDobIso] = useState("1996-11-01");
  // null means "use today's date" (computed client-side after mount)
  const [targetOverrideIso, setTargetOverrideIso] = useState<string | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  const todayParsed = mounted ? getTodayParsedDate() : null;
  const todayIso = todayParsed ? toISODateString(todayParsed) : "";
  const effectiveTargetIso = targetOverrideIso ?? todayIso;

  const applyTargetPreset = (
    preset: "today" | "first_of_month" | "end_of_month",
  ) => {
    if (!todayParsed) return;
    if (preset === "today") {
      setTargetOverrideIso(null);
      return;
    }
    if (preset === "first_of_month") {
      setTargetOverrideIso(
        toISODateString({
          year: todayParsed.year,
          month: todayParsed.month,
          day: 1,
        }),
      );
      return;
    }
    const lastDay = new Date(
      Date.UTC(todayParsed.year, todayParsed.month, 0),
    ).getUTCDate();
    setTargetOverrideIso(
      toISODateString({
        year: todayParsed.year,
        month: todayParsed.month,
        day: lastDay,
      }),
    );
  };

  const result = useMemo(() => {
    if (!mounted || !effectiveTargetIso) return null;
    return calculateExactAge(dobIso, effectiveTargetIso);
  }, [mounted, dobIso, effectiveTargetIso]);

  const handleCopyResult = async () => {
    if (!result?.isValid) return;
    await navigator.clipboard.writeText(result.formattedAge);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const dobReadable = formatReadableDate(dobIso);
  const targetReadable = effectiveTargetIso
    ? formatReadableDate(effectiveTargetIso)
    : "";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20 shrink-0">
          <CalendarClock className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
            Age Calculator
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
            Precision calendar age &amp; date-difference calculator
          </p>
        </div>
      </div>

      {/* Inputs Card */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
          {/* Date of Birth */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="dob-date-picker"
                className="text-sm font-medium text-slate-700 dark:text-zinc-200"
              >
                Date of Birth
              </label>
              {dobReadable && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  {dobReadable}
                </span>
              )}
            </div>
            <input
              id="dob-date-picker"
              type="date"
              value={dobIso}
              onChange={(e) => setDobIso(e.target.value)}
              className="w-full h-12 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-medium text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition cursor-pointer"
            />
          </div>

          {/* Age as of / Target Date */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="target-date-picker"
                className="text-sm font-medium text-slate-700 dark:text-zinc-200"
              >
                Age as of Date
              </label>
              {targetReadable && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  {targetReadable}
                </span>
              )}
            </div>

            {!mounted ? (
              <div className="h-12 rounded-xl bg-slate-100 dark:bg-zinc-800 animate-pulse" />
            ) : (
              <input
                id="target-date-picker"
                type="date"
                value={effectiveTargetIso}
                onChange={(e) => setTargetOverrideIso(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-medium text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition cursor-pointer"
              />
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => applyTargetPreset("today")}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                  targetOverrideIso === null
                    ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    : "border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-slate-600 dark:text-zinc-300"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => applyTargetPreset("first_of_month")}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-600 dark:text-zinc-300 transition cursor-pointer"
              >
                1st of Month
              </button>
              <button
                type="button"
                onClick={() => applyTargetPreset("end_of_month")}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-600 dark:text-zinc-300 transition cursor-pointer"
              >
                Last Day of Month
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results Section */}
      {!mounted || !result ? (
        <div className="space-y-4">
          <div className="h-44 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 animate-pulse" />
          <div className="h-36 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 animate-pulse" />
        </div>
      ) : !result.isValid ? (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 p-5 text-sm text-rose-700 dark:text-rose-300">
          {result.errorMessage}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Primary Exact Age Card */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-4">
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
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Copied!
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Result</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {(
                [
                  { label: "Years", value: result.age.years },
                  { label: "Months", value: result.age.months },
                  { label: "Days", value: result.age.days },
                ] as const
              ).map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-linear-to-b from-slate-50/90 to-white dark:from-zinc-950/70 dark:to-zinc-900/40 p-4 sm:p-5 text-center"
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
          </section>

          {/* Equivalents & Birthday Metadata */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs flex flex-col justify-between">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-3">
                Total Duration Equivalents
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Months
                  </div>
                  <div className="text-base sm:text-lg font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-zinc-100">
                    {result.totalMonths.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Weeks
                  </div>
                  <div className="text-base sm:text-lg font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-zinc-100">
                    {result.totalWeeks.toLocaleString()}
                    <span className="text-xs font-normal text-slate-400">
                      {" "}
                      +{result.remainingWeekDays}d
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Days
                  </div>
                  <div className="text-base sm:text-lg font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-zinc-100">
                    {result.totalDays.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Hours
                  </div>
                  <div className="text-base sm:text-lg font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-zinc-100">
                    {result.totalHours.toLocaleString()}
                  </div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cake className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                    Birthday Details
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium">
                  <Calendar className="w-3 h-3" />
                  <span>{result.bornWeekday}</span>
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    Next Birthday · {result.nextBirthdayDateFormatted}
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
                    Turning {result.upcomingAge}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 leading-none">
                    {result.nextBirthdayDays}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                    days left
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
