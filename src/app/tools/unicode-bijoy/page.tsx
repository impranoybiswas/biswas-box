'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowLeft,
  Check,
  Copy,
  Eraser,
  HelpCircle,
  Keyboard,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  convertBijoyToUnicode,
  convertUnicodeToBijoy,
  UNIJOY_VOWEL_COMBINATIONS,
  unijoyKeyMap,
} from '@/utils/banglaConverter';
import { convertAvroPhonetic } from '@/utils/avroPhonetic';

type InputMode = 'english' | 'avro' | 'unijoy';

interface AvroBufferState {
  raw: string;
  startPos: number;
  lastConvertedLength: number;
}

function getTextMetrics(text: string): { chars: number; words: number } {
  const trimmed = text.trim();
  if (!trimmed) return { chars: text.length, words: 0 };
  return {
    chars: text.length,
    words: trimmed.split(/\s+/).length,
  };
}

const SAMPLE_PHRASES = [
  'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।',
  'শিক্ষা, বিজ্ঞান ও প্রযুক্তির উৎকর্ষে বাংলাদেশ।',
  'পৌষ ১৪৩৩ — সূর্যসিদ্ধান্ত ও বৈশিষ্ট্য।',
];

export default function UnicodeBijoyPage() {
  const [unicodeText, setUnicodeText] = useState('');
  const [bijoyText, setBijoyText] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('unijoy');
  const [autoConvert, setAutoConvert] = useState(true);
  const [useSutonnyFont, setUseSutonnyFont] = useState(true);
  const [copiedBox, setCopiedBox] = useState<'unicode' | 'bijoy' | null>(null);
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [avroPreview, setAvroPreview] = useState<{ raw: string; bangla: string } | null>(null);

  const unicodeTextareaRef = useRef<HTMLTextAreaElement>(null);
  const avroBufferRef = useRef<AvroBufferState | null>(null);

  const unicodeMetrics = useMemo(() => getTextMetrics(unicodeText), [unicodeText]);
  const bijoyMetrics = useMemo(() => getTextMetrics(bijoyText), [bijoyText]);

  const resetAvroBuffer = () => {
    avroBufferRef.current = null;
    setAvroPreview(null);
  };

  const applyUnicodeUpdate = (nextUnicode: string) => {
    setUnicodeText(nextUnicode);
    if (autoConvert) {
      setBijoyText(convertUnicodeToBijoy(nextUnicode));
    }
  };

  const applyBijoyUpdate = (nextBijoy: string) => {
    setBijoyText(nextBijoy);
    if (autoConvert) {
      setUnicodeText(convertBijoyToUnicode(nextBijoy));
      resetAvroBuffer();
    }
  };

  const handleConvertToBijoy = () => {
    setBijoyText(convertUnicodeToBijoy(unicodeText));
  };

  const handleConvertToUnicode = () => {
    resetAvroBuffer();
    setUnicodeText(convertBijoyToUnicode(bijoyText));
  };

  const handleClear = () => {
    resetAvroBuffer();
    setUnicodeText('');
    setBijoyText('');
  };

  const handleCopy = async (text: string, type: 'unicode' | 'bijoy') => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedBox(type);
    setTimeout(() => setCopiedBox(null), 1800);
  };

  const handleModeChange = (mode: InputMode) => {
    setInputMode(mode);
    resetAvroBuffer();
    unicodeTextareaRef.current?.focus();
  };

  const handleUnicodeKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const textarea = unicodeTextareaRef.current;
    if (!textarea) return;

    // 1. UniJoy Direct Keyboard Mode
    if (inputMode === 'unijoy') {
      const mappedChar = unijoyKeyMap[e.key];
      if (!mappedChar) return;

      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const prevChar = unicodeText[start - 1];

      if (prevChar === '্' && UNIJOY_VOWEL_COMBINATIONS[mappedChar]) {
        const replacement = UNIJOY_VOWEL_COMBINATIONS[mappedChar];
        const nextText =
          unicodeText.slice(0, start - 1) + replacement + unicodeText.slice(end);
        applyUnicodeUpdate(nextText);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = start - 1 + replacement.length;
        });
        return;
      }

      const nextText = unicodeText.slice(0, start) + mappedChar + unicodeText.slice(end);
      applyUnicodeUpdate(nextText);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + mappedChar.length;
      });
      return;
    }

    // 2. Avro Phonetic Mode
    if (inputMode === 'avro') {
      if (e.key === 'Backspace') {
        const buf = avroBufferRef.current;
        if (buf && buf.raw.length > 0 && textarea.selectionStart === textarea.selectionEnd) {
          const expectedEnd = buf.startPos + buf.lastConvertedLength;
          if (textarea.selectionStart === expectedEnd) {
            e.preventDefault();
            const nextRaw = buf.raw.slice(0, -1);
            const nextConverted = convertAvroPhonetic(nextRaw);
            const nextText =
              unicodeText.slice(0, buf.startPos) +
              nextConverted +
              unicodeText.slice(expectedEnd);

            if (nextRaw.length === 0) {
              resetAvroBuffer();
            } else {
              avroBufferRef.current = {
                raw: nextRaw,
                startPos: buf.startPos,
                lastConvertedLength: nextConverted.length,
              };
              setAvroPreview({ raw: nextRaw, bangla: nextConverted });
            }

            applyUnicodeUpdate(nextText);
            const nextCaret = buf.startPos + nextConverted.length;
            requestAnimationFrame(() => {
              textarea.selectionStart = textarea.selectionEnd = nextCaret;
            });
            return;
          }
        }
        resetAvroBuffer();
        return;
      }

      // Printable single characters (letters, digits, avro punctuation symbols)
      if (e.key.length === 1) {
        if (/^[a-zA-Z0-9`^$:.,]$/.test(e.key)) {
          e.preventDefault();
          const selStart = textarea.selectionStart;
          const selEnd = textarea.selectionEnd;

          let buf = avroBufferRef.current;
          const isContinuingWord =
            buf !== null &&
            selStart === selEnd &&
            selStart === buf.startPos + buf.lastConvertedLength;

          if (!isContinuingWord) {
            buf = {
              raw: '',
              startPos: selStart,
              lastConvertedLength: 0,
            };
          }

          // Commit buffer immediately on comma or space-like breaks if not '..'
          const nextRaw = buf!.raw + e.key;
          const nextConverted = convertAvroPhonetic(nextRaw);
          const replaceEnd = isContinuingWord ? buf!.startPos + buf!.lastConvertedLength : selEnd;

          const nextText =
            unicodeText.slice(0, buf!.startPos) +
            nextConverted +
            unicodeText.slice(replaceEnd);

          if (e.key === ',' && nextRaw !== ',,') {
            resetAvroBuffer();
          } else {
            avroBufferRef.current = {
              raw: nextRaw,
              startPos: buf!.startPos,
              lastConvertedLength: nextConverted.length,
            };
            setAvroPreview({ raw: nextRaw, bangla: nextConverted });
          }

          applyUnicodeUpdate(nextText);
          const nextCaret = buf!.startPos + nextConverted.length;
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = nextCaret;
          });
          return;
        }

        // Any other character (space, punctuation) finalizes current phonetic buffer
        resetAvroBuffer();
        return;
      }

      // Navigation / Enter / Tab keys finalize phonetic buffer
      if (
        ['Enter', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(
          e.key
        )
      ) {
        resetAvroBuffer();
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              Unicode ⇄ Bijoy Converter
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              High-precision Bengali ANSI (SutonnyMJ) ⇄ Unicode conversion with built-in UniJoy & Avro
            </p>
          </div>
        </div>

        {/* Top Utility Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoConvert}
              onChange={(e) => {
                const next = e.target.checked;
                setAutoConvert(next);
                if (next && unicodeText) {
                  setBijoyText(convertUnicodeToBijoy(unicodeText));
                }
              }}
              className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
            />
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Auto-Convert on Type</span>
          </label>

          <button
            type="button"
            onClick={() => setShowCheatSheet((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              showCheatSheet
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Typing Guide</span>
          </button>
        </div>
      </div>

      {/* Collapsible Typing Guide */}
      {showCheatSheet && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 text-xs space-y-3 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Keyboard className="w-3.5 h-3.5 text-emerald-500" />
                UniJoy Layout Tips
              </div>
              <p className="text-slate-600 dark:text-zinc-400 leading-relaxed">
                Press <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-zinc-800">g</code> for Hasanta (<code className="font-semibold">্</code>) to join consonants (e.g. <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">j g N</code> → ক্ষ). Press <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">g</code> followed by vowel kars (<code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">f d D s S a c C x X</code>) to write independent vowels (আ–ঔ). <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">z</code> = ্র, <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">Z</code> = ্য, <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">A</code> = র্, <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">G</code> = ।.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                Avro Phonetic Tips
              </div>
              <p className="text-slate-600 dark:text-zinc-400 leading-relaxed">
                Type phonetically in English: <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">ami bangla</code> → আমি বাংলা. Use capital <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">O</code> for ো-kar (<code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">sOnar</code> → সোনার), <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">kSh</code> for ক্ষ, <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">jNG</code> for জ্ঞ, <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">ng</code> for ং, <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">.</code> for ।, and <code className="px-1 rounded bg-slate-100 dark:bg-zinc-800">`</code> to break conjuncts.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Sample Quick-Test Bar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 dark:text-zinc-400 font-medium">Quick samples:</span>
        {SAMPLE_PHRASES.map((phrase, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              resetAvroBuffer();
              setUnicodeText(phrase);
              setBijoyText(convertUnicodeToBijoy(phrase));
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer truncate max-w-[260px]"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* Main Dual-Pane Converter */}
      <div className="flex flex-col lg:flex-row items-stretch gap-4 lg:gap-5">
        {/* Left Pane: Unicode */}
        <section className="flex-1 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                ইউনিকোড (Unicode)
              </h2>
              {avroPreview && inputMode === 'avro' && (
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-mono">
                  {avroPreview.raw} → {avroPreview.bangla}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleCopy(unicodeText, 'unicode')}
              disabled={!unicodeText}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {copiedBox === 'unicode' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">কপি হয়েছে!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>কপি করুন</span>
                </>
              )}
            </button>
          </div>

          {/* Input Mode Radio Selector */}
          <div
            className="flex flex-wrap items-center gap-4 mb-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 text-xs sm:text-sm"
            role="radiogroup"
            aria-label="Unicode Keyboard Input Mode"
          >
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              কিবোর্ড মোড:
            </span>
            {(
              [
                { id: 'english', label: 'ইংরেজি (English)' },
                { id: 'avro', label: 'অভ্র (Avro)' },
                { id: 'unijoy', label: 'ইউনিজয় (UniJoy)' },
              ] as const
            ).map((mode) => (
              <label
                key={mode.id}
                className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-200"
              >
                <input
                  type="radio"
                  name="keyboardMode"
                  value={mode.id}
                  checked={inputMode === mode.id}
                  onChange={() => handleModeChange(mode.id)}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
                <span>{mode.label}</span>
              </label>
            ))}
          </div>

          <textarea
            ref={unicodeTextareaRef}
            value={unicodeText}
            onChange={(e) => applyUnicodeUpdate(e.target.value)}
            onKeyDown={handleUnicodeKeyDown}
            onClick={resetAvroBuffer}
            onBlur={resetAvroBuffer}
            placeholder="ইউনিকোড থেকে বিজয়ে কনভার্ট করতে এখানে লিখুন অথবা টেক্সট পেস্ট করুন..."
            className="w-full h-80 sm:h-96 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/60 text-base text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y leading-relaxed"
          />

          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>
              {unicodeMetrics.chars} characters · {unicodeMetrics.words} words
            </span>
            <span className="capitalize">Mode: {inputMode}</span>
          </div>
        </section>

        {/* Center Action Controls */}
        <div className="flex flex-row lg:flex-col items-center justify-center gap-2.5 lg:w-44 shrink-0">
          <button
            type="button"
            onClick={handleConvertToBijoy}
            className="flex-1 lg:flex-none w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-medium shadow-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>বিজয়</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleConvertToUnicode}
            className="flex-1 lg:flex-none w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-zinc-200 dark:hover:bg-white text-white dark:text-zinc-900 text-sm font-medium shadow-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ইউনিকোড</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="lg:w-full py-3 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 text-slate-700 dark:text-zinc-300 text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Eraser className="w-4 h-4" />
            <span className="hidden sm:inline">মুছে ফেলুন</span>
          </button>
        </div>

        {/* Right Pane: Bijoy (ANSI) */}
        <section className="flex-1 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
              বিজয় (Bijoy ANSI)
            </h2>

            <button
              type="button"
              onClick={() => handleCopy(bijoyText, 'bijoy')}
              disabled={!bijoyText}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {copiedBox === 'bijoy' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">কপি হয়েছে!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>কপি করুন</span>
                </>
              )}
            </button>
          </div>

          {/* Bijoy Font Preview Switch (matches height of left radio bar) */}
          <div className="flex items-center justify-between gap-2 mb-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 text-xs">
            <span className="text-slate-500 dark:text-zinc-400">
              ফন্ট প্রিভিউ: <strong className="text-slate-700 dark:text-zinc-200">{useSutonnyFont ? 'SutonnyMJ' : 'ANSI Raw'}</strong>
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-200 select-none">
              <input
                type="checkbox"
                checked={useSutonnyFont}
                onChange={(e) => setUseSutonnyFont(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
              />
              <span>Use SutonnyMJ</span>
            </label>
          </div>

          <textarea
            value={bijoyText}
            onChange={(e) => applyBijoyUpdate(e.target.value)}
            placeholder="বিজয় (SutonnyMJ) ফন্টের লেখা এখানে পেস্ট করুন অথবা ইউনিকোড থেকে রূপান্তর করুন..."
            className={`w-full h-80 sm:h-96 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/60 text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y leading-relaxed ${
              bijoyText && useSutonnyFont
                ? 'font-bijoy text-xl'
                : 'font-mono text-sm sm:text-base'
            }`}
          />

          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>
              {bijoyMetrics.chars} characters · {bijoyMetrics.words} words
            </span>
            <span>SutonnyMJ / ANSI</span>
          </div>
        </section>
      </div>
    </div>
  );
}
