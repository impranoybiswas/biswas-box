"use client";

import React from "react";
import { CalendarDays, Sparkles } from "lucide-react";
import { getWestBengalBengaliDate } from "@/utils/bengaliCalendar";
import { useMounted } from "@/hooks/useClientStorage";

export function DateTimeWidgets() {
  const mounted = useMounted();

  if (!mounted) {
    return (
      <div className="h-24 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 animate-pulse" />
    );
  }

  const now = new Date();
  const bengali = getWestBengalBengaliDate(now);
  const gregorianText = now.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-linear-to-br from-white via-white to-amber-50/40 dark:from-zinc-900/95 dark:via-zinc-900/90 dark:to-amber-950/15 px-5 py-4 sm:px-6 sm:py-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/12 px-2.5 py-0.5 rounded-full">
              <CalendarDays className="w-3 h-3" />
              <span>West Bengal Panjika</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
              <Sparkles className="w-3 h-3 text-amber-500" />
              Suryasiddhanta · {bengali.rashiNameEnglish} ({bengali.monthLength}
              d)
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 pt-0.5">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
              {bengali.formattedBangla}
            </h1>
            <span className="text-sm font-medium text-slate-500 dark:text-zinc-400">
              {bengali.formattedEnglish}
            </span>
          </div>
        </div>

        <div className="sm:text-right flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-zinc-800/80">
          <div className="text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-200">
            {bengali.weekdayBangla} · {bengali.seasonBangla}কাল
          </div>
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            {gregorianText}
          </div>
        </div>
      </div>
    </section>
  );
}
