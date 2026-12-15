'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BookmarkPlus,
  Check,
  Clock,
  Cloud,
  Copy,
  Eraser,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  type BanglaLakhWord,
  type CurrencyUnit,
  convertBdtToWords,
  formatBangladeshiInput,
  sanitizeNumericInput,
} from '@/utils/bdtToWords';
import { useLocalStorageState, useMounted } from '@/hooks/useClientStorage';
import { useSession } from '@/lib/auth-client';

interface ConversionHistoryItem {
  id: string;
  amount: string;
  formattedNumber: string;
  englishWords: string;
  banglaWords: string;
  createdAt: number | string;
}

const HISTORY_STORAGE_KEY = 'biswas-box-bdt-history-v1';
const MAX_HISTORY_ITEMS = 12;
const EMPTY_HISTORY: ConversionHistoryItem[] = [];

const PRESET_INCREMENTS = [
  { label: '+1,000', value: 1000 },
  { label: '+10,000', value: 10000 },
  { label: '+1 Lakh', value: 100000 },
  { label: '+1 Crore', value: 10000000 },
] as const;

export default function BdtToWordsPage() {
  const mounted = useMounted();
  const { data: session, isPending: isSessionPending } = useSession();
  const userId = session?.user?.id ?? null;

  const [rawInput, setRawInput] = useState('12,50,750.50');
  const [currencyUnit, setCurrencyUnit] = useState<CurrencyUnit>('Taka');
  const [includeOnly, setIncludeOnly] = useState(true);
  const [banglaLakhWord, setBanglaLakhWord] = useState<BanglaLakhWord>('লক্ষ');
  const [copiedTarget, setCopiedTarget] = useState<'english' | 'bangla' | null>(null);

  const [localHistory, setLocalHistory] = useLocalStorageState<ConversionHistoryItem[]>(
    HISTORY_STORAGE_KEY,
    EMPTY_HISTORY
  );
  const [cloudHistory, setCloudHistory] = useState<ConversionHistoryItem[]>([]);
  const [loadingCloudUserId, setLoadingCloudUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoadingCloudUserId(userId);
        return fetch('/api/bdt-history', { cache: 'no-store' });
      })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { items?: ConversionHistoryItem[] };
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.items)) {
          setCloudHistory(data.items);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingCloudUserId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const history = userId ? cloudHistory : localHistory;
  const isHistoryLoading =
    !mounted ||
    isSessionPending ||
    (Boolean(userId) && loadingCloudUserId === userId);

  const result = useMemo(
    () =>
      convertBdtToWords(rawInput, {
        currencyUnit,
        includeOnly,
        banglaLakhWord,
      }),
    [rawInput, currencyUnit, includeOnly, banglaLakhWord]
  );

  const addToHistory = (entry: {
    formattedNumber: string;
    sanitizedNumeric: string;
    englishWords: string;
    banglaWords: string;
  }) => {
    if (!entry.formattedNumber || !entry.englishWords) return;

    const tempItem: ConversionHistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: entry.sanitizedNumeric,
      formattedNumber: entry.formattedNumber,
      englishWords: entry.englishWords,
      banglaWords: entry.banglaWords,
      createdAt: new Date().toISOString(),
    };

    if (!userId) {
      setLocalHistory((prev) => {
        const deduped = prev.filter(
          (item) =>
            item.formattedNumber !== entry.formattedNumber ||
            item.englishWords !== entry.englishWords
        );
        return [tempItem, ...deduped].slice(0, MAX_HISTORY_ITEMS);
      });
      return;
    }

    // Optimistic cloud update + Google Sheets persistence
    setCloudHistory((prev) => {
      const deduped = prev.filter(
        (item) =>
          item.formattedNumber !== entry.formattedNumber ||
          item.englishWords !== entry.englishWords
      );
      return [tempItem, ...deduped].slice(0, MAX_HISTORY_ITEMS);
    });

    fetch('/api/bdt-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: entry.sanitizedNumeric,
        formattedNumber: entry.formattedNumber,
        englishWords: entry.englishWords,
        banglaWords: entry.banglaWords,
      }),
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { item?: ConversionHistoryItem };
        if (data.item) {
          setCloudHistory((prev) =>
            prev.map((item) => (item.id === tempItem.id ? data.item! : item))
          );
        }
      })
      .catch(() => {});
  };

  const handleInputChange = (value: string) => {
    const formatted = formatBangladeshiInput(value);
    setRawInput(formatted);
  };

  const handlePresetAdd = (delta: number) => {
    const sanitized = sanitizeNumericInput(rawInput);
    if (!sanitized || !/^\d*\.?\d*$/.test(sanitized) || sanitized === '.') {
      setRawInput(formatBangladeshiInput(String(delta)));
      return;
    }

    const [intStr = '0', decStr = ''] = sanitized.split('.');
    const cleanInt = intStr.replace(/\D/g, '') || '0';
    const nextInt = BigInt(cleanInt) + BigInt(delta);
    const nextRaw = decStr ? `${nextInt.toString()}.${decStr.slice(0, 2)}` : nextInt.toString();
    setRawInput(formatBangladeshiInput(nextRaw));
  };

  const handleCopy = async (text: string, target: 'english' | 'bangla') => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedTarget(target);
    setTimeout(() => setCopiedTarget(null), 1800);

    if (result.isValid && !result.isZero) {
      addToHistory({
        formattedNumber: result.formattedNumber,
        sanitizedNumeric: result.sanitizedNumeric,
        englishWords: result.englishWords,
        banglaWords: result.banglaWords,
      });
    }
  };

  const handleSaveCurrent = () => {
    if (!result.isValid || !result.formattedNumber) return;
    addToHistory({
      formattedNumber: result.formattedNumber,
      sanitizedNumeric: result.sanitizedNumeric,
      englishWords: result.englishWords,
      banglaWords: result.banglaWords,
    });
  };

  const handleClearHistory = () => {
    if (!userId) {
      setLocalHistory(EMPTY_HISTORY);
      return;
    }
    const prev = cloudHistory;
    setCloudHistory(EMPTY_HISTORY);
    fetch('/api/bdt-history', { method: 'DELETE' }).catch(() => {
      setCloudHistory(prev);
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              BDT to Words Converter
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Bangladeshi Taka (Crore / Lakh / Thousand / Hundred) formatter for cheques & invoices
            </p>
          </div>
        </div>
      </div>

      {/* Amount Input Card */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="bdt-amount-input"
            className="text-sm font-medium text-slate-700 dark:text-zinc-200"
          >
            Enter Amount (BDT / ৳)
          </label>
          {result.isValid && result.formattedBanglaNumber && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 tabular-nums">
              বাংলা: ৳ {result.formattedBanglaNumber}
            </span>
          )}
        </div>

        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-emerald-600 dark:text-emerald-400 select-none">
              ৳
            </span>
            <input
              id="bdt-amount-input"
              type="text"
              inputMode="decimal"
              value={rawInput}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="e.g. 12,50,750.50"
              className="w-full h-14 pl-11 pr-4 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-slate-50/70 dark:bg-zinc-950/70 text-xl sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition"
            />
          </div>

          <button
            type="button"
            onClick={() => setRawInput('')}
            disabled={!rawInput}
            title="Clear amount"
            className="h-14 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {result.errorMessage && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{result.errorMessage}</p>
        )}

        {/* Quick Presets & Save */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
              Quick add:
            </span>
            {PRESET_INCREMENTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetAdd(preset.value)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:bg-emerald-500/10 hover:border-emerald-500/30 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-medium text-slate-700 dark:text-zinc-200 transition cursor-pointer"
              >
                <Plus className="w-3 h-3 opacity-70" />
                <span>{preset.label.replace(/^\+/, '')}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSaveCurrent}
            disabled={!result.isValid || !result.formattedNumber}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save to History</span>
          </button>
        </div>
      </section>

      {/* Dual Output Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 1: Bangladeshi English Format */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Bangladeshi English
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Crore · Lakh · Thousand · Hundred
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCopy(result.englishWords, 'english')}
              disabled={!result.isValid || !result.englishWords}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {copiedTarget === 'english' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <div className="min-h-[96px] p-4 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 flex items-center">
            {result.isValid && result.englishWords ? (
              <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-zinc-100 leading-relaxed">
                {result.englishWords}
              </p>
            ) : (
              <p className="text-sm text-slate-400 dark:text-zinc-500">
                Enter an amount above to generate English words...
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-800 p-0.5 bg-slate-50 dark:bg-zinc-950/60">
              {(['Taka', 'BDT'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setCurrencyUnit(unit)}
                  className={`px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                    currencyUnit === unit
                      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeOnly}
                onChange={(e) => setIncludeOnly(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
              />
              <span>Include &ldquo;Only / মাত্র&rdquo; suffix</span>
            </label>
          </div>
        </section>

        {/* Card 2: Bangla Format */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                বাংলা কথায় (Bangla Format)
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                কোটি · {banglaLakhWord} · হাজার · শত
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCopy(result.banglaWords, 'bangla')}
              disabled={!result.isValid || !result.banglaWords}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {copiedTarget === 'bangla' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>কপি করুন</span>
                </>
              )}
            </button>
          </div>

          <div className="min-h-[96px] p-4 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 flex items-center">
            {result.isValid && result.banglaWords ? (
              <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-zinc-100 leading-relaxed">
                {result.banglaWords}
              </p>
            ) : (
              <p className="text-sm text-slate-400 dark:text-zinc-500">
                টাকার পরিমাণ লিখলে এখানে বাংলা কথায় দেখাবে...
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <span className="text-slate-500 dark:text-zinc-400">শব্দ পছন্দ:</span>
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-800 p-0.5 bg-slate-50 dark:bg-zinc-950/60">
              {(['লক্ষ', 'লাখ'] as const).map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => setBanglaLakhWord(word)}
                  className={`px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                    banglaLakhWord === word
                      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Conversion History */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
              Recent Conversion History
            </h2>
            {userId && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <Cloud className="w-2.5 h-2.5" />
                Sheet Synced
              </span>
            )}
          </div>

          {!isHistoryLoading && history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>

        {isHistoryLoading ? (
          <div className="h-20 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
            No saved history yet. Copy an output or click <strong>Save to History</strong> to keep a quick log for invoices and cheques.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 border border-slate-200/70 dark:border-zinc-800 rounded-xl overflow-hidden">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRawInput(item.formattedNumber)}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    ৳ {item.formattedNumber}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-zinc-300 truncate">
                    {item.englishWords}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                    {item.banglaWords}
                  </div>
                </div>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500 shrink-0">
                  Click to load
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
