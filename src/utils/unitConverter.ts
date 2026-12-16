/**
 * General Unit Converter Utilities for All-in-One Bangladeshi Unit Converter
 * Supports Length, Weight & Gold (Vori/Ana/Rotti/Mon), Volume & CFT,
 * Temperature, Speed, and Digital Data.
 */

export type UnitCategoryId =
  | 'land'
  | 'length'
  | 'weight'
  | 'volume'
  | 'temperature'
  | 'speed'
  | 'data';

export interface GeneralUnitDef {
  id: string;
  labelEn: string;
  labelBn: string;
  shortUnit: string;
  note: string;
  /** Factor to convert 1 of this unit into the category's base unit (for linear categories). */
  toBaseFactor: number;
}

export interface GeneralCategoryConfig {
  id: Exclude<UnitCategoryId, 'land'>;
  title: string;
  subtitle: string;
  defaultUnitId: string;
  defaultValue: string;
  allowNegative?: boolean;
  units: GeneralUnitDef[];
}

export function formatUnitNumber(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (Math.abs(value) < 1e-12) return '0';
  // Use up to 6 decimal places without trailing zeros; fallback cleanly for huge/tiny numbers
  const abs = Math.abs(value);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-6)) {
    return Number(value.toPrecision(6)).toString();
  }
  return String(Number(value.toFixed(6)));
}

export const GENERAL_UNIT_CATEGORIES: Record<
  Exclude<UnitCategoryId, 'land'>,
  GeneralCategoryConfig
