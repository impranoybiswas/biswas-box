'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  FileUp,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { ToolCard } from '@/components/ui/ToolUI';
import {
  convertTextCase,
  deduplicateLines,
  getSelectionPosition,
  inspectTextStats,
  removeEmptyLines,
  sortTextLines,
  trimLinesWhitespace,
  type CaseConversionMode,
  type LineSortMode,
  type SelectionPosition,
} from '@/utils/caseConverter';

const CASE_BUTTONS: Array<{ mode: CaseConversionMode; label: string }> = [
  { mode: 'original', label: 'Original text' },
  { mode: 'sentence', label: 'Sentence case' },
  { mode: 'lower', label: 'lower case' },
  { mode: 'upper', label: 'UPPER CASE' },
  { mode: 'title', label: 'Title Case' },
  { mode: 'camel', label: 'camelCase' },
  { mode: 'pascal', label: 'PascalCase' },
  { mode: 'snake', label: 'snake_case' },
  { mode: 'constant', label: 'CONSTANT_CASE' },
  { mode: 'kebab', label: 'kebab-case' },
  { mode: 'cobol', label: 'COBOL-CASE' },
  { mode: 'train', label: 'Train-Case' },
  { mode: 'alternating', label: 'aLtErNaTiNg cAsE' },
  { mode: 'inverse', label: 'InVeRsE CaSe' },
];

const SORT_BUTTONS: Array<{ mode: LineSortMode; label: string }> = [
  { mode: 'alpha-asc', label: 'Alphabetize' },
  { mode: 'alpha-desc', label: 'Reverse alphabetize' },
  { mode: 'last-word-asc', label: 'Alphabetize by last word' },
  { mode: 'last-word-desc', label: 'Reverse alphabetize by last word' },
  { mode: 'reverse', label: 'Reverse' },
  { mode: 'randomize', label: 'Randomize' },
];

const DEFAULT_SAMPLE_TEXT = `Welcome to Biswas Box Case Converter!
user_profile_settings
calculateTotalMonthlyRevenue
hello-world-kebab-case`;

