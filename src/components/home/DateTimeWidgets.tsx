"use client";

import { Calendar } from "lucide-react";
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
      <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-700 dark:text-emerald-300">
        <Calendar className="w-3 h-3" />
        <span>আজকের বাংলা তারিখ</span>
      </div>

      <h1 className="mt-2.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
        {bengali.formattedBangla} বাংলা
      </h1>

      <p className="mt-1.5 text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400">
        {bengali.weekdayBangla}
        <span className="mx-2 text-slate-300 dark:text-zinc-700">•</span>
        {bengali.seasonBangla}কাল ({bengali.seasonEnglish})
      </p>
    </section>
  );
}
