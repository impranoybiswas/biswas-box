'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownUp,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Minimize2,
  Sparkles,
} from 'lucide-react';
import {
  escapeJsonString,
  type JsonIndentOption,
  processJsonText,
  unescapeJsonString,
} from '@/utils/devTools';

const SAMPLE_JSON = `{
  "app": "Biswas Box",
  "version": "2.0.0",
  "location": {
    "country": "Bangladesh",
    "city": "Dhaka",
    "greeting": "স্বাগতম"
  },
  "features": ["JSON Formatter", "Base64 UTF-8", "JWT Decoder", "Regex & CSPRNG"],
  "active": true
}`;

export function JsonToolkitTab() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [outputMode, setOutputMode] = useState<'pretty' | 'minify'>('pretty');
  const [indent, setIndent] = useState<JsonIndentOption>('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [stringTransformOutput, setStringTransformOutput] = useState<string | null>(null);
  const [stringTransformError, setStringTransformError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const validation = useMemo(
    () => processJsonText(input, { mode: outputMode, indent, sortKeys }),
    [input, outputMode, indent, sortKeys]
  );

  const displayedOutput =
    stringTransformOutput !== null ? stringTransformOutput : validation.output;

  const handleInputChange = (val: string) => {
    setInput(val);
    setStringTransformOutput(null);
    setStringTransformError(null);
  };

  const handleEscape = () => {
    setStringTransformError(null);
    setStringTransformOutput(escapeJsonString(input));
  };

  const handleUnescape = () => {
    const res = unescapeJsonString(input);
    if (!res.ok) {
      setStringTransformError(res.error ?? 'Failed to unescape string.');
      return;
    }
    setStringTransformError(null);
    setStringTransformOutput(res.output);
  };

  const handleCopy = async () => {
    if (!displayedOutput) return;
    await navigator.clipboard.writeText(displayedOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadJson = () => {
    if (!displayedOutput) return;
    const blob = new Blob([displayedOutput], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'formatted.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStringTransformOutput(null);
              setStringTransformError(null);
              setOutputMode('pretty');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              outputMode === 'pretty' && stringTransformOutput === null
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-slate-700 dark:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Prettify</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStringTransformOutput(null);
              setStringTransformError(null);
              setOutputMode('minify');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              outputMode === 'minify' && stringTransformOutput === null
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-slate-700 dark:text-zinc-200'
            }`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Minify</span>
          </button>

          <select
            value={indent}
            onChange={(e) => {
              setStringTransformOutput(null);
              setIndent(e.target.value as JsonIndentOption);
            }}
            aria-label="JSON Indentation"
            className="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200"
          >
            <option value="2">2 Spaces</option>
            <option value="4">4 Spaces</option>
            <option value="tab">Tab</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setStringTransformOutput(null);
              setSortKeys((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              sortKeys
                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-slate-700 dark:text-zinc-200'
            }`}
          >
            <ArrowDownUp className="w-3.5 h-3.5" />
            <span>Sort Keys</span>
          </button>

          <button
            type="button"
            onClick={handleEscape}
            disabled={!input}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer"
          >
            Escape String
          </button>

          <button
            type="button"
            onClick={handleUnescape}
            disabled={!input}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 disabled:opacity-40 transition cursor-pointer"
          >
            Unescape String
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleInputChange(SAMPLE_JSON)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            Load Sample
          </button>

          <button
            type="button"
            onClick={() => handleInputChange('')}
            disabled={!input}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 disabled:opacity-40 transition cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </section>

      {/* Split Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Input JSON */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs flex flex-col space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Braces className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                JSON Input
              </h2>
            </div>

            {input.trim() && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                  validation.isValid
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                }`}
              >
                {validation.isValid ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Valid JSON</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" />
                    <span>Invalid JSON</span>
                  </>
                )}
              </span>
            )}
          </div>

          <textarea
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            spellCheck={false}
            placeholder='{"key": "value"}'
            className="w-full h-80 sm:h-96 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 font-mono text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y leading-relaxed"
          />

          {!validation.isValid && input.trim() && stringTransformOutput === null && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
              <div className="font-semibold">
                Syntax Error
                {validation.line ? ` (Line ${validation.line}, Col ${validation.column})` : ''}
              </div>
              <div className="font-mono mt-0.5 break-all">{validation.errorMessage}</div>
            </div>
          )}

          {stringTransformError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
              {stringTransformError}
            </div>
          )}
        </section>

        {/* Right: Formatted Output */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs flex flex-col space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {stringTransformOutput !== null ? 'String Transform Output' : 'Formatted Output'}
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!displayedOutput}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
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
                onClick={handleDownloadJson}
                disabled={!displayedOutput}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-40 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.json</span>
              </button>
            </div>
          </div>

          <textarea
            readOnly
            value={displayedOutput}
            spellCheck={false}
            placeholder="Formatted JSON output will appear here..."
            className="w-full h-80 sm:h-96 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/60 font-mono text-xs sm:text-sm text-slate-900 dark:text-zinc-100 focus:outline-none resize-y leading-relaxed"
          />

          <div className="text-[11px] text-slate-400 dark:text-zinc-500 flex items-center justify-between">
            <span>{displayedOutput.length.toLocaleString()} characters</span>
            <span>{displayedOutput ? `${displayedOutput.split('\n').length} lines` : '0 lines'}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
