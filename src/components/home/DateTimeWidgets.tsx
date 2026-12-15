"use client";
import { getWestBengalBengaliDate } from "@/utils/bengaliCalendar";
import { useLiveClockMs } from "@/hooks/useClientStorage";

export function DateTimeWidgets() {
  const clockMs = useLiveClockMs();

  if (clockMs === null) {
    return (
      <div className="h-28 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 animate-pulse" />
    );
  }

  const now = new Date(clockMs);
  const bengali = getWestBengalBengaliDate(now);

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-linear-to-br from-white via-white to-amber-50/40 dark:from-zinc-900/95 dark:via-zinc-900/90 dark:to-amber-950/15 px-5 py-4 md:py-6 shadow-xs">
      <div className="space-y-1 text-center">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
          {bengali.formattedBangla} বাংলা
        </h1>

        <div className="text-xs text-slate-500 dark:text-zinc-400">
          {bengali.weekdayBangla} · {bengali.seasonBangla}কাল (
          {bengali.seasonEnglish})
        </div>
      </div>
    </section>
  );
}
