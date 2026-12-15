'use client';

import React, { useState } from 'react';
import { CalendarDays, Clock, Sparkles } from 'lucide-react';
import { getWestBengalBengaliDate } from '@/utils/bengaliCalendar';
import { useLiveClockMs } from '@/hooks/useClientStorage';

export function DateTimeWidgets() {
  const clockMs = useLiveClockMs();
  const [use24Hour, setUse24Hour] = useState(false);

  if (clockMs === null) {
    return (
      <div className="h-28 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 animate-pulse" />
    );
  }

  const now = new Date(clockMs);
  const bengali = getWestBengalBengaliDate(now);
  const gregorianText = now.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeText = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: !use24Hour,
  });

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-linear-to-br from-white via-white to-amber-50/40 dark:from-zinc-900/95 dark:via-zinc-900/90 dark:to-amber-950/15 px-5 py-4 sm:px-6 sm:py-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        {/* Left: West Bengal Panjika Bengali Date */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/12 px-2.5 py-0.5 rounded-full">
              <CalendarDays className="w-3 h-3" />
              <span>West Bengal Panjika</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
              <Sparkles className="w-3 h-3 text-amber-500" />
              Suryasiddhanta · {bengali.rashiNameEnglish} ({bengali.monthLength}d)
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

          <div className="text-xs text-slate-500 dark:text-zinc-400">
            {bengali.weekdayBangla} · {bengali.seasonBangla}কাল ({bengali.seasonEnglish})
          </div>
        </div>

        {/* Right: Live Clock & Gregorian Date */}
        <div className="sm:text-right flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-1.5 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-zinc-800/80 shrink-0">
          <div className="inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-lg sm:text-xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-zinc-100">
              {timeText}
            </span>
            <button
              type="button"
              onClick={() => setUse24Hour((prev) => !prev)}
              className="text-[10px] font-medium px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              {use24Hour ? '24H' : '12H'}
            </button>
          </div>
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            {gregorianText}
          </div>
        </div>
      </div>
    </section>
  );
}
