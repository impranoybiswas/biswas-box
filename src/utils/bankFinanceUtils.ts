/**
 * Bangladeshi Bank Loan (EMI), Monthly DPS & Sanchaypatra Calculator Utilities.
 */

export interface LoanYearlyRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  endingBalance: number;
}

export interface LoanEmiResult {
  principal: number;
  annualRatePct: number;
  totalMonths: number;
  monthlyEmi: number;
  totalInterest: number;
  totalPayment: number;
  yearlySchedule: LoanYearlyRow[];
}

export type DpsCompounding = 'monthly' | 'quarterly';

export interface DpsYearlyRow {
  year: number;
  yearlyDeposit: number;
  cumulativeDeposit: number;
  grossProfitCumulative: number;
  netProfitCumulative: number;
  yearEndBalance: number;
}

export interface DpsResult {
  monthlyDeposit: number;
  annualRatePct: number;
  years: number;
  taxPct: number;
  totalDeposited: number;
  grossProfit: number;
  taxAmount: number;
  netProfit: number;
  maturityValue: number;
  yearlySchedule: DpsYearlyRow[];
}

export type SanchaypatraTypeId =
  | 'paribar'
  | 'five_year'
  | 'three_month'
  | 'pensioner';

export interface SanchaypatraPreset {
  id: SanchaypatraTypeId;
  name: string;
  tenureYears: number;
  payoutFrequency: 'monthly' | 'quarterly' | 'maturity';
  payoutLabel: string;
  defaultRatePct: number;
  note: string;
}

export const SANCHAYPATRA_PRESETS: Record<SanchaypatraTypeId, SanchaypatraPreset> = {
  paribar: {
    id: 'paribar',
    name: 'পরিবার সঞ্চয়পত্র (Family)',
    tenureYears: 5,
    payoutFrequency: 'monthly',
    payoutLabel: 'Monthly Net Payout (মাসিক মুনাফা)',
    defaultRatePct: 11.52,
    note: '৫ বছর মেয়াদী; প্রতি মাসে মুনাফা তোলা যায়।',
  },
  five_year: {
    id: 'five_year',
    name: '৫ বছর মেয়াদী বাংলাদেশ সঞ্চয়পত্র',
    tenureYears: 5,
    payoutFrequency: 'maturity',
    payoutLabel: 'Annual Equivalent Net Profit (বার্ষিক মুনাফা)',
    defaultRatePct: 11.28,
    note: '৫ বছর মেয়াদ শেষে আসল ও মুনাফা একত্রে অথবা বার্ষিক ভিত্তিতে।',
  },
  three_month: {
    id: 'three_month',
    name: '৩ মাস অন্তর মুনাফা ভিত্তিক',
    tenureYears: 3,
    payoutFrequency: 'quarterly',
    payoutLabel: 'Quarterly Net Payout (৩ মাস পর পর)',
    defaultRatePct: 11.04,
    note: '৩ বছর মেয়াদী; প্রতি ৩ মাস অন্তর মুনাফা প্রদেয়।',
  },
  pensioner: {
    id: 'pensioner',
    name: 'পেনশনার সঞ্চয়পত্র (Pensioner)',
    tenureYears: 5,
    payoutFrequency: 'quarterly',
    payoutLabel: 'Quarterly Net Payout (৩ মাস পর পর)',
    defaultRatePct: 11.76,
    note: 'অবসরপ্রাপ্তদের জন্য ৫ বছর মেয়াদী; প্রতি ৩ মাস অন্তর মুনাফা।',
  },
};

export interface SanchaypatraYearlyRow {
  year: number;
  principal: number;
  annualNetProfit: number;
  cumulativeNetProfit: number;
  totalValue: number;
}

export interface SanchaypatraResult {
  preset: SanchaypatraPreset;
  investment: number;
  annualRatePct: number;
  taxPct: number;
  periodicGrossProfit: number;
  periodicNetProfit: number;
  totalGrossProfit: number;
  totalTax: number;
  totalNetProfit: number;
  totalMaturityReturn: number;
  yearlySchedule: SanchaypatraYearlyRow[];
}

