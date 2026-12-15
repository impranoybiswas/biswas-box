import { toBanglaDigits } from './bengaliCalendar';

export type CurrencyUnit = 'Taka' | 'BDT';
export type BanglaLakhWord = 'লক্ষ' | 'লাখ';

export interface BdtConversionOptions {
  currencyUnit: CurrencyUnit;
  includeOnly: boolean;
  banglaLakhWord: BanglaLakhWord;
}

export interface BdtConversionResult {
  isValid: boolean;
  isZero: boolean;
  sanitizedNumeric: string;
  formattedNumber: string;
  formattedBanglaNumber: string;
  takaPart: bigint;
  poishaPart: number;
  englishWords: string;
  banglaWords: string;
  errorMessage?: string;
}

const EN_ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
] as const;

const EN_TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
] as const;

const BN_NUMBERS_0_TO_99 = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়',
  'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
  'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আঠাশ', 'উনত্রিশ',
  'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'উনচল্লিশ',
  'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'উনপঞ্চাশ',
  'পঞ্চাশ', 'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'উনষাট',
  'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'উনসত্তর',
  'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'উনআশি',
  'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'উননব্বই',
  'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
] as const;

const BANGLA_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/**
 * Strips commas/whitespace and converts Bangla digits to ASCII digits.
 */
export function sanitizeNumericInput(raw: string): string {
  const normalized = raw
    .trim()
    .replace(/[০-৯]/g, (d) => BANGLA_TO_ASCII_DIGITS[d] ?? d)
    .replace(/,/g, '')
    .replace(/\s+/g, '');
  return normalized;
}

/**
 * Formats an integer digit string using South Asian / Bangladeshi comma grouping:
 * e.g. "1250750" -> "12,50,750", "125000000" -> "12,50,00,000".
 */
