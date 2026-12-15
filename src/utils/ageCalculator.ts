/**
 * Exact Age Calculator following Bangladeshi government job application rules
 * (BPSC / Teletalk / Bank / Ministry circular standards).
 */

export interface AgeBreakdown {
  years: number;
  months: number;
  days: number;
}

export interface AgeEligibilityResult {
  maxAgeYears: number;
  isEligible: boolean;
  differenceDays: number;
  differenceBreakdown: AgeBreakdown;
}

export interface AgeCalculationResult {
  isValid: boolean;
  errorMessage?: string;
  age: AgeBreakdown;
  formattedAge: string;
  totalMonths: number;
  totalWeeks: number;
  remainingWeekDays: number;
  totalDays: number;
  totalHours: number;
  bornWeekday: string;
  nextBirthdayDays: number;
  nextBirthdayDateFormatted: string;
  upcomingAge: number;
  eligibility?: AgeEligibilityResult;
}

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export interface ParsedCalendarDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export function daysInMonthUTC(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= daysInMonthUTC(year, month);
}

/**
 * Parses either YYYY-MM-DD (native <input type="date">) or DD/MM/YYYY (or DD-MM-YYYY).
 */
export function parseFlexibleDate(raw: string): ParsedCalendarDate | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return isValidCalendarDate(year, month, day) ? { year, month, day } : null;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return isValidCalendarDate(year, month, day) ? { year, month, day } : null;
  }

  return null;
}

export function toISODateString(d: ParsedCalendarDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(
    d.day
  ).padStart(2, '0')}`;
}

export function toDMYDateString(d: ParsedCalendarDate): string {
  return `${String(d.day).padStart(2, '0')}/${String(d.month).padStart(2, '0')}/${String(
    d.year
  ).padStart(4, '0')}`;
}

export function getTodayParsedDate(): ParsedCalendarDate {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function toUTCMidnightMs(d: ParsedCalendarDate): number {
  return Date.UTC(d.year, d.month - 1, d.day);
}

function diffCalendarDates(
  start: ParsedCalendarDate,
  end: ParsedCalendarDate
): AgeBreakdown {
  let years = end.year - start.year;
  let months = end.month - start.month;
  let days = end.day - start.day;

  let borrowYear = end.year;
  let borrowMonth = end.month;

  while (days < 0) {
    borrowMonth -= 1;
    if (borrowMonth === 0) {
      borrowMonth = 12;
      borrowYear -= 1;
    }
    const prevMonthDays = daysInMonthUTC(borrowYear, borrowMonth);
    days += prevMonthDays;
    months -= 1;
  }

  while (months < 0) {
    months += 12;
    years -= 1;
  }

  return { years, months, days };
}

export function calculateExactAge(
  dobStr: string,
  targetStr: string,
  maxAgeYears?: number
): AgeCalculationResult {
  const dob = parseFlexibleDate(dobStr);
  const target = parseFlexibleDate(targetStr);

  const emptyResult: AgeCalculationResult = {
    isValid: false,
    age: { years: 0, months: 0, days: 0 },
    formattedAge: '',
    totalMonths: 0,
    totalWeeks: 0,
    remainingWeekDays: 0,
    totalDays: 0,
    totalHours: 0,
    bornWeekday: '',
    nextBirthdayDays: 0,
    nextBirthdayDateFormatted: '',
    upcomingAge: 0,
  };

  if (!dob) {
    return {
      ...emptyResult,
      errorMessage: 'Please enter a valid Date of Birth (DD/MM/YYYY).',
    };
  }
  if (!target) {
    return {
      ...emptyResult,
      errorMessage: 'Please enter a valid Target / Cut-off Date (DD/MM/YYYY).',
    };
  }

  const dobMs = toUTCMidnightMs(dob);
  const targetMs = toUTCMidnightMs(target);

  if (targetMs < dobMs) {
    return {
      ...emptyResult,
      errorMessage: 'Target date cannot be earlier than the Date of Birth.',
    };
  }

  const age = diffCalendarDates(dob, target);
  const totalDays = Math.round((targetMs - dobMs) / 86400000);
  const totalWeeks = Math.floor(totalDays / 7);
  const remainingWeekDays = totalDays % 7;
  const totalMonths = age.years * 12 + age.months;
  const totalHours = totalDays * 24;

  const dobUTC = new Date(dobMs);
  const bornWeekday = WEEKDAYS[dobUTC.getUTCDay()];

  // Next birthday relative to target date
  let nextBdayYear = target.year;
  const candidateDay = Math.min(dob.day, daysInMonthUTC(nextBdayYear, dob.month));
  let nextBdayMs = Date.UTC(nextBdayYear, dob.month - 1, candidateDay);
  if (nextBdayMs <= targetMs) {
    nextBdayYear += 1;
    const nextCandidateDay = Math.min(dob.day, daysInMonthUTC(nextBdayYear, dob.month));
    nextBdayMs = Date.UTC(nextBdayYear, dob.month - 1, nextCandidateDay);
  }
  const nextBirthdayDays = Math.round((nextBdayMs - targetMs) / 86400000);
  const nextBdayDate = new Date(nextBdayMs);
  const nextBirthdayDateFormatted = nextBdayDate.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const upcomingAge = nextBdayYear - dob.year;

  let eligibility: AgeEligibilityResult | undefined;
  if (typeof maxAgeYears === 'number' && maxAgeYears > 0) {
    const cutoffYear = dob.year + maxAgeYears;
    const cutoffDay = Math.min(dob.day, daysInMonthUTC(cutoffYear, dob.month));
    const cutoffDate: ParsedCalendarDate = {
      year: cutoffYear,
      month: dob.month,
      day: cutoffDay,
    };
    const cutoffMs = toUTCMidnightMs(cutoffDate);
    const isEligible = targetMs <= cutoffMs;
    const differenceDays = Math.abs(Math.round((targetMs - cutoffMs) / 86400000));
    const differenceBreakdown = isEligible
      ? diffCalendarDates(target, cutoffDate)
      : diffCalendarDates(cutoffDate, target);

    eligibility = {
      maxAgeYears,
      isEligible,
      differenceDays,
      differenceBreakdown,
    };
  }

  const formattedAge = `${age.years} Years, ${age.months} Months, ${age.days} Days`;

  return {
    isValid: true,
    age,
    formattedAge,
    totalMonths,
    totalWeeks,
    remainingWeekDays,
    totalDays,
    totalHours,
    bornWeekday,
    nextBirthdayDays,
    nextBirthdayDateFormatted,
    upcomingAge,
    eligibility,
  };
}
