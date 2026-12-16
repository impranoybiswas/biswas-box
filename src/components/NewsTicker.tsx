'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { NewsApiResponse, NewsHeadlineItem } from '@/types/news';

async function fetchHeadlinesFromApi(
  forceRefresh: boolean
): Promise<NewsHeadlineItem[] | null> {
  const endpoint = forceRefresh ? '/api/news?refresh=1' : '/api/news';
  const res = await fetch(endpoint, {
    cache: forceRefresh ? 'no-store' : 'default',
  });
  if (!res.ok) return null;

  const data = (await res.json()) as NewsApiResponse;
  return Array.isArray(data.items) ? data.items : null;
}

function TickerTrack({
  items,
  ariaHidden = false,
}: {
  items: NewsHeadlineItem[];
  ariaHidden?: boolean;
}) {
  return (
    <div
      className="flex shrink-0 items-center gap-6 pr-6"
      aria-hidden={ariaHidden || undefined}
    >
      {items.map((item, index) => (
        <a
          key={`${ariaHidden ? 'dup' : 'main'}-${item.id}-${index}`}
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={ariaHidden ? -1 : undefined}
          className="group/item inline-flex items-center gap-2 whitespace-nowrap py-0.5 text-xs sm:text-[13px] focus:outline-none"
        >
          <span
            className="w-1.5 h-1.5 rounded-full bg-emerald-500/80 shrink-0"
            aria-hidden="true"
          />
          <span className="font-medium text-slate-700 dark:text-zinc-200 group-hover/item:text-emerald-600 dark:group-hover/item:text-emerald-400 transition-colors">
            {item.title}
          </span>
          <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            - {item.source}
          </span>
          {item.formattedTime && (
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">
              {item.formattedTime}
            </span>
          )}
        </a>
      ))}
    </div>
  );
}

export function NewsTicker() {
  const [items, setItems] = useState<NewsHeadlineItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchHeadlinesFromApi(false)
      .then((fetched) => {
        if (!cancelled && fetched) {
          setItems(fetched);
        }
      })
      .catch(() => {
        // Hide ticker gracefully on offline or upstream errors
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const fetched = await fetchHeadlinesFromApi(true);
      if (fetched && fetched.length > 0) {
        setItems(fetched);
      }
    } catch {
      // Keep existing headlines if manual refresh fails
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading) {
    return (
      <div
        className="h-10.5 rounded-full border border-slate-200/75 dark:border-zinc-800/75 bg-white/75 dark:bg-zinc-900/65 px-3 flex items-center gap-3 animate-pulse"
        aria-label="Loading live news headlines"
      >
        <div className="h-6 w-16 rounded-full bg-slate-200/80 dark:bg-zinc-800/80 shrink-0" />
        <div className="h-3.5 flex-1 rounded-full bg-slate-200/70 dark:bg-zinc-800/70" />
        <div className="h-6 w-6 rounded-full bg-slate-200/80 dark:bg-zinc-800/80 shrink-0" />
      </div>
    );
  }

  if (items.length === 0) {
    return null;
  }

  const durationSeconds = Math.max(300, items.length * 7);

  return (
    <section
      aria-label="বাংলাদেশ লাইভ সংবাদ শিরোনাম"
      className="group/ticker relative flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-900/85 px-2 py-1.5 shadow-xs backdrop-blur-sm"
    >
      {/* Left Live Badge */}
      <div className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 select-none">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
        <span>সংবাদ</span>
      </div>

      {/* Marquee Track Viewport */}
      <div className="relative flex-1 min-w-0 overflow-hidden mask-[linear-gradient(to_right,transparent,black_18px,black_calc(100%-18px),transparent)]">
        <div
          className="flex w-max items-center animate-biswas-marquee group-hover/ticker:[animation-play-state:paused] group-focus-within/ticker:[animation-play-state:paused]"
          style={{ animationDuration: `${durationSeconds}s` }}
        >
          <TickerTrack items={items} />
          <TickerTrack items={items} ariaHidden />
        </div>
      </div>

      {/* Right Manual Refresh Button */}
      <button
        type="button"
        onClick={handleRefresh}
        disabled={isRefreshing}
        title="শিরোনাম রিফ্রেশ করুন"
        aria-label="Refresh news headlines"
        className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-60"
      >
        <RefreshCw
          className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-500' : ''}`}
        />
      </button>
    </section>
  );
}
