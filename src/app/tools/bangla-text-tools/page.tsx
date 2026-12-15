'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  FileText,
  Hash,
  RotateCcw,
  Sparkles,
  Undo2,
  WrapText,
} from 'lucide-react';
import {
  analyzeBanglaText,
  cleanExtraSpaces,
  convertDariToPeriods,
  convertDigitsToBangla,
  convertDigitsToEnglish,
  convertPeriodsToDari,
  fixLineBreaks,
} from '@/utils/banglaTextUtils';

const SAMPLE_BANGLA_TEXT = `বাংলাদেশ   দক্ষিণ এশিয়ার একটি  উন্নয়নশীল দেশ.  
২০২৬ সালের  ডিসেম্বর মাসে ডিজিটাল সেবা 100% সহজতর হয়েছে.

এখানে বাড়তি   স্পেস এবং ভাঙা লাইন
সহজেই পরিষ্কার করা যায়।`;

export default function BanglaTextToolsPage() {
  const [text, setText] = useState('');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [originalSnapshot, setOriginalSnapshot] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => analyzeBanglaText(text), [text]);

  const applyTransform = (fn: (input: string) => string) => {
    const transformed = fn(text);
    if (transformed === text) return;
    setUndoStack((prev) => [...prev.slice(-19), text]);
    if (originalSnapshot === null) {
      setOriginalSnapshot(text);
    }
    setText(transformed);
  };

  const handleManualChange = (next: string) => {
    setText(next);
    if (!next) {
      setUndoStack([]);
      setOriginalSnapshot(null);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setText(previous);
  };

  const handleRestoreOriginal = () => {
    if (originalSnapshot === null) return;
    setUndoStack((prev) => [...prev.slice(-19), text]);
    setText(originalSnapshot);
    setOriginalSnapshot(null);
  };

  const handleCopy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClear = () => {
    if (text) {
      setUndoStack((prev) => [...prev.slice(-19), text]);
    }
    setText('');
    setOriginalSnapshot(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              Bangla Word Counter & Text Cleaner
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Unicode Bangla/English word analytics, PDF line-break fixer, digit & punctuation tools
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setUndoStack([]);
            setOriginalSnapshot(SAMPLE_BANGLA_TEXT);
            setText(SAMPLE_BANGLA_TEXT);
          }}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:border-emerald-500/40 transition cursor-pointer"
        >
          Load Sample Text
        </button>
      </div>

      {/* Live Statistics Bar */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {(
          [
            { label: 'Words', value: stats.words.toLocaleString() },
            { label: 'Chars (w/ spaces)', value: stats.charsWithSpaces.toLocaleString() },
            { label: 'Chars (no spaces)', value: stats.charsWithoutSpaces.toLocaleString() },
            { label: 'Sentences (। / .)', value: stats.sentences.toLocaleString() },
            { label: 'Paragraphs', value: stats.paragraphs.toLocaleString() },
            { label: 'Reading Time', value: stats.readingTimeLabel },
          ] as const
        ).map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-4 py-3 shadow-xs"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              {item.label}
            </div>
            <div className="text-xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100 mt-0.5">
              {item.value}
            </div>
          </div>
        ))}
      </section>

      {/* Main Editor + Action Toolbar */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs space-y-4">
        {/* One-Click Cleanup & Conversion Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyTransform(cleanExtraSpaces)}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Clean Extra Spaces</span>
            </button>

            <button
              type="button"
              onClick={() => applyTransform(fixLineBreaks)}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <WrapText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Fix Line Breaks</span>
            </button>

            <button
              type="button"
              onClick={() => applyTransform(convertDigitsToBangla)}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Hash className="w-3.5 h-3.5 text-indigo-500" />
              <span>0-9 → ০-৯</span>
            </button>

            <button
              type="button"
              onClick={() => applyTransform(convertDigitsToEnglish)}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Hash className="w-3.5 h-3.5 text-amber-500" />
              <span>০-৯ → 0-9</span>
            </button>

            <button
              type="button"
              onClick={() => applyTransform(convertPeriodsToDari)}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Period (.) → Dari (।)</span>
            </button>

            <button
              type="button"
              onClick={() => applyTransform(convertDariToPeriods)}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Dari (।) → Period (.)</span>
            </button>
          </div>

          {/* History / Copy / Clear Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="Undo last transformation"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={handleRestoreOriginal}
              disabled={originalSnapshot === null}
              title="Restore original text before cleanup"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Original</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!text}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Text</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={!text}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <textarea
          value={text}
          onChange={(e) => handleManualChange(e.target.value)}
          placeholder="এখানে বাংলা বা ইংরেজি টেক্সট লিখুন অথবা পেস্ট করুন..."
          className="w-full min-h-[340px] p-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/60 text-base text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y leading-relaxed"
        />
      </section>
    </div>
  );
}