export function CaseConverterTab() {
  const [text, setText] = useState(DEFAULT_SAMPLE_TEXT);
  const [originalText, setOriginalText] = useState(DEFAULT_SAMPLE_TEXT);
  const [activeMode, setActiveMode] = useState<CaseConversionMode>('original');
  const [selection, setSelection] = useState<SelectionPosition>({
    line: 1,
    column: 1,
    position: 0,
  });
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => inspectTextStats(text), [text]);

  const updateCursorFromElement = (el: HTMLTextAreaElement | null, currentText: string) => {
    if (!el) return;
    setSelection(getSelectionPosition(currentText, el.selectionStart ?? 0));
  };

  const handleUserTextChange = (next: string) => {
    setText(next);
    setOriginalText(next);
    setActiveMode('original');
    updateCursorFromElement(textareaRef.current, next);
  };

  const handleCaseConvert = (mode: CaseConversionMode) => {
    const converted = convertTextCase(text, mode, originalText);
    setText(converted);
    setActiveMode(mode);
    setSelection(getSelectionPosition(converted, 0));
  };

  const handleSortLines = (mode: LineSortMode) => {
    const sorted = sortTextLines(text, mode);
    setText(sorted);
    setOriginalText(sorted);
    setActiveMode('original');
  };

  const handleCleanup = (kind: 'trim' | 'remove-empty' | 'dedupe') => {
    const next =
      kind === 'trim'
        ? trimLinesWhitespace(text)
        : kind === 'remove-empty'
          ? removeEmptyLines(text)
          : deduplicateLines(text);
    setText(next);
    setOriginalText(next);
    setActiveMode('original');
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip !== undefined) {
        handleUserTextChange(clip);
      }
    } catch {
      textareaRef.current?.focus();
    }
  };

  const handleOpenFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const content = await file.text();
    handleUserTextChange(content);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClear = () => {
    handleUserTextChange('');
    setSelection({ line: 1, column: 1, position: 0 });
    textareaRef.current?.focus();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: Controls & String Editor */}
      <div className="lg:col-span-8 space-y-4">
        {/* Case Conversion Buttons */}
        <ToolCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Convert
            </h2>
            {activeMode !== 'original' && (
              <button
                type="button"
                onClick={() => handleCaseConvert('original')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore Original</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CASE_BUTTONS.map((btn) => {
              const isActive = activeMode === btn.mode;
              return (
                <button
                  key={btn.mode}
                  type="button"
                  onClick={() => handleCaseConvert(btn.mode)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? 'border-emerald-500 bg-emerald-600 text-white shadow-2xs'
                      : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 hover:bg-emerald-50/50 dark:hover:bg-zinc-800'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </ToolCard>

        {/* Line Sorting & Cleanup */}
        <ToolCard className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Sort Lines &amp; Cleanup
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {SORT_BUTTONS.map((btn) => (
              <button
                key={btn.mode}
                type="button"
                onClick={() => handleSortLines(btn.mode)}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 hover:bg-emerald-50/50 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                {btn.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleCleanup('trim')}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:border-emerald-400/70 transition cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Trim Whitespace</span>
            </button>
            <button
              type="button"
              onClick={() => handleCleanup('remove-empty')}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:border-emerald-400/70 transition cursor-pointer"
            >
              <span>Remove Empty Lines</span>
            </button>
            <button
              type="button"
              onClick={() => handleCleanup('dedupe')}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:border-emerald-400/70 transition cursor-pointer"
            >
              <span>Deduplicate Lines</span>
            </button>
          </div>
        </ToolCard>

        {/* Main String Editor */}
        <ToolCard className="p-0 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              String Editor
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.tsv,.json,.js,.ts,.tsx,.py,.css,.html,.xml,.log"
                className="hidden"
                onChange={(e) => void handleOpenFile(e.target.files)}
              />

              <button
                type="button"
                onClick={() => void handlePaste()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 transition cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Open File</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!text}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-45 transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={!text}
                aria-label="Clear text"
                title="Clear text"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5 text-slate-500 hover:text-rose-600 hover:border-rose-300 dark:hover:text-rose-400 disabled:opacity-45 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            rows={15}
            value={text}
            onChange={(e) => handleUserTextChange(e.target.value)}
            onSelect={(e) => updateCursorFromElement(e.currentTarget, text)}
            onClick={(e) => updateCursorFromElement(e.currentTarget, text)}
            onKeyUp={(e) => updateCursorFromElement(e.currentTarget, text)}
            placeholder="Type, paste, or open a text file to convert case and inspect..."
            className="w-full resize-y bg-white dark:bg-zinc-900/90 p-4 font-mono text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none"
          />
        </ToolCard>
      </div>

      {/* Right Column: Live Inspector */}
      <div className="lg:col-span-4 space-y-4">
        {/* Selection */}
        <ToolCard className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Selection
          </h2>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2">
              <div className="text-[11px] text-slate-400 dark:text-zinc-500">Line</div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100">
                {selection.line}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2">
              <div className="text-[11px] text-slate-400 dark:text-zinc-500">Column</div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100">
                {selection.column}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2">
              <div className="text-[11px] text-slate-400 dark:text-zinc-500">Position</div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100">
                {selection.position}
              </div>
            </div>
          </div>
        </ToolCard>

        {/* Statistics */}
        <ToolCard className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Statistics
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Characters', value: stats.characters },
              { label: 'Words', value: stats.words },
              { label: 'Lines', value: stats.lines },
              { label: 'Sentences', value: stats.sentences },
              { label: 'Paragraphs', value: stats.paragraphs },
              { label: 'Bytes (UTF-8)', value: stats.bytes },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2"
              >
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  {item.label}
                </span>
                <span className="font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100">
                  {item.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </ToolCard>

        {/* Word Distribution */}
        <ToolCard className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Word Distribution
          </h2>
          <div className="max-h-44 overflow-y-auto pr-1 space-y-1">
            {stats.wordDistribution.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-zinc-500 italic py-2">
                No words to analyze.
              </p>
            ) : (
              stats.wordDistribution.map((entry) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between rounded-lg bg-slate-50/80 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-mono text-slate-700 dark:text-zinc-200 truncate mr-2">
                    {entry.key}
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {entry.count}
                  </span>
                </div>
              ))
            )}
          </div>
        </ToolCard>

        {/* Character Distribution */}
        <ToolCard className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Character Distribution
          </h2>
          <div className="max-h-44 overflow-y-auto pr-1 space-y-1">
            {stats.charDistribution.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-zinc-500 italic py-2">
                No characters to analyze.
              </p>
            ) : (
              stats.charDistribution.map((entry) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between rounded-lg bg-slate-50/80 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-mono text-slate-700 dark:text-zinc-200 truncate mr-2">
                    {entry.key}
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {entry.count}
                  </span>
                </div>
              ))
            )}
          </div>
        </ToolCard>
      </div>
    </div>
  );
}