export function calculateLoanEmi(
  principal: number,
  annualRatePct: number,
  totalMonths: number
): LoanEmiResult {
  const safeP = Math.max(0, Number.isFinite(principal) ? principal : 0);
  const safeRate = Math.max(0, Number.isFinite(annualRatePct) ? annualRatePct : 0);
  const safeMonths = Math.max(
    1,
    Math.min(480, Math.round(Number.isFinite(totalMonths) ? totalMonths : 12))
  );

  const monthlyRate = safeRate / 12 / 100;
  let monthlyEmi = 0;

  if (safeP > 0) {
    if (monthlyRate === 0) {
      monthlyEmi = safeP / safeMonths;
    } else {
      const factor = Math.pow(1 + monthlyRate, safeMonths);
      monthlyEmi = (safeP * monthlyRate * factor) / (factor - 1);
    }
  }

  const totalPayment = monthlyEmi * safeMonths;
  const totalInterest = Math.max(0, totalPayment - safeP);

  // Build month-by-month amortization and aggregate by year
  const yearlySchedule: LoanYearlyRow[] = [];
  let balance = safeP;
  let yearPrincipal = 0;
  let yearInterest = 0;

  for (let m = 1; m <= safeMonths; m++) {
    const interestForMonth = balance * monthlyRate;
    const principalForMonth = Math.min(balance, Math.max(0, monthlyEmi - interestForMonth));
    balance = Math.max(0, balance - principalForMonth);

    yearPrincipal += principalForMonth;
    yearInterest += interestForMonth;

    if (m % 12 === 0 || m === safeMonths) {
      yearlySchedule.push({
        year: Math.ceil(m / 12),
        principalPaid: yearPrincipal,
        interestPaid: yearInterest,
        totalPaid: yearPrincipal + yearInterest,
        endingBalance: balance,
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }

  return {
    principal: safeP,
    annualRatePct: safeRate,
    totalMonths: safeMonths,
    monthlyEmi,
    totalInterest,
    totalPayment,
    yearlySchedule,
  };
}

export function calculateMonthlyDps(
  monthlyDeposit: number,
  annualRatePct: number,
  years: number,
  compounding: DpsCompounding = 'monthly',
  taxPct = 0
): DpsResult {
  const safeMonthly = Math.max(0, Number.isFinite(monthlyDeposit) ? monthlyDeposit : 0);
  const safeRate = Math.max(0, Number.isFinite(annualRatePct) ? annualRatePct : 0);
  const safeYears = Math.max(
    1,
    Math.min(30, Math.round(Number.isFinite(years) ? years : 5))
  );
  const safeTax = Math.max(0, Math.min(50, Number.isFinite(taxPct) ? taxPct : 0));

  const totalMonths = safeYears * 12;
  const monthlyRate = safeRate / 12 / 100;

  let balance = 0;
  let cumulativeDeposit = 0;
  let accruedQuarterlyInterest = 0;
  const yearlySchedule: DpsYearlyRow[] = [];

  for (let m = 1; m <= totalMonths; m++) {
    // Deposit made at start of each month
    balance += safeMonthly;
    cumulativeDeposit += safeMonthly;

    if (compounding === 'monthly') {
      balance += balance * monthlyRate;
    } else {
      accruedQuarterlyInterest += balance * monthlyRate;
      if (m % 3 === 0 || m === totalMonths) {
        balance += accruedQuarterlyInterest;
        accruedQuarterlyInterest = 0;
      }
    }

    if (m % 12 === 0) {
      const yearNum = m / 12;
      const grossProfitCum = Math.max(0, balance - cumulativeDeposit);
      const netProfitCum = grossProfitCum * (1 - safeTax / 100);
      yearlySchedule.push({
        year: yearNum,
        yearlyDeposit: safeMonthly * 12,
        cumulativeDeposit,
        grossProfitCumulative: grossProfitCum,
        netProfitCumulative: netProfitCum,
        yearEndBalance: cumulativeDeposit + netProfitCum,
      });
    }
  }

  const totalDeposited = safeMonthly * totalMonths;
  const grossProfit = Math.max(0, balance - totalDeposited);
  const taxAmount = grossProfit * (safeTax / 100);
  const netProfit = grossProfit - taxAmount;
  const maturityValue = totalDeposited + netProfit;

  return {
    monthlyDeposit: safeMonthly,
    annualRatePct: safeRate,
    years: safeYears,
    taxPct: safeTax,
    totalDeposited,
    grossProfit,
    taxAmount,
    netProfit,
    maturityValue,
    yearlySchedule,
  };
}

export function calculateSanchaypatra(
  presetId: SanchaypatraTypeId,
  investment: number,
  annualRatePct: number,
  taxPct: number
): SanchaypatraResult {
  const preset = SANCHAYPATRA_PRESETS[presetId];
  const safeInv = Math.max(0, Number.isFinite(investment) ? investment : 0);
  const safeRate = Math.max(0, Number.isFinite(annualRatePct) ? annualRatePct : 0);
  const safeTax = Math.max(0, Math.min(50, Number.isFinite(taxPct) ? taxPct : 0));

  const annualGrossProfit = safeInv * (safeRate / 100);
  const annualTax = annualGrossProfit * (safeTax / 100);
  const annualNetProfit = annualGrossProfit - annualTax;

  let divisor = 1;
  if (preset.payoutFrequency === 'monthly') divisor = 12;
  else if (preset.payoutFrequency === 'quarterly') divisor = 4;

  const periodicGrossProfit = annualGrossProfit / divisor;
  const periodicNetProfit = annualNetProfit / divisor;

  const totalGrossProfit = annualGrossProfit * preset.tenureYears;
  const totalTax = annualTax * preset.tenureYears;
  const totalNetProfit = annualNetProfit * preset.tenureYears;
  const totalMaturityReturn = safeInv + totalNetProfit;

  const yearlySchedule: SanchaypatraYearlyRow[] = Array.from(
    { length: preset.tenureYears },
    (_, idx) => {
      const year = idx + 1;
      const cumulativeNetProfit = annualNetProfit * year;
      return {
        year,
        principal: safeInv,
        annualNetProfit,
        cumulativeNetProfit,
        totalValue: safeInv + cumulativeNetProfit,
      };
    }
  );

  return {
    preset,
    investment: safeInv,
    annualRatePct: safeRate,
    taxPct: safeTax,
    periodicGrossProfit,
    periodicNetProfit,
    totalGrossProfit,
    totalTax,
    totalNetProfit,
    totalMaturityReturn,
    yearlySchedule,
  };
}