export function formatIndianIntegerString(intStr: string): string {
  const cleaned = intStr.replace(/^0+(?=\d)/, '') || '0';
  if (cleaned.length <= 3) return cleaned;
  const lastThree = cleaned.slice(-3);
  const rest = cleaned.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

/**
 * Formats a raw input string (integer or decimal) live with Bangladeshi commas.
 */
export function formatBangladeshiInput(raw: string): string {
  const ascii = sanitizeNumericInput(raw);
  if (!ascii) return '';

  const hasDot = ascii.includes('.');
  const [rawInt = '', rawDec = ''] = ascii.split('.');
  const cleanInt = rawInt.replace(/\D/g, '');
  const cleanDec = rawDec.replace(/\D/g, '').slice(0, 2);

  if (!cleanInt && !hasDot) return '';
  const formattedInt = cleanInt ? formatIndianIntegerString(cleanInt) : '0';
  return hasDot ? `${formattedInt}.${cleanDec}` : formattedInt;
}

function twoDigitsToEnglish(n: number): string {
  if (n === 0) return '';
  if (n < 20) return EN_ONES[n];
  const ten = Math.floor(n / 10);
  const unit = n % 10;
  return unit > 0 ? `${EN_TENS[ten]} ${EN_ONES[unit]}` : EN_TENS[ten];
}

function belowCroreToEnglish(n: number): string {
  if (n === 0) return '';
  const parts: string[] = [];

  const lakh = Math.floor(n / 100000);
  const afterLakh = n % 100000;
  const thousand = Math.floor(afterLakh / 1000);
  const afterThousand = afterLakh % 1000;
  const hundred = Math.floor(afterThousand / 100);
  const remainder = afterThousand % 100;

  if (lakh > 0) parts.push(`${twoDigitsToEnglish(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToEnglish(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${EN_ONES[hundred]} Hundred`);
  if (remainder > 0) parts.push(twoDigitsToEnglish(remainder));

  return parts.join(' ');
}

export function bigIntToEnglishSouthAsian(value: bigint): string {
  const zero = BigInt(0);
  if (value === zero) return 'Zero';

  const parts: string[] = [];
  const croreDivisor = BigInt(10000000);
  const crorePart = value / croreDivisor;
  const belowCrore = Number(value % croreDivisor);

  if (crorePart > zero) {
    parts.push(`${bigIntToEnglishSouthAsian(crorePart)} Crore`);
  }
  if (belowCrore > 0) {
    parts.push(belowCroreToEnglish(belowCrore));
  }

  return parts.join(' ');
}

function belowCroreToBangla(n: number, lakhWord: BanglaLakhWord): string {
  if (n === 0) return '';
  const parts: string[] = [];

  const lakh = Math.floor(n / 100000);
  const afterLakh = n % 100000;
  const thousand = Math.floor(afterLakh / 1000);
  const afterThousand = afterLakh % 1000;
  const hundred = Math.floor(afterThousand / 100);
  const remainder = afterThousand % 100;

  if (lakh > 0) parts.push(`${BN_NUMBERS_0_TO_99[lakh]} ${lakhWord}`);
  if (thousand > 0) parts.push(`${BN_NUMBERS_0_TO_99[thousand]} হাজার`);
  if (hundred > 0) parts.push(`${BN_NUMBERS_0_TO_99[hundred]}শত`);
  if (remainder > 0) parts.push(BN_NUMBERS_0_TO_99[remainder]);

  return parts.join(' ');
}

export function bigIntToBanglaSouthAsian(value: bigint, lakhWord: BanglaLakhWord): string {
  const zero = BigInt(0);
  if (value === zero) return BN_NUMBERS_0_TO_99[0];

  const parts: string[] = [];
  const croreDivisor = BigInt(10000000);
  const crorePart = value / croreDivisor;
  const belowCrore = Number(value % croreDivisor);

  if (crorePart > zero) {
    parts.push(`${bigIntToBanglaSouthAsian(crorePart, lakhWord)} কোটি`);
  }
  if (belowCrore > 0) {
    parts.push(belowCroreToBangla(belowCrore, lakhWord));
  }

  return parts.join(' ');
}

/**
 * Converts a BDT numeric string (integer or decimal) into Bangladeshi English and Bangla words.
 */
export function convertBdtToWords(
  rawInput: string,
  options: BdtConversionOptions
): BdtConversionResult {
  const sanitized = sanitizeNumericInput(rawInput);

  if (!sanitized) {
    return {
      isValid: false,
      isZero: true,
      sanitizedNumeric: '',
      formattedNumber: '',
      formattedBanglaNumber: '',
      takaPart: BigInt(0),
      poishaPart: 0,
      englishWords: '',
      banglaWords: '',
    };
  }

  if (!/^\d*\.?\d*$/.test(sanitized) || sanitized === '.') {
    return {
      isValid: false,
      isZero: false,
      sanitizedNumeric: sanitized,
      formattedNumber: rawInput,
      formattedBanglaNumber: toBanglaDigits(rawInput),
      takaPart: BigInt(0),
      poishaPart: 0,
      englishWords: '',
      banglaWords: '',
      errorMessage: 'Please enter a valid non-negative amount (e.g. 12,50,750.50).',
    };
  }

  const [rawInt = '0', rawDec = ''] = sanitized.split('.');
  const cleanInt = rawInt.replace(/^0+(?=\d)/, '') || '0';

  if (cleanInt.length > 21) {
    return {
      isValid: false,
      isZero: false,
      sanitizedNumeric: sanitized,
      formattedNumber: rawInput,
      formattedBanglaNumber: toBanglaDigits(rawInput),
      takaPart: BigInt(0),
      poishaPart: 0,
      englishWords: '',
      banglaWords: '',
      errorMessage: 'Amount is too large (maximum 21 digits supported).',
    };
  }

  // Pad/truncate decimal to 2 digits for Poisha (e.g., .5 -> 50, .05 -> 5)
  const paddedDec = (rawDec + '00').slice(0, 2);
  const takaPart = BigInt(cleanInt);
  const poishaPart = Number(paddedDec);

  const formattedInt = formatIndianIntegerString(cleanInt);
  const formattedNumber =
    rawDec.length > 0 ? `${formattedInt}.${paddedDec}` : formattedInt;
  const formattedBanglaNumber = toBanglaDigits(formattedNumber);

  const onlyEn = options.includeOnly ? ' Only' : '';
  const onlyBn = options.includeOnly ? ' মাত্র' : '';

  const zero = BigInt(0);
  if (takaPart === zero && poishaPart === 0) {
    return {
      isValid: true,
      isZero: true,
      sanitizedNumeric: `${cleanInt}.${paddedDec}`,
      formattedNumber,
      formattedBanglaNumber,
      takaPart,
      poishaPart,
      englishWords: `Zero ${options.currencyUnit}${onlyEn}`,
      banglaWords: `শূন্য টাকা${onlyBn}`,
    };
  }

  const enParts: string[] = [];
  const bnParts: string[] = [];

  if (takaPart > zero) {
    enParts.push(`${bigIntToEnglishSouthAsian(takaPart)} ${options.currencyUnit}`);
    bnParts.push(`${bigIntToBanglaSouthAsian(takaPart, options.banglaLakhWord)} টাকা`);
  }

  if (poishaPart > 0) {
    const poishaEn = `${twoDigitsToEnglish(poishaPart)} Poisha`;
    enParts.push(takaPart > zero ? `and ${poishaEn}` : poishaEn);
    bnParts.push(`${BN_NUMBERS_0_TO_99[poishaPart]} পয়সা`);
  }

  return {
    isValid: true,
    isZero: false,
    sanitizedNumeric: poishaPart > 0 ? `${cleanInt}.${paddedDec}` : cleanInt,
    formattedNumber,
    formattedBanglaNumber,
    takaPart,
    poishaPart,
    englishWords: `${enParts.join(' ')}${onlyEn}`,
    banglaWords: `${bnParts.join(' ')}${onlyBn}`,
  };
}
