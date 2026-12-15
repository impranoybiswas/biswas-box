'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Eraser, StickyNote } from 'lucide-react';
import { useLocalStorageState, useMounted } from '@/hooks/useClientStorage';

const SCRATCHPAD_STORAGE_KEY = 'biswas-box-scratchpad-v1';

export function QuickScratchpad() {
  const mounted = useMounted();
  const [note, setNote] = useLocalStorageState<string>(SCRATCHPAD_STORAGE_KEY, '');
  const [saveState, setSaveState] = useState<'idle' | 'saved'>('idle');
  const [copied, setCopied] = useState(false);

  const handleChange = (value: string) => {
    setNote(value);
    setSaveState('saved');
  };

  useEffect(() => {
    if (saveState !== 'saved') return;
    const t = setTimeout(() => setSaveState('idle'), 1500);
    return () => clearTimeout(t);
  }, [saveState, note]);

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
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <StickyNote className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
              Quick Scratchpad
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Auto-saved locally in your browser
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {saveState === 'saved' && (
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
              Saved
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

      {!mounted ? (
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
        <span>{mounted ? `${note.length} characters` : 'Loading...'}</span>
        <span>Stored on device</span>
      </div>
    </section>
  );
}
