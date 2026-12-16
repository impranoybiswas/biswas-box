'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Check,
  Copy,
  PiggyBank,
} from 'lucide-react';
import { formatBdtCurrency } from '@/utils/percentageVatUtils';
import {
  calculateLoanEmi,
  calculateMonthlyDps,
  calculateSanchaypatra,
  SANCHAYPATRA_PRESETS,
  type DpsCompounding,
  type SanchaypatraTypeId,
} from '@/utils/bankFinanceUtils';

export type FinanceMode = 'loan' | 'dps' | 'sanchaypatra';

interface ChartBarItem {
  year: number;
  primaryLabel: string;
  primaryValue: number;
  secondaryLabel: string;
  secondaryValue: number;
  totalValue: number;
  extraNote: string;
}

const LOAN_PRESETS = [
  { label: '1 Lakh', value: 100000 },
  { label: '5 Lakh', value: 500000 },
  { label: '10 Lakh', value: 1000000 },
  { label: '25 Lakh', value: 2500000 },
] as const;

const DPS_PRESETS = [
  { label: '৳1,000', value: 1000 },
  { label: '৳2,000', value: 2000 },
  { label: '৳5,000', value: 5000 },
  { label: '৳10,000', value: 10000 },
] as const;

const SANCHAYPATRA_TYPES: SanchaypatraTypeId[] = [
  'paribar',
  'five_year',
  'three_month',
  'pensioner',
];

