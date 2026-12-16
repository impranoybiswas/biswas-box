'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveClockMs } from '@/hooks/useClientStorage';
import {
  getDhakaDayKey,
  getObservancesForDayKey,
  type ObservanceCategory,
} from '@/utils/observancesData';

const CATEGORY_STYLES: Record<
  ObservanceCategory,
  {
    container: string;
    label: string;
    dotActive: string;
    dotIdle: string;
    counter: string;
  }
> = {
  national: {
    container:
      'border-emerald-500/30 bg-emerald-500/8 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100',
    label: 'text-emerald-700 dark:text-emerald-300',
    dotActive: 'bg-rose-500 dark:bg-emerald-400',
    dotIdle: 'bg-emerald-500/30 hover:bg-emerald-500/55',
    counter:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  },
  cultural: {
    container:
      'border-amber-500/30 bg-amber-500/10 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100',
    label: 'text-amber-700 dark:text-amber-300',
    dotActive: 'bg-amber-600 dark:bg-amber-400',
    dotIdle: 'bg-amber-500/30 hover:bg-amber-500/55',
    counter:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
  },
  international: {
    container:
      'border-sky-500/30 bg-sky-500/10 dark:bg-sky-950/30 text-slate-900 dark:text-sky-100',
    label: 'text-sky-700 dark:text-sky-300',
    dotActive: 'bg-sky-600 dark:bg-sky-400',
    dotIdle: 'bg-sky-500/30 hover:bg-sky-500/55',
    counter:
      'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20',
  },
};

const ROTATION_INTERVAL_MS = 4000;
const FADE_DURATION_MS = 240;

export function TodayObservance() {
  const clockMs = useLiveClockMs();
  const dhakaDayKey = clockMs !== null ? getDhakaDayKey(clockMs) : null;

  const observances = useMemo(() => {
    if (!dhakaDayKey) return [];
    return getObservancesForDayKey(dhakaDayKey);
  }, [dhakaDayKey]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isFading, setIsFading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (observances.length <= 1 || isPaused) return;

    const timer = setTimeout(() => {
      setIsFading(true);
      fadeTimerRef.current = setTimeout(() => {
        setActiveIndex((prev) => (prev + 1) % observances.length);
        setIsFading(false);
      }, FADE_DURATION_MS);
    }, ROTATION_INTERVAL_MS);

    return () => {
      clearTimeout(timer);
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, [observances.length, isPaused, activeIndex]);

  if (observances.length === 0) {
    return null;
  }

  const safeIndex = activeIndex % observances.length;
  const current = observances[safeIndex];
  const palette = CATEGORY_STYLES[current.category];

  const handleSelectIndex = (targetIdx: number) => {
    if (targetIdx === safeIndex) return;
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    setIsFading(true);
    fadeTimerRef.current = setTimeout(() => {
      setActiveIndex(targetIdx);
      setIsFading(false);
    }, 150);
  };

  return (
    <div className="flex justify-center">
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
        className={`inline-flex max-w-full items-center gap-2.5 rounded-full border px-3.5 py-1.5 shadow-2xs backdrop-blur-xs transition-colors duration-300 ${palette.container}`}
        role="status"
        aria-live="polite"
      >
        {/* Main Fading Content */}
        <div
          className={`flex items-center gap-2 min-w-0 transition-opacity duration-500 ${
            isFading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <span className="text-sm sm:text-base leading-none shrink-0" aria-hidden="true">
            {current.icon}
          </span>

          <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-[13px]">
            <span className={`font-semibold ${palette.label}`}>
              আজ: {current.titleBn}
            </span>
            <span className="text-slate-400 dark:text-zinc-500 hidden sm:inline">
              •
            </span>
            <span className="text-[11px] sm:text-xs font-medium opacity-80 truncate hidden sm:inline">
              {current.titleEn}
            </span>
          </div>
        </div>

        {/* Multi-Observance Controls */}
        {observances.length > 1 && (
          <div className="flex items-center gap-1.5 pl-1.5 border-l border-current/15 shrink-0">
            <div className="flex items-center gap-1" role="tablist" aria-label="Today's observances">
              {observances.map((item, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={item.titleEn}
                    title={`${item.titleBn} (${item.titleEn})`}
                    onClick={() => handleSelectIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isActive ? `w-3.5 ${palette.dotActive}` : `w-1.5 ${palette.dotIdle}`
                    }`}
                  />
                );
              })}
            </div>
            <span
              className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-full border text-[10px] font-semibold tabular-nums ${palette.counter}`}
            >
              {safeIndex + 1}/{observances.length}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
