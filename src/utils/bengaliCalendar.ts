/**
 * West Bengal / Indian Panjika (Suryasiddhanta / Nirayana) Bengali Calendar Calculator.
 *
 * Unlike the revised Bangladesh calendar (which uses fixed month lengths starting on April 14),
 * the traditional Indian / West Bengal Panjika determines each month boundary astronomically
 * from the Sun's sidereal (Nirayana) ingress into each 30° Rashi (Sankranti), evaluated
 * against IST (UTC+05:30). Month lengths naturally vary between 29 and 32 days.
 */

export interface BengaliDateInfo {
  day: number;
  dayBangla: string;
  monthIndex: number; // 0 = Boishakh ... 11 = Chaitra
  monthNameBangla: string;
  monthNameEnglish: string;
  year: number;
  yearBangla: string;
  weekdayBangla: string;
  weekdayEnglish: string;
  seasonBangla: string;
  seasonEnglish: string;
  monthLength: number;
  rashiNameBangla: string;
  rashiNameEnglish: string;
  formattedBangla: string;
  formattedEnglish: string;
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

const BENGALI_MONTHS = [
  { bn: 'বৈশাখ', en: 'Boishakh', rashiBn: 'মেষ', rashiEn: 'Mesha', seasonBn: 'গ্রীষ্ম', seasonEn: 'Summer (Grishma)' },
  { bn: 'জ্যৈষ্ঠ', en: 'Joishtho', rashiBn: 'বৃষ', rashiEn: 'Vrishabha', seasonBn: 'গ্রীষ্ম', seasonEn: 'Summer (Grishma)' },
  { bn: 'আষাঢ়', en: 'Asharh', rashiBn: 'মিথুন', rashiEn: 'Mithuna', seasonBn: 'বর্ষা', seasonEn: 'Monsoon (Barsha)' },
  { bn: 'শ্রাবণ', en: 'Shrabon', rashiBn: 'কর্কট', rashiEn: 'Karkata', seasonBn: 'বর্ষা', seasonEn: 'Monsoon (Barsha)' },
  { bn: 'ভাদ্র', en: 'Bhadro', rashiBn: 'সিংহ', rashiEn: 'Simha', seasonBn: 'শরৎ', seasonEn: 'Autumn (Sharat)' },
  { bn: 'আশ্বিন', en: 'Ashwin', rashiBn: 'কন্যা', rashiEn: 'Kanya', seasonBn: 'শরৎ', seasonEn: 'Autumn (Sharat)' },
  { bn: 'কার্তিক', en: 'Kartik', rashiBn: 'তুলা', rashiEn: 'Tula', seasonBn: 'হেমন্ত', seasonEn: 'Late Autumn (Hemanta)' },
  { bn: 'অগ্রহায়ণ', en: 'Agrahayan', rashiBn: 'বৃশ্চিক', rashiEn: 'Vrishchika', seasonBn: 'হেমন্ত', seasonEn: 'Late Autumn (Hemanta)' },
  { bn: 'পৌষ', en: 'Poush', rashiBn: 'ধনু', rashiEn: 'Dhanu', seasonBn: 'শীত', seasonEn: 'Winter (Sheet)' },
  { bn: 'মাঘ', en: 'Magh', rashiBn: 'মকর', rashiEn: 'Makara', seasonBn: 'শীত', seasonEn: 'Winter (Sheet)' },
  { bn: 'ফাল্গুন', en: 'Falgun', rashiBn: 'কুম্ভ', rashiEn: 'Kumbha', seasonBn: 'বসন্ত', seasonEn: 'Spring (Basanta)' },
  { bn: 'চৈত্র', en: 'Chaitra', rashiBn: 'মীন', rashiEn: 'Meena', seasonBn: 'বসন্ত', seasonEn: 'Spring (Basanta)' },
] as const;

const BENGALI_WEEKDAYS = [
  { bn: 'রবিবার', en: 'Sunday' },
  { bn: 'সোমবার', en: 'Monday' },
  { bn: 'মঙ্গলবার', en: 'Tuesday' },
  { bn: 'বুধবার', en: 'Wednesday' },
  { bn: 'বৃহস্পতিবার', en: 'Thursday' },
  { bn: 'শুক্রবার', en: 'Friday' },
  { bn: 'শনিবার', en: 'Saturday' },
] as const;

export function toBanglaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)]);
}

