'use client';

import React, { Suspense, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgePercent,
  Calculator,
  Check,
  Copy,
  Eraser,
  Landmark,
  Minus,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { BankLoanDpsTab } from '@/components/finance/BankLoanDpsTab';
import {
  ToolPageContainer,
  ToolPageHeader,
} from '@/components/ui/ToolUI';
import { TabQuerySync } from '@/components/ui/TabQuerySync';
import {
  calculatePercentageChange,
  calculateSequentialDiscount,
  calculateVat,
  formatBdtCurrency,
  percentOfNumber,
  reversePercentageBase,
  whatPercentOf,
  type VatMode,
} from '@/utils/percentageVatUtils';

type CalcTab =
  | 'discount'
  | 'vat'
  | 'percentage'
  | 'loan'
  | 'dps'
  | 'sanchaypatra';

const CALC_TABS: readonly CalcTab[] = [
  'discount',
  'vat',
  'percentage',
  'loan',
  'dps',
  'sanchaypatra',
];

const DISCOUNT_CHIPS = [5, 10, 15, 20, 25, 30, 50, 70] as const;

const BD_VAT_PRESETS = [
  { label: '5%', value: 5, note: 'Reduced' },
  { label: '7.5%', value: 7.5, note: 'Restaurant / Service' },
  { label: '10%', value: 10, note: 'Truncated' },
  { label: '15%', value: 15, note: 'Standard BD VAT' },
] as const;

function parseInputNumber(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export default function PercentageVatCalculatorPage() {
  const [activeTab, setActiveTab] = useState<CalcTab>('discount');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Tab 1: Discount state
  const [originalPriceInput, setOriginalPriceInput] = useState('2500');
  const [discountPctInput, setDiscountPctInput] = useState('20');
  const [extraPromoPctInput, setExtraPromoPctInput] = useState('10');

  // Tab 2: VAT state
  const [vatMode, setVatMode] = useState<VatMode>('add');
  const [vatAmountInput, setVatAmountInput] = useState('1500');
  const [vatRateInput, setVatRateInput] = useState('15');

  // Tab 3: All-in-one Percentage cards state
  const [p1Percent, setP1Percent] = useState('15');
  const [p1Base, setP1Base] = useState('2500');

  const [p2Part, setP2Part] = useState('450');
  const [p2Whole, setP2Whole] = useState('2500');

  const [p3Old, setP3Old] = useState('1200');
  const [p3New, setP3New] = useState('1500');

  const [p4Part, setP4Part] = useState('375');
  const [p4Percent, setP4Percent] = useState('15');

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard blocked
    }
  };

  // Calculations
  const discountResult = useMemo(() => {
    return calculateSequentialDiscount(
      parseInputNumber(originalPriceInput),
      parseInputNumber(discountPctInput),
      parseInputNumber(extraPromoPctInput)
    );
  }, [originalPriceInput, discountPctInput, extraPromoPctInput]);

  const vatResult = useMemo(() => {
    return calculateVat(
      parseInputNumber(vatAmountInput),
      parseInputNumber(vatRateInput),
      vatMode
    );
  }, [vatAmountInput, vatRateInput, vatMode]);

  const card1Result = useMemo(
    () => percentOfNumber(parseInputNumber(p1Percent), parseInputNumber(p1Base)),
    [p1Percent, p1Base]
  );

  const card2Result = useMemo(
    () => whatPercentOf(parseInputNumber(p2Part), parseInputNumber(p2Whole)),
    [p2Part, p2Whole]
  );

  const card3Result = useMemo(
    () => calculatePercentageChange(parseInputNumber(p3Old), parseInputNumber(p3New)),
    [p3Old, p3New]
  );

  const card4Result = useMemo(
    () => reversePercentageBase(parseInputNumber(p4Part), parseInputNumber(p4Percent)),
    [p4Part, p4Percent]
  );

  const finalBarPct =
    discountResult.originalPrice > 0
      ? Math.max(0, Math.min(100, (discountResult.finalPrice / discountResult.originalPrice) * 100))
      : 0;
  const savedBarPct = Math.max(0, 100 - finalBarPct);

  return (
    <ToolPageContainer>
      <Suspense fallback={null}>
        <TabQuerySync
          paramKey="tab"
          validValues={CALC_TABS}
          onSync={setActiveTab}
        />
      </Suspense>
      <ToolPageHeader
        title="Percentage, VAT, Loan & Savings Calculator"
        description="Sequential discount, BD VAT extract, percentage math, Bank EMI, DPS & Sanchaypatra calculator."
      />

      {/* Unified 6-Tab Mode Switcher Row Below Header */}
      <nav
        aria-label="Calculator Modes"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90"
      >
        <button
          type="button"
          onClick={() => setActiveTab('discount')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === 'discount'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Tag className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Discount</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('vat')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === 'vat'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Receipt className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">VAT / Tax</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('percentage')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === 'percentage'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Calculator className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">All-in-One %</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('loan')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === 'loan'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <Landmark className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Bank Loan / EMI</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dps')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === 'dps'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <PiggyBank className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Monthly DPS</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sanchaypatra')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            activeTab === 'sanchaypatra'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Sanchaypatra</span>
        </button>
      </nav>

      {/* TAB 1: DISCOUNT & FINAL PRICE CALCULATOR */}
      {activeTab === 'discount' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Inputs */}
          <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Price &amp; Discount Details
              </h2>
              <button
                type="button"
                onClick={() => {
                  setOriginalPriceInput('');
                  setDiscountPctInput('0');
                  setExtraPromoPctInput('0');
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <div>
              <label
                htmlFor="discount-original-price"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
              >
                Original Price (BDT)
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-400 dark:text-zinc-500">
                  ৳
                </span>
                <input
                  id="discount-original-price"
                  type="number"
                  min="0"
                  step="any"
                  value={originalPriceInput}
                  onChange={(e) => setOriginalPriceInput(e.target.value)}
                  placeholder="e.g. 2500"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-9 pr-4 text-lg font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100 dark:focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="discount-primary-pct"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
                >
                  Discount (%)
                </label>
                <div className="relative mt-2">
                  <input
                    id="discount-primary-pct"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={discountPctInput}
                    onChange={(e) => setDiscountPctInput(e.target.value)}
                    placeholder="20"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-3.5 pr-9 text-base font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-semibold text-slate-400">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="discount-extra-pct"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
                >
                  Extra Promo / Coupon (%)
                </label>
                <div className="relative mt-2">
                  <input
                    id="discount-extra-pct"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={extraPromoPctInput}
                    onChange={(e) => setExtraPromoPctInput(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-3.5 pr-9 text-base font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-semibold text-slate-400">
                    %
                  </span>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Quick Discount Presets
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {DISCOUNT_CHIPS.map((pct) => {
                  const active = parseInputNumber(discountPctInput) === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscountPctInput(String(pct))}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300 dark:hover:border-emerald-700'
                      }`}
                    >
                      {pct}% Off
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right Output */}
          <section className="flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Payable Summary
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <BadgePercent className="h-3.5 w-3.5" />
                  Effective {discountResult.effectiveDiscountPct.toFixed(2)}% off
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Final Payable */}
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Final Payable Price
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(discountResult.finalPrice.toFixed(2), 'discount-final')
                      }
                      className="rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                      aria-label="Copy final price"
                    >
                      {copiedId === 'discount-final' ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    ৳ {formatBdtCurrency(discountResult.finalPrice)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    Original: ৳ {formatBdtCurrency(discountResult.originalPrice)}
                  </p>
                </div>

                {/* You Save */}
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      You Save (Total Discount)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(discountResult.totalSavings.toFixed(2), 'discount-save')
                      }
                      className="rounded-lg p-1 text-amber-700 transition hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50 cursor-pointer"
                      aria-label="Copy total savings"
                    >
                      {copiedId === 'discount-save' ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    ৳ {formatBdtCurrency(discountResult.totalSavings)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                    Base: ৳ {formatBdtCurrency(discountResult.primarySavings)}
                    {discountResult.extraDiscountPct > 0
                      ? ` + Extra: ৳ ${formatBdtCurrency(discountResult.extraSavings)}`
                      : ''}
                  </p>
                </div>
              </div>

              {/* Visual Breakdown Bar */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-400">
                  <span>Payable ({finalBarPct.toFixed(1)}%)</span>
                  <span>Saved ({savedBarPct.toFixed(1)}%)</span>
                </div>
                <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${finalBarPct}%` }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all duration-300 dark:bg-amber-500"
                    style={{ width: `${savedBarPct}%` }}
                  />
                </div>
                <p className="mt-2.5 text-xs text-slate-500 dark:text-zinc-400">
                  Sequential formula: Extra promo ({discountResult.extraDiscountPct}%) applies on the price after the primary {discountResult.primaryDiscountPct}% discount.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `Original: ৳${formatBdtCurrency(discountResult.originalPrice)} | Discount: ${discountResult.effectiveDiscountPct.toFixed(2)}% (Save ৳${formatBdtCurrency(discountResult.totalSavings)}) | Final Price: ৳${formatBdtCurrency(discountResult.finalPrice)}`,
                  'discount-summary'
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
            >
              {copiedId === 'discount-summary' ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copied Breakdown
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Price Breakdown
                </>
              )}
            </button>
          </section>
        </div>
      )}

      {/* TAB 2: VAT / TAX CALCULATOR */}
      {activeTab === 'vat' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Controls */}
          <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Calculation Mode
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-zinc-950/60">
                <button
                  type="button"
                  onClick={() => setVatMode('add')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer sm:text-sm ${
                    vatMode === 'add'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Add VAT (Excl. → Incl.)
                </button>
                <button
                  type="button"
                  onClick={() => setVatMode('remove')}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer sm:text-sm ${
                    vatMode === 'remove'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Extract VAT (Incl. → Excl.)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="vat-amount-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
              >
                {vatMode === 'add'
                  ? 'Net Amount Excluding VAT (BDT)'
                  : 'Gross Amount Including VAT (BDT)'}
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-400 dark:text-zinc-500">
                  ৳
                </span>
                <input
                  id="vat-amount-input"
                  type="number"
                  min="0"
                  step="any"
                  value={vatAmountInput}
                  onChange={(e) => setVatAmountInput(e.target.value)}
                  placeholder="1500"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-9 pr-4 text-lg font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="vat-rate-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
              >
                VAT / Tax Rate (%)
              </label>
              <div className="relative mt-2">
                <input
                  id="vat-rate-input"
                  type="number"
                  min="0"
                  step="any"
                  value={vatRateInput}
                  onChange={(e) => setVatRateInput(e.target.value)}
                  placeholder="15"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-3.5 pr-9 text-base font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-slate-400">
                  %
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {BD_VAT_PRESETS.map((preset) => {
                  const active = parseInputNumber(vatRateInput) === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setVatRateInput(String(preset.value))}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200'
                      }`}
                    >
                      <span className="text-sm font-bold">{preset.label}</span>
                      <span
                        className={`text-[11px] ${
                          active ? 'text-emerald-100' : 'text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        {preset.note}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right Output */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              VAT Breakdown ({vatResult.vatRatePct}%)
            </h2>

            <div className="space-y-3">
              {/* Net */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    Net Amount (Excluding VAT)
                  </p>
                  <p className="mt-0.5 text-xl font-bold text-slate-900 dark:text-zinc-100">
                    ৳ {formatBdtCurrency(vatResult.netAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(vatResult.netAmount.toFixed(2), 'vat-net')}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
                  aria-label="Copy net amount"
                >
                  {copiedId === 'vat-net' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* VAT Amount */}
              <div className="flex items-center justify-between rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3.5 dark:border-sky-900/60 dark:bg-sky-950/30">
                <div>
                  <p className="text-xs font-medium text-sky-700 dark:text-sky-300">
                    VAT / Tax Amount ({vatResult.vatRatePct}%)
                  </p>
                  <p className="mt-0.5 text-xl font-bold text-slate-900 dark:text-zinc-100">
                    ৳ {formatBdtCurrency(vatResult.vatAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(vatResult.vatAmount.toFixed(2), 'vat-tax')}
                  className="rounded-lg p-2 text-sky-700 hover:bg-sky-100 dark:text-sky-300 dark:hover:bg-sky-900/50 cursor-pointer"
                  aria-label="Copy VAT amount"
                >
                  {copiedId === 'vat-tax' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>

              {/* Gross Total */}
              <div className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Gross Total (Including VAT)
                  </p>
                  <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-zinc-50">
                    ৳ {formatBdtCurrency(vatResult.grossAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(vatResult.grossAmount.toFixed(2), 'vat-gross')}
                  className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                  aria-label="Copy gross total"
                >
                  {copiedId === 'vat-gross' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Formula Box */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
              <p className="font-semibold text-slate-700 dark:text-zinc-200">
                Formula Used:
              </p>
              {vatMode === 'add' ? (
                <p className="mt-1 font-mono">
                  VAT = Net × (Rate / 100) | Gross = Net + VAT
                </p>
              ) : (
                <p className="mt-1 font-mono">
                  Net = Gross / (1 + Rate / 100) | VAT = Gross − Net
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: ALL-IN-ONE PERCENTAGE CALCULATOR */}
      {activeTab === 'percentage' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Card 1: What is X% of Y? */}
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              1. What is X% of Y?
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  X (%)
                </label>
                <input
                  type="number"
                  step="any"
                  value={p1Percent}
                  onChange={(e) => setP1Percent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  of Y
                </label>
                <input
                  type="number"
                  step="any"
                  value={p1Base}
                  onChange={(e) => setP1Base(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-emerald-50/80 px-4 py-3 dark:bg-emerald-950/35">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Result</span>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                  {formatBdtCurrency(card1Result, 4)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(String(Number(card1Result.toFixed(4))), 'p-card-1')}
                className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                aria-label="Copy result 1"
              >
                {copiedId === 'p-card-1' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </article>

          {/* Card 2: X is what % of Y? */}
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              2. X is what percent of Y?
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Value X
                </label>
                <input
                  type="number"
                  step="any"
                  value={p2Part}
                  onChange={(e) => setP2Part(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Out of Y
                </label>
                <input
                  type="number"
                  step="any"
                  value={p2Whole}
                  onChange={(e) => setP2Whole(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-zinc-950/60">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Percentage</span>
                <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
                  {card2Result === null ? '—' : `${formatBdtCurrency(card2Result, 4)}%`}
                </p>
              </div>
              {card2Result !== null && (
                <button
                  type="button"
                  onClick={() => handleCopy(`${Number(card2Result.toFixed(4))}%`, 'p-card-2')}
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  aria-label="Copy result 2"
                >
                  {copiedId === 'p-card-2' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </article>

          {/* Card 3: Percentage Increase / Decrease */}
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              3. Percentage Increase / Decrease
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Old Value
                </label>
                <input
                  type="number"
                  step="any"
                  value={p3Old}
                  onChange={(e) => setP3Old(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  New Value
                </label>
                <input
                  type="number"
                  step="any"
                  value={p3New}
                  onChange={(e) => setP3New(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-zinc-950/60">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-zinc-400">Change</span>
                  {card3Result && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        card3Result.direction === 'increase'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : card3Result.direction === 'decrease'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {card3Result.direction === 'increase' && (
                        <ArrowUpRight className="h-3 w-3" />
                      )}
                      {card3Result.direction === 'decrease' && (
                        <ArrowDownRight className="h-3 w-3" />
                      )}
                      {card3Result.direction === 'none' && <Minus className="h-3 w-3" />}
                      {card3Result.direction === 'increase'
                        ? 'Increase'
                        : card3Result.direction === 'decrease'
                          ? 'Decrease'
                          : 'No Change'}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-0.5 text-2xl font-bold ${
                    card3Result?.direction === 'increase'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : card3Result?.direction === 'decrease'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-zinc-100'
                  }`}
                >
                  {card3Result === null
                    ? '—'
                    : `${card3Result.percentChange > 0 ? '+' : ''}${formatBdtCurrency(card3Result.percentChange, 2)}%`}
                </p>
                {card3Result && (
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Absolute diff: {card3Result.absoluteDiff > 0 ? '+' : ''}
                    {formatBdtCurrency(card3Result.absoluteDiff, 2)}
                  </p>
                )}
              </div>
              {card3Result && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(`${card3Result.percentChange.toFixed(2)}%`, 'p-card-3')
                  }
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  aria-label="Copy result 3"
                >
                  {copiedId === 'p-card-3' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </article>

          {/* Card 4: Reverse Percentage */}
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              4. X is Y% of what number?
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Value X
                </label>
                <input
                  type="number"
                  step="any"
                  value={p4Part}
                  onChange={(e) => setP4Part(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  is Y (%)
                </label>
                <input
                  type="number"
                  step="any"
                  value={p4Percent}
                  onChange={(e) => setP4Percent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-zinc-950/60">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Original Whole</span>
                <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
                  {card4Result === null ? '—' : formatBdtCurrency(card4Result, 4)}
                </p>
              </div>
              {card4Result !== null && (
                <button
                  type="button"
                  onClick={() => handleCopy(String(Number(card4Result.toFixed(4))), 'p-card-4')}
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  aria-label="Copy result 4"
                >
                  {copiedId === 'p-card-4' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </article>
        </div>
      )}

      {/* TABS 4–6: BANK LOAN / EMI, MONTHLY DPS & SANCHAYPATRA */}
      {(activeTab === 'loan' ||
        activeTab === 'dps' ||
        activeTab === 'sanchaypatra') && <BankLoanDpsTab mode={activeTab} />}
    </ToolPageContainer>
  );
}
