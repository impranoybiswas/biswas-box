import { formatIndianIntegerString } from './bdtToWords';

export interface DiscountResult {
  originalPrice: number;
  primaryDiscountPct: number;
  extraDiscountPct: number;
  primarySavings: number;
  extraSavings: number;
  totalSavings: number;
  finalPrice: number;
  effectiveDiscountPct: number;
}

export type VatMode = 'add' | 'remove';

export interface VatResult {
  mode: VatMode;
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
  vatRatePct: number;
}

export interface PercentageChangeResult {
  percentChange: number;
  absoluteDiff: number;
  direction: 'increase' | 'decrease' | 'none';
}

export function formatBdtCurrency(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const absVal = Math.abs(value);
  const fixed = absVal.toFixed(maxDecimals);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = formatIndianIntegerString(intPart);
  if (!decPart || /^0+$/.test(decPart)) {
    return `${sign}${formattedInt}`;
  }
  const trimmedDec = decPart.replace(/0+$/, '');
  return `${sign}${formattedInt}.${trimmedDec}`;
}

export function calculateSequentialDiscount(
  originalPrice: number,
  primaryDiscountPct: number,
  extraDiscountPct = 0
): DiscountResult {
  const safePrice = Math.max(0, Number.isFinite(originalPrice) ? originalPrice : 0);
  const safePrimary = Math.max(
    0,
    Math.min(100, Number.isFinite(primaryDiscountPct) ? primaryDiscountPct : 0)
  );
  const safeExtra = Math.max(
    0,
    Math.min(100, Number.isFinite(extraDiscountPct) ? extraDiscountPct : 0)
  );

  const primarySavings = safePrice * (safePrimary / 100);
  const afterPrimary = safePrice - primarySavings;
  const extraSavings = afterPrimary * (safeExtra / 100);
  const finalPrice = afterPrimary - extraSavings;
  const totalSavings = safePrice - finalPrice;
  const effectiveDiscountPct = safePrice > 0 ? (totalSavings / safePrice) * 100 : 0;

  return {
    originalPrice: safePrice,
    primaryDiscountPct: safePrimary,
    extraDiscountPct: safeExtra,
    primarySavings,
    extraSavings,
    totalSavings,
    finalPrice,
    effectiveDiscountPct,
  };
}

export function calculateVat(
  amount: number,
  vatRatePct: number,
  mode: VatMode
): VatResult {
  const safeAmount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const safeRate = Math.max(0, Number.isFinite(vatRatePct) ? vatRatePct : 0);

  if (mode === 'add') {
    const vatAmount = safeAmount * (safeRate / 100);
    return {
      mode,
      netAmount: safeAmount,
      vatAmount,
      grossAmount: safeAmount + vatAmount,
      vatRatePct: safeRate,
    };
  }

  // Extract VAT from VAT-inclusive gross amount: Net = Gross / (1 + Rate/100)
  const divisor = 1 + safeRate / 100;
  const netAmount = divisor > 0 ? safeAmount / divisor : safeAmount;
  const vatAmount = safeAmount - netAmount;

  return {
    mode,
    netAmount,
    vatAmount,
    grossAmount: safeAmount,
    vatRatePct: safeRate,
  };
}

export function percentOfNumber(xPercent: number, yNumber: number): number {
  if (!Number.isFinite(xPercent) || !Number.isFinite(yNumber)) return 0;
  return (xPercent / 100) * yNumber;
}

export function whatPercentOf(xPart: number, yWhole: number): number | null {
  if (!Number.isFinite(xPart) || !Number.isFinite(yWhole) || yWhole === 0) {
    return null;
  }
  return (xPart / yWhole) * 100;
}

export function calculatePercentageChange(
  oldValue: number,
  newValue: number
): PercentageChangeResult | null {
  if (!Number.isFinite(oldValue) || !Number.isFinite(newValue) || oldValue === 0) {
    return null;
  }
  const absoluteDiff = newValue - oldValue;
  const percentChange = (absoluteDiff / Math.abs(oldValue)) * 100;
  const direction: PercentageChangeResult['direction'] =
    absoluteDiff > 0 ? 'increase' : absoluteDiff < 0 ? 'decrease' : 'none';

  return {
    percentChange,
    absoluteDiff,
    direction,
  };
}

export function reversePercentageBase(xPart: number, yPercent: number): number | null {
  if (!Number.isFinite(xPart) || !Number.isFinite(yPercent) || yPercent === 0) {
    return null;
  }
  return (xPart * 100) / yPercent;
}