> = {
  length: {
    id: 'length',
    title: 'Length & Distance (দৈর্ঘ্য ও দূরত্ব)',
    subtitle: 'Meter, Feet, Inch, Goj (গজ), Haat (হাত), Kilometer & Mile',
    defaultUnitId: 'm',
    defaultValue: '10',
    units: [
      {
        id: 'm',
        labelEn: 'Meter',
        labelBn: 'মিটার',
        shortUnit: 'm',
        note: 'SI base unit of length',
        toBaseFactor: 1,
      },
      {
        id: 'cm',
        labelEn: 'Centimeter',
        labelBn: 'সেন্টিমিটার',
        shortUnit: 'cm',
        note: '1 m = 100 cm',
        toBaseFactor: 0.01,
      },
      {
        id: 'mm',
        labelEn: 'Millimeter',
        labelBn: 'মিলিমিটার',
        shortUnit: 'mm',
        note: '1 cm = 10 mm',
        toBaseFactor: 0.001,
      },
      {
        id: 'km',
        labelEn: 'Kilometer',
        labelBn: 'কিলোমিটার',
        shortUnit: 'km',
        note: '1 km = 1,000 m',
        toBaseFactor: 1000,
      },
      {
        id: 'ft',
        labelEn: 'Foot',
        labelBn: 'ফুট',
        shortUnit: 'ft',
        note: '1 ft = 12 in = 0.3048 m',
        toBaseFactor: 0.3048,
      },
      {
        id: 'in',
        labelEn: 'Inch',
        labelBn: 'ইঞ্চি',
        shortUnit: 'in',
        note: '1 in = 2.54 cm',
        toBaseFactor: 0.0254,
      },
      {
        id: 'yd',
        labelEn: 'Yard / Goj',
        labelBn: 'গজ',
        shortUnit: 'yd / গজ',
        note: '1 Goj (Yard) = 3 ft = 36 in',
        toBaseFactor: 0.9144,
      },
      {
        id: 'haat',
        labelEn: 'Haat (Cubit)',
        labelBn: 'হাত',
        shortUnit: 'হাত',
        note: 'Traditional BD: 1 Haat = 1.5 ft (18 in)',
        toBaseFactor: 0.4572,
      },
      {
        id: 'mi',
        labelEn: 'Mile',
        labelBn: 'মাইল',
        shortUnit: 'mi',
        note: '1 Mile = 1.60934 km',
        toBaseFactor: 1609.344,
      },
    ],
  },

  weight: {
    id: 'weight',
    title: 'Weight, Gold & Mass (ওজন, স্বর্ণ ও ভর)',
    subtitle: 'Kg, Gram, Maund/Mon (মণ), Vori (ভরি), Ana (আনা), Rotti (রতি) & Pound',
    defaultUnitId: 'kg',
    defaultValue: '1',
    units: [
      {
        id: 'kg',
        labelEn: 'Kilogram',
        labelBn: 'কেজি',
        shortUnit: 'kg',
        note: '1 kg = 1,000 g',
        toBaseFactor: 1,
      },
      {
        id: 'g',
        labelEn: 'Gram',
        labelBn: 'গ্রাম',
        shortUnit: 'g',
        note: 'Standard metric small mass',
        toBaseFactor: 0.001,
      },
      {
        id: 'mg',
        labelEn: 'Milligram',
        labelBn: 'মিলিগ্রাম',
        shortUnit: 'mg',
        note: '1 g = 1,000 mg',
        toBaseFactor: 0.000001,
      },
      {
        id: 'mon',
        labelEn: 'Maund / Mon',
        labelBn: 'মণ (৪০ কেজি)',
        shortUnit: 'মণ',
        note: 'BD Standard Market: 1 Mon = 40 kg',
        toBaseFactor: 40,
      },
      {
        id: 'vori',
        labelEn: 'Vori / Bhori',
        labelBn: 'ভরি (স্বর্ণ)',
        shortUnit: 'ভরি',
        note: 'BD Gold standard: 1 Vori = 11.6638 g',
        toBaseFactor: 0.0116638038,
      },
      {
        id: 'ana',
        labelEn: 'Ana',
        labelBn: 'আনা (স্বর্ণ)',
        shortUnit: 'আনা',
        note: '1 Vori = 16 Ana (~0.729 g)',
        toBaseFactor: 0.0116638038 / 16,
      },
      {
        id: 'rotti',
        labelEn: 'Rotti',
        labelBn: 'রতি (স্বর্ণ)',
        shortUnit: 'রতি',
        note: '1 Ana = 6 Rotti (1 Vori = 96 Rotti)',
        toBaseFactor: 0.0116638038 / 96,
      },
      {
        id: 'lb',
        labelEn: 'Pound',
        labelBn: 'পাউন্ড',
        shortUnit: 'lb',
        note: '1 lb = 453.592 g',
        toBaseFactor: 0.45359237,
      },
      {
        id: 'ton',
        labelEn: 'Metric Ton',
        labelBn: 'মেট্রিক টন',
        shortUnit: 'ton',
        note: '1 Metric Ton = 1,000 kg (25 Mon)',
        toBaseFactor: 1000,
      },
    ],
  },

  volume: {
    id: 'volume',
    title: 'Volume, Liquid & CFT (আয়তন ও তরল)',
    subtitle: 'Liter, mL, Cubic Feet (CFT / ঘনফুট), Cubic Meter & Gallon',
    defaultUnitId: 'l',
    defaultValue: '100',
    units: [
      {
        id: 'l',
        labelEn: 'Liter',
        labelBn: 'লিটার',
        shortUnit: 'L',
        note: '1 L = 1,000 mL',
        toBaseFactor: 1,
      },
      {
        id: 'ml',
        labelEn: 'Milliliter',
        labelBn: 'মিলিলিটার',
        shortUnit: 'mL',
        note: '1 mL = 1 cm³ (cc)',
        toBaseFactor: 0.001,
      },
      {
        id: 'cft',
        labelEn: 'Cubic Foot (CFT)',
        labelBn: 'ঘনফুট',
        shortUnit: 'CFT / cu ft',
        note: 'Construction standard: 1 CFT = 28.3168 L',
        toBaseFactor: 28.316846592,
      },
      {
        id: 'm3',
        labelEn: 'Cubic Meter',
        labelBn: 'ঘন মিটার',
        shortUnit: 'm³',
        note: '1 m³ = 1,000 L (~35.3147 CFT)',
        toBaseFactor: 1000,
      },
      {
        id: 'cuin',
        labelEn: 'Cubic Inch',
        labelBn: 'ঘন ইঞ্চি',
        shortUnit: 'cu in',
        note: '1 CFT = 1,728 cu in',
        toBaseFactor: 0.016387064,
      },
      {
        id: 'gal',
        labelEn: 'US Gallon',
        labelBn: 'গ্যালন (US)',
        shortUnit: 'gal',
        note: '1 US Gal = 3.7854 L',
        toBaseFactor: 3.785411784,
      },
      {
        id: 'floz',
        labelEn: 'Fluid Ounce',
        labelBn: 'ফ্লুইড আউন্স',
        shortUnit: 'fl oz',
        note: '1 US fl oz = 29.5735 mL',
        toBaseFactor: 0.0295735295625,
      },
      {
        id: 'cup',
        labelEn: 'Metric Cup',
        labelBn: 'কাপ (২৫০ মিলি)',
        shortUnit: 'cup',
        note: '1 Metric Cup = 250 mL',
        toBaseFactor: 0.25,
      },
    ],
  },

  temperature: {
    id: 'temperature',
    title: 'Temperature (তাপমাত্রা)',
    subtitle: 'Celsius (°C), Fahrenheit (°F), Kelvin (K) & Rankine (°R)',
    defaultUnitId: 'c',
    defaultValue: '37',
    allowNegative: true,
    units: [
      {
        id: 'c',
        labelEn: 'Celsius',
        labelBn: 'সেলসিয়াস',
        shortUnit: '°C',
        note: 'Water freezes 0°C, boils 100°C',
        toBaseFactor: 1,
      },
      {
        id: 'f',
        labelEn: 'Fahrenheit',
        labelBn: 'ফারেনহাইট',
        shortUnit: '°F',
        note: 'Human body normal ~98.6°F',
        toBaseFactor: 1,
      },
      {
        id: 'k',
        labelEn: 'Kelvin',
        labelBn: 'কেলভিন',
        shortUnit: 'K',
        note: 'SI absolute scale (0°C = 273.15 K)',
        toBaseFactor: 1,
      },
      {
        id: 'r',
        labelEn: 'Rankine',
        labelBn: 'র‍্যাঙ্কিন',
        shortUnit: '°R',
        note: 'Absolute Fahrenheit scale',
        toBaseFactor: 1,
      },
    ],
  },

  speed: {
    id: 'speed',
    title: 'Speed & Velocity (গতিবেগ)',
    subtitle: 'km/h, m/s, mph, Knot & ft/s',
    defaultUnitId: 'kmh',
    defaultValue: '60',
    units: [
      {
        id: 'kmh',
        labelEn: 'Kilometers / Hour',
        labelBn: 'কিমি / ঘণ্টা',
        shortUnit: 'km/h',
        note: 'Road & vehicle speed',
        toBaseFactor: 1 / 3.6,
      },
      {
        id: 'ms',
        labelEn: 'Meters / Second',
        labelBn: 'মিটার / সেকেন্ড',
        shortUnit: 'm/s',
        note: 'SI unit of speed (1 m/s = 3.6 km/h)',
        toBaseFactor: 1,
      },
      {
        id: 'mph',
        labelEn: 'Miles / Hour',
        labelBn: 'মাইল / ঘণ্টা',
        shortUnit: 'mph',
        note: '1 mph = 1.60934 km/h',
        toBaseFactor: 0.44704,
      },
      {
        id: 'knot',
        labelEn: 'Knot',
        labelBn: 'নট (নৌ/বিমান)',
        shortUnit: 'kn',
        note: '1 Knot = 1.852 km/h',
        toBaseFactor: 1852 / 3600,
      },
      {
        id: 'fts',
        labelEn: 'Feet / Second',
        labelBn: 'ফুট / সেকেন্ড',
        shortUnit: 'ft/s',
        note: '1 ft/s = 0.3048 m/s',
        toBaseFactor: 0.3048,
      },
    ],
  },

  data: {
    id: 'data',
    title: 'Digital Storage (ডেটা ও মেমোরি)',
    subtitle: 'Bit, Byte, KB, MB, GB & TB (Binary 1024)',
    defaultUnitId: 'gb',
    defaultValue: '1',
    units: [
      {
        id: 'bit',
        labelEn: 'Bit',
        labelBn: 'বিট',
        shortUnit: 'b',
        note: '1 Byte = 8 Bits',
        toBaseFactor: 0.125,
      },
      {
        id: 'byte',
        labelEn: 'Byte',
        labelBn: 'বাইট',
        shortUnit: 'B',
        note: 'Base digital byte unit',
        toBaseFactor: 1,
      },
      {
        id: 'kb',
        labelEn: 'Kilobyte',
        labelBn: 'কিলোবাইট',
        shortUnit: 'KB',
        note: '1 KB = 1,024 Bytes',
        toBaseFactor: 1024,
      },
      {
        id: 'mb',
        labelEn: 'Megabyte',
        labelBn: 'মেগাবাইট',
        shortUnit: 'MB',
        note: '1 MB = 1,024 KB',
        toBaseFactor: 1024 ** 2,
      },
      {
        id: 'gb',
        labelEn: 'Gigabyte',
        labelBn: 'গিগাবাইট',
        shortUnit: 'GB',
        note: '1 GB = 1,024 MB',
        toBaseFactor: 1024 ** 3,
      },
      {
        id: 'tb',
        labelEn: 'Terabyte',
        labelBn: 'টেরাবাইট',
        shortUnit: 'TB',
        note: '1 TB = 1,024 GB',
        toBaseFactor: 1024 ** 4,
      },
    ],
  },
};