function toJulianDay(year: number, month: number, day: number, utHours = 0): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    utHours / 24 +
    b -
    1524.5
  );
}

/**
 * Computes the apparent sidereal (Nirayana) solar longitude in degrees [0, 360)
 * using Meeus solar theory and Lahiri (Chitra Paksha) Ayanamsa.
 */
function getNirayanaSolarLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360;
  const M = ((357.52911 + 35999.05029 * T - 0.0001537 * T * T) * Math.PI) / 180;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  const trueLon = L0 + C;
  const omega = ((125.04 - 1934.136 * T) * Math.PI) / 180;
  const apparentLon = trueLon - 0.00569 - 0.00478 * Math.sin(omega);

  // Chitra Paksha (Lahiri) Ayanamsa: 23°51'11" at J2000.0 + precession ~50.290966"/yr
  const ayanamsa = 23.853056 + (50.290966 * ((jd - 2451545.0) / 365.25)) / 3600.0;
  return (((apparentLon - ayanamsa) % 360) + 360) % 360;
}

/**
 * Returns the Rashi index (0 = Mesha/Boishakh ... 11 = Meena/Chaitra)
 * at 00:00 IST (-5.5h UT) of the given Gregorian civil date.
 */
function getRashiAtMidnightIST(year: number, month: number, day: number): number {
  const jdMidnightIST = toJulianDay(year, month, day, -5.5);
  const lon = getNirayanaSolarLongitude(jdMidnightIST);
  return Math.floor(lon / 30) % 12;
}

function shiftGregorianDate(year: number, month: number, day: number, offsetDays: number): {
  year: number;
  month: number;
  day: number;
} {
  const dt = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

/**
 * Calculates the Indian / West Bengal Panjika Bengali date for a given local Date.
 */
export function getWestBengalBengaliDate(date: Date = new Date()): BengaliDateInfo {
  const gYear = date.getFullYear();
  const gMonth = date.getMonth() + 1;
  const gDay = date.getDate();
  const weekdayIdx = date.getDay();

  const monthIndex = getRashiAtMidnightIST(gYear, gMonth, gDay);

  // Walk backwards up to 34 days to find the exact 1st day of this Rashi month
  let daysBefore = 0;
  for (let offset = 1; offset <= 34; offset++) {
    const prev = shiftGregorianDate(gYear, gMonth, gDay, -offset);
    if (getRashiAtMidnightIST(prev.year, prev.month, prev.day) !== monthIndex) {
      break;
    }
    daysBefore = offset;
  }

  // Walk forwards up to 34 days to determine total length of this Bengali month
  let daysAfter = 0;
  for (let offset = 1; offset <= 34; offset++) {
    const next = shiftGregorianDate(gYear, gMonth, gDay, offset);
    if (getRashiAtMidnightIST(next.year, next.month, next.day) !== monthIndex) {
      break;
    }
    daysAfter = offset;
  }

  const bengaliDay = daysBefore + 1;
  const monthLength = daysBefore + 1 + daysAfter;

  // Bangabda starts at Mesha Sankranti (monthIndex 0) in mid-April.
  // Months 8..11 (Poush..Chaitra) occurring in Jan..Apr belong to gYear - 594.
  const bengaliYear = gMonth < 4 || (gMonth === 4 && monthIndex >= 8) ? gYear - 594 : gYear - 593;

  const monthMeta = BENGALI_MONTHS[monthIndex];
  const weekdayMeta = BENGALI_WEEKDAYS[weekdayIdx];
  const dayBangla = toBanglaDigits(bengaliDay);
  const yearBangla = toBanglaDigits(bengaliYear);

  return {
    day: bengaliDay,
    dayBangla,
    monthIndex,
    monthNameBangla: monthMeta.bn,
    monthNameEnglish: monthMeta.en,
    year: bengaliYear,
    yearBangla,
    weekdayBangla: weekdayMeta.bn,
    weekdayEnglish: weekdayMeta.en,
    seasonBangla: monthMeta.seasonBn,
    seasonEnglish: monthMeta.seasonEn,
    monthLength,
    rashiNameBangla: monthMeta.rashiBn,
    rashiNameEnglish: monthMeta.rashiEn,
    formattedBangla: `${dayBangla} ${monthMeta.bn} ${yearBangla}`,
    formattedEnglish: `${bengaliDay} ${monthMeta.en} ${bengaliYear}`,
  };
}
