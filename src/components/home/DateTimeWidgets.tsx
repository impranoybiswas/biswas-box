"use client";

import { getWestBengalBengaliDate } from "@/utils/bengaliCalendar";
import { useLiveClockMs } from "@/hooks/useClientStorage";

export function DateTimeWidgets() {
  const clockMs = useLiveClockMs();

  if (clockMs === null) {
    return (
      <div className="py-4 flex flex-col items-center justify-center gap-2">
        <div className="h-5 w-28 rounded-full bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
        <div className="h-9 w-64 rounded-xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
        <div className="h-4 w-44 rounded-lg bg-slate-200/60 dark:bg-zinc-800/60 animate-pulse" />
      </div>
    );
  }

  const now = new Date(clockMs);
  const bengali = getWestBengalBengaliDate(now);

  return (
    <section className="py-2 sm:py-4 text-center select-none">

      <h1 className="mt-2.5 text-3xl sm:text-4xl font-bold text-slate-900 dark:text-zinc-50">
        {bengali.formattedBangla} বাংলা
      </h1>

      <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400">
        {bengali.weekdayBangla}
        <span className="mx-2 text-slate-300 dark:text-zinc-700">•</span>
        {bengali.seasonBangla}কাল
        <span className="mx-2 text-slate-300 dark:text-zinc-700">•</span>
        {bengali.seasonEnglish}
      </p>
    </section>
  );
}