function convertTemperatureAll(
  rawValue: string,
  fromUnit: string
): Record<string, string> {
  const empty: Record<string, string> = { c: '', f: '', k: '', r: '' };
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed === '-') {
    return { ...empty, [fromUnit]: rawValue };
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { ...empty, [fromUnit]: rawValue };
  }

  let celsius: number;
  switch (fromUnit) {
    case 'c':
      celsius = num;
      break;
    case 'f':
      celsius = ((num - 32) * 5) / 9;
      break;
    case 'k':
      celsius = num - 273.15;
      break;
    case 'r':
      celsius = ((num - 491.67) * 5) / 9;
      break;
    default:
      celsius = num;
  }

  return {
    c: fromUnit === 'c' ? rawValue : formatUnitNumber(celsius),
    f: fromUnit === 'f' ? rawValue : formatUnitNumber((celsius * 9) / 5 + 32),
    k: fromUnit === 'k' ? rawValue : formatUnitNumber(celsius + 273.15),
    r:
      fromUnit === 'r'
        ? rawValue
        : formatUnitNumber(((celsius + 273.15) * 9) / 5),
  };
}

export function convertCategoryUnits(
  categoryId: Exclude<UnitCategoryId, 'land'>,
  rawValue: string,
  fromUnitId: string
): Record<string, string> {
  const config = GENERAL_UNIT_CATEGORIES[categoryId];
  const empty: Record<string, string> = {};
  for (const u of config.units) empty[u.id] = '';

  const trimmed = rawValue.trim();
  if (!trimmed) return empty;

  if (categoryId === 'temperature') {
    return convertTemperatureAll(rawValue, fromUnitId);
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num) || (!config.allowNegative && num < 0)) {
    return { ...empty, [fromUnitId]: rawValue };
  }

  const sourceUnit =
    config.units.find((u) => u.id === fromUnitId) ?? config.units[0];
  const baseValue = num * sourceUnit.toBaseFactor;

  const result: Record<string, string> = {};
  for (const u of config.units) {
    result[u.id] =
      u.id === fromUnitId ? rawValue : formatUnitNumber(baseValue / u.toBaseFactor);
  }
  return result;
}