function YearlyStackedChart({
  title,
  primaryTitle,
  secondaryTitle,
  bars,
}: {
  title: string;
  primaryTitle: string;
  secondaryTitle: string;
  bars: ChartBarItem[];
}) {
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const maxTotal = Math.max(1, ...bars.map((b) => b.totalValue));
  const activeBar =
    bars.find((b) => b.year === hoveredYear) ?? bars[bars.length - 1] ?? null;

  if (bars.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
            {title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 dark:text-zinc-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            {primaryTitle}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400 dark:bg-amber-500" />
            {secondaryTitle}
          </span>
        </div>
      </div>

      {/* Selected / Hovered Year Quick Readout */}
      {activeBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
          <span className="font-bold text-slate-800 dark:text-zinc-100">
            Year {activeBar.year} (বছর {activeBar.year})
          </span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
              {activeBar.primaryLabel}: ৳{formatBdtCurrency(activeBar.primaryValue)}
            </span>
            <span className="text-amber-700 dark:text-amber-300 font-semibold">
              {activeBar.secondaryLabel}: ৳{formatBdtCurrency(activeBar.secondaryValue)}
            </span>
            <span className="text-slate-600 dark:text-zinc-300 font-semibold">
              {activeBar.extraNote}
            </span>
          </div>
        </div>
      )}

      {/* Responsive Bar Chart Canvas */}
      <div className="overflow-x-auto pb-1">
        <div
          className="flex items-end gap-2 sm:gap-3 pt-4 px-1"
          style={{ minWidth: bars.length > 10 ? `${bars.length * 44}px` : undefined }}
        >
          {bars.map((bar) => {
            const totalPct = Math.max(4, (bar.totalValue / maxTotal) * 100);
            const primaryShare =
              bar.totalValue > 0 ? (bar.primaryValue / bar.totalValue) * 100 : 100;
            const secondaryShare = Math.max(0, 100 - primaryShare);
            const isSelected = activeBar?.year === bar.year;

            return (
              <button
                key={bar.year}
                type="button"
                onMouseEnter={() => setHoveredYear(bar.year)}
                onClick={() => setHoveredYear(bar.year)}
                className="group flex flex-1 min-w-7 flex-col items-center gap-1.5 cursor-pointer focus:outline-none"
                title={`Year ${bar.year}: ${bar.primaryLabel} ৳${formatBdtCurrency(bar.primaryValue)} | ${bar.secondaryLabel} ৳${formatBdtCurrency(bar.secondaryValue)}`}
              >
                <div className="relative flex h-44 w-full items-end justify-center rounded-lg bg-slate-100/70 dark:bg-zinc-950/60 p-1">
                  <div
                    className={`flex w-full max-w-8.5 flex-col-reverse overflow-hidden rounded-md transition-all duration-300 ${
                      isSelected
                        ? 'ring-2 ring-emerald-500/70 ring-offset-1 dark:ring-offset-zinc-900'
                        : 'opacity-90 group-hover:opacity-100'
                    }`}
                    style={{ height: `${totalPct}%` }}
                  >
                    <div
                      className="w-full bg-emerald-500 transition-all duration-300"
                      style={{ height: `${primaryShare}%` }}
                    />
                    <div
                      className="w-full bg-amber-400 dark:bg-amber-500 transition-all duration-300"
                      style={{ height: `${secondaryShare}%` }}
                    />
                  </div>
                </div>

                <span
                  className={`text-[11px] font-semibold tabular-nums ${
                    isSelected
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  Y{bar.year}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function BankLoanDpsTab({ mode }: { mode: FinanceMode }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Loan / EMI State
  const [loanAmountInput, setLoanAmountInput] = useState('500000');
  const [loanRateInput, setLoanRateInput] = useState('11');
  const [loanTenureUnit, setLoanTenureUnit] = useState<'years' | 'months'>('years');
  const [loanTenureInput, setLoanTenureInput] = useState('3');

  // DPS State
  const [dpsMonthlyInput, setDpsMonthlyInput] = useState('5000');
  const [dpsRateInput, setDpsRateInput] = useState('8.5');
  const [dpsYearsInput, setDpsYearsInput] = useState('5');
  const [dpsCompounding, setDpsCompounding] = useState<DpsCompounding>('monthly');
  const [dpsTaxInput, setDpsTaxInput] = useState('10');

  // Sanchaypatra State
  const [sanchayType, setSanchayType] = useState<SanchaypatraTypeId>('paribar');
  const [sanchayAmountInput, setSanchayAmountInput] = useState('500000');
  const [sanchayRateInput, setSanchayRateInput] = useState(
    String(SANCHAYPATRA_PRESETS.paribar.defaultRatePct)
  );
  const [sanchayTaxInput, setSanchayTaxInput] = useState('5');

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSanchayTypeChange = (nextType: SanchaypatraTypeId) => {
    setSanchayType(nextType);
    setSanchayRateInput(String(SANCHAYPATRA_PRESETS[nextType].defaultRatePct));
  };

  const handleSanchayAmountChange = (val: string) => {
    setSanchayAmountInput(val);
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      setSanchayTaxInput(num <= 500000 ? '5' : '10');
    }
  };

  const loanMonths = useMemo(() => {
    const raw = Math.max(1, Number(loanTenureInput) || 1);
    return loanTenureUnit === 'years' ? Math.round(raw * 12) : Math.round(raw);
  }, [loanTenureInput, loanTenureUnit]);

  const loanResult = useMemo(
    () =>
      calculateLoanEmi(
        Number(loanAmountInput) || 0,
        Number(loanRateInput) || 0,
        loanMonths
      ),
    [loanAmountInput, loanRateInput, loanMonths]
  );

  const dpsResult = useMemo(
    () =>
      calculateMonthlyDps(
        Number(dpsMonthlyInput) || 0,
        Number(dpsRateInput) || 0,
        Number(dpsYearsInput) || 1,
        dpsCompounding,
        Number(dpsTaxInput) || 0
      ),
    [dpsMonthlyInput, dpsRateInput, dpsYearsInput, dpsCompounding, dpsTaxInput]
  );

  const sanchayResult = useMemo(
    () =>
      calculateSanchaypatra(
        sanchayType,
        Number(sanchayAmountInput) || 0,
        Number(sanchayRateInput) || 0,
        Number(sanchayTaxInput) || 0
      ),
    [sanchayType, sanchayAmountInput, sanchayRateInput, sanchayTaxInput]
  );

  const loanChartBars: ChartBarItem[] = useMemo(
    () =>
      loanResult.yearlySchedule.map((row) => ({
        year: row.year,
        primaryLabel: 'Principal (আসল)',
        primaryValue: row.principalPaid,
        secondaryLabel: 'Interest (সুদ)',
        secondaryValue: row.interestPaid,
        totalValue: row.totalPaid,
        extraNote: `Balance: ৳${formatBdtCurrency(row.endingBalance)}`,
      })),
    [loanResult.yearlySchedule]
  );

  const dpsChartBars: ChartBarItem[] = useMemo(
    () =>
      dpsResult.yearlySchedule.map((row) => ({
        year: row.year,
        primaryLabel: 'Deposited (মোট জমা)',
        primaryValue: row.cumulativeDeposit,
        secondaryLabel: 'Net Profit (নিট মুনাফা)',
        secondaryValue: row.netProfitCumulative,
        totalValue: row.yearEndBalance,
        extraNote: `Total: ৳${formatBdtCurrency(row.yearEndBalance)}`,
      })),
    [dpsResult.yearlySchedule]
  );

  const sanchayChartBars: ChartBarItem[] = useMemo(
    () =>
      sanchayResult.yearlySchedule.map((row) => ({
        year: row.year,
        primaryLabel: 'Principal (আসল)',
        primaryValue: row.principal,
        secondaryLabel: 'Cumulative Net Profit (মোট মুনাফা)',
        secondaryValue: row.cumulativeNetProfit,
        totalValue: row.totalValue,
        extraNote: `Total: ৳${formatBdtCurrency(row.totalValue)}`,
      })),
    [sanchayResult.yearlySchedule]
  );

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* SUB-MODE A: BANK LOAN / EMI CALCULATOR                                */}
      {/* ===================================================================== */}
      {mode === 'loan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Inputs */}
            <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Loan Details (ঋণের তথ্য)
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Loan Amount (ঋণের পরিমাণ — BDT)
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-400">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={loanAmountInput}
                    onChange={(e) => setLoanAmountInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-4 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LOAN_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setLoanAmountInput(String(p.value))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        Number(loanAmountInput) === p.value
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Interest Rate (সুদের হার % / yr)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      type="number"
                      min="0"
                      max="40"
                      step="0.1"
                      value={loanRateInput}
                      onChange={(e) => setLoanRateInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-3.5 pr-9 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-slate-400">
                      %
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Tenure (মেয়াদ)
                    </label>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-semibold dark:border-zinc-700 dark:bg-zinc-800">
                      <button
                        type="button"
                        onClick={() => setLoanTenureUnit('years')}
                        className={`rounded-md px-2 py-0.5 cursor-pointer ${
                          loanTenureUnit === 'years'
                            ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                            : 'text-slate-500'
                        }`}
                      >
                        Years
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoanTenureUnit('months')}
                        className={`rounded-md px-2 py-0.5 cursor-pointer ${
                          loanTenureUnit === 'months'
                            ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                            : 'text-slate-500'
                        }`}
                      >
                        Months
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max={loanTenureUnit === 'years' ? 40 : 480}
                    step="1"
                    value={loanTenureInput}
                    onChange={(e) => setLoanTenureInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
              </div>
            </section>

            {/* Loan Summary Cards */}
            <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Monthly EMI (মাসিক কিস্তি)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(loanResult.monthlyEmi.toFixed(2), 'loan-emi')}
                      className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                      aria-label="Copy monthly EMI"
                    >
                      {copiedId === 'loan-emi' ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-3xl font-extrabold text-slate-900 dark:text-zinc-50 tabular-nums">
                    ৳ {formatBdtCurrency(loanResult.monthlyEmi)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    For {loanResult.totalMonths} monthly installments ({loanResult.annualRatePct}% p.a.)
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/25">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Total Interest (মোট সুদ)
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      ৳ {formatBdtCurrency(loanResult.totalInterest)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Total Payment (মোট পরিশোধ)
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      ৳ {formatBdtCurrency(loanResult.totalPayment)}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <YearlyStackedChart
            title="Year-by-Year Principal vs Interest (বছরভিত্তিক চার্ট)"
            primaryTitle="Principal Paid (আসল)"
            secondaryTitle="Interest Paid (সুদ)"
            bars={loanChartBars}
          />

          {/* Schedule Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <div className="border-b border-slate-200/80 px-5 py-3.5 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Yearly Amortization Schedule (বছরভিত্তিক কিস্তি তালিকা)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Year</th>
                    <th className="px-4 py-3">Principal (আসল)</th>
                    <th className="px-4 py-3">Interest (সুদ)</th>
                    <th className="px-4 py-3">Total Paid</th>
                    <th className="px-4 py-3">Remaining Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-zinc-800/80 tabular-nums">
                  {loanResult.yearlySchedule.map((row) => (
                    <tr
                      key={row.year}
                      className="hover:bg-slate-50/70 dark:hover:bg-zinc-950/40"
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-zinc-100">
                        Year {row.year}
                      </td>
                      <td className="px-4 py-2.5 text-emerald-700 dark:text-emerald-400 font-medium">
                        ৳ {formatBdtCurrency(row.principalPaid)}
                      </td>
                      <td className="px-4 py-2.5 text-amber-700 dark:text-amber-400 font-medium">
                        ৳ {formatBdtCurrency(row.interestPaid)}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-zinc-200">
                        ৳ {formatBdtCurrency(row.totalPaid)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 dark:text-zinc-400">
                        ৳ {formatBdtCurrency(row.endingBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-MODE B: MONTHLY DPS CALCULATOR                                    */}
      {/* ===================================================================== */}
      {mode === 'dps' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Inputs */}
            <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
              <div className="flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Monthly DPS Plan (মাসিক ডিপিএস তথ্য)
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Monthly Installment (মাসিক জমা — BDT)
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-400">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={dpsMonthlyInput}
                    onChange={(e) => setDpsMonthlyInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-4 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DPS_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setDpsMonthlyInput(String(p.value))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        Number(dpsMonthlyInput) === p.value
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Profit Rate (% / yr)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    step="0.1"
                    value={dpsRateInput}
                    onChange={(e) => setDpsRateInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Tenure (বছর)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    step="1"
                    value={dpsYearsInput}
                    onChange={(e) => setDpsYearsInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Source Tax (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    step="1"
                    value={dpsTaxInput}
                    onChange={(e) => setDpsTaxInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Compounding:
                </span>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => setDpsCompounding('monthly')}
                    className={`rounded-lg px-3 py-1 cursor-pointer ${
                      dpsCompounding === 'monthly'
                        ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                        : 'text-slate-500'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setDpsCompounding('quarterly')}
                    className={`rounded-lg px-3 py-1 cursor-pointer ${
                      dpsCompounding === 'quarterly'
                        ? 'bg-white text-emerald-700 shadow-2xs dark:bg-zinc-950 dark:text-emerald-300'
                        : 'text-slate-500'
                    }`}
                  >
                    Quarterly
                  </button>
                </div>
              </div>
            </section>

            {/* DPS Summary */}
            <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Maturity Value (মেয়াদ শেষে প্রাপ্য)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(dpsResult.maturityValue.toFixed(2), 'dps-mat')}
                      className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                      aria-label="Copy DPS maturity value"
                    >
                      {copiedId === 'dps-mat' ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-3xl font-extrabold text-slate-900 dark:text-zinc-50 tabular-nums">
                    ৳ {formatBdtCurrency(dpsResult.maturityValue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    After {dpsResult.taxPct}% source tax on profit (৳
                    {formatBdtCurrency(dpsResult.taxAmount)})
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Total Deposited (মোট জমা)
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      ৳ {formatBdtCurrency(dpsResult.totalDeposited)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/25">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Net Profit (নিট মুনাফা)
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      ৳ {formatBdtCurrency(dpsResult.netProfit)}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <YearlyStackedChart
            title="Year-by-Year DPS Growth (বছরভিত্তিক ডিপিএস চার্ট)"
            primaryTitle="Total Deposited (মোট জমা)"
            secondaryTitle="Net Profit Earned (মুনাফা)"
            bars={dpsChartBars}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-MODE C: SANCHAYPATRA CALCULATOR                                   */}
      {/* ===================================================================== */}
      {mode === 'sanchaypatra' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Inputs */}
            <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Sanchaypatra Scheme (সঞ্চয়পত্রের ধরন)
                </label>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SANCHAYPATRA_TYPES.map((typeId) => {
                    const preset = SANCHAYPATRA_PRESETS[typeId];
                    const active = sanchayType === typeId;
                    return (
                      <button
                        key={typeId}
                        type="button"
                        onClick={() => handleSanchayTypeChange(typeId)}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-emerald-600 bg-emerald-50/80 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-emerald-300 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-300'
                        }`}
                      >
                        <div className="text-xs font-bold">{preset.name}</div>
                        <div className="mt-0.5 text-[11px] opacity-80">
                          {preset.tenureYears} Years · {preset.defaultRatePct}%
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Investment Amount (বিনিয়োগ — BDT)
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-slate-400">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={sanchayAmountInput}
                    onChange={(e) => handleSanchayAmountChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-4 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LOAN_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => handleSanchayAmountChange(String(p.value))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        Number(sanchayAmountInput) === p.value
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Profit Rate (মুনাফার হার %)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    step="0.01"
                    value={sanchayRateInput}
                    onChange={(e) => setSanchayRateInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Source Tax (উৎসে কর %)
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max="30"
                      step="1"
                      value={sanchayTaxInput}
                      onChange={(e) => setSanchayTaxInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-100"
                    />
                    {[0, 5, 10].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSanchayTaxInput(String(t))}
                        className={`shrink-0 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                          Number(sanchayTaxInput) === t
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                        }`}
                      >
                        {t}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {sanchayResult.preset.note} (৫ লাখ টাকা পর্যন্ত সাধারণত ৫% এবং এর বেশি বিনিয়োগে ১০% উৎসে কর প্রযোজ্য)।
              </p>
            </section>

            {/* Sanchaypatra Output */}
            <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/90 lg:col-span-6">
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {sanchayResult.preset.payoutLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(sanchayResult.periodicNetProfit.toFixed(2), 'sanchay-payout')
                      }
                      className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
                      aria-label="Copy periodic profit"
                    >
                      {copiedId === 'sanchay-payout' ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-3xl font-extrabold text-slate-900 dark:text-zinc-50 tabular-nums">
                    ৳ {formatBdtCurrency(sanchayResult.periodicNetProfit)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    Gross payout: ৳{formatBdtCurrency(sanchayResult.periodicGrossProfit)} (Tax: {sanchayResult.taxPct}%)
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/25">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Total Net Profit ({sanchayResult.preset.tenureYears} yrs)
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      ৳ {formatBdtCurrency(sanchayResult.totalNetProfit)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Total Return (আসল + মুনাফা)
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      ৳ {formatBdtCurrency(sanchayResult.totalMaturityReturn)}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <YearlyStackedChart
            title="Year-by-Year Sanchaypatra Return (বছরভিত্তিক সঞ্চয়পত্র চার্ট)"
            primaryTitle="Principal (আসল)"
            secondaryTitle="Cumulative Net Profit (ক্রমবর্ধমান মুনাফা)"
            bars={sanchayChartBars}
          />
        </div>
      )}
    </div>
  );
}
