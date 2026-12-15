'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Cloud, Copy, Eraser, Loader2, StickyNote } from 'lucide-react';

type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

export function QuickScratchpad() {
  const [note, setNote] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [copied, setCopied] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/scratchpad', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load scratchpad.');
        return (await res.json()) as { content?: string };
      })
      .then((data) => {
        if (!cancelled) {
          setNote(typeof data.content === 'string' ? data.content : '');
          hasLoadedRef.current = true;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSyncStatus('error');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const persistNote = async (content: string) => {
    setSyncStatus('saving');
    try {
      const res = await fetch('/api/scratchpad', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error('Save failed');
      setSyncStatus('saved');
    } catch {
      setSyncStatus('error');
    }
  };

  const handleChange = (value: string) => {
    setNote(value);
    if (!hasLoadedRef.current) return;

    setSyncStatus('saving');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void persistNote(value);
    }, 1000);
  };

  const handleCopy = async () => {
    if (!note) return;
    await navigator.clipboard.writeText(note);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClear = () => {
    handleChange('');
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <StickyNote className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
              Quick Scratchpad
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Auto-saved to your Google Sheet
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {syncStatus === 'saving' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Saving...</span>
            </span>
          )}
          {syncStatus === 'saved' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
              <Cloud className="w-3 h-3" />
              <span>Saved to Sheet</span>
            </span>
          )}
          {syncStatus === 'error' && (
            <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md">
              Sync error
            </span>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={!note}
            title="Copy note"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!note}
            title="Clear note"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-48 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
      ) : (
        <textarea
          value={note}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Jot down quick thoughts, links, numbers, or Bangla/English reminders..."
          className="flex-1 min-h-[180px] w-full p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-amber-50/30 dark:bg-zinc-950/50 text-sm text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500/60 resize-y leading-relaxed"
        />
      )}

      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
        <span>{isLoading ? 'Loading note...' : `${note.length} characters`}</span>
        <span>Synced via Google Sheets</span>
      </div>
    </section>
  );
}
