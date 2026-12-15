/**
 * Bangladeshi Land Area Converter based on standard Bangladesh survey measurements
 * (1 Decimal / শতাংশ = 435.6 sq. ft.).
 */

export type LandUnitId =
  | 'decimal'
  | 'katha'
  | 'bigha'
  | 'acre'
  | 'ojutangsho'
  | 'sqFt'
  | 'sqM'
  | 'gonda';

export type KathaVariant = 'standard_720' | 'exact_165' | 'north_653';

export interface LandUnitDefinition {
  id: LandUnitId;
  labelEn: string;
  labelBn: string;
  shortUnit: string;
  note: string;
}

export const KATHA_VARIANTS: Record<
  KathaVariant,
  { label: string; sqFtPerKatha: number; description: string }
> = {
  standard_720: {
    label: 'Standard Survey (720 sq. ft.)',
    sqFtPerKatha: 720,
    description: '1 Katha = 720 sq. ft. (~1.6529 Decimal), 1 Bigha = 20 Katha (14,400 sq. ft.)',
  },
  exact_165: {
    label: 'Deed Approximation (1.65 Decimal)',
    sqFtPerKatha: 435.6 * 1.65, // 718.74 sq. ft.
    description: '1 Katha = 1.65 Decimal (718.74 sq. ft.), 1 Bigha = 33 Decimal (14,374.8 sq. ft.)',
  },
  north_653: {
    label: '1.5 Decimal Variant (653.4 sq. ft.)',
    sqFtPerKatha: 435.6 * 1.5, // 653.4 sq. ft.
    description: '1 Katha = 1.5 Decimal (653.4 sq. ft.), used in select regional deeds',
  },
};

export const LAND_UNITS: LandUnitDefinition[] = [
  {
    id: 'decimal',
    labelEn: 'Decimal',
    labelBn: 'শতাংশ / শতক',
    shortUnit: 'Decimal',
    note: '1 Decimal = 435.6 sq. ft.',
  },
  {
    id: 'katha',
    labelEn: 'Katha',
    labelBn: 'কাঠা',
    shortUnit: 'Katha',
    note: 'Standard: 720 sq. ft. (~1.65 Decimal)',
  },
  {
    id: 'bigha',
    labelEn: 'Bigha',
    labelBn: 'বিঘা',
    shortUnit: 'Bigha',
    note: '20 Katha (~33 Decimal)',
  },
  {
    id: 'acre',
    labelEn: 'Acre',
    labelBn: 'একর',
    shortUnit: 'Acre',
    note: '100 Decimal = 43,560 sq. ft.',
  },
  {
    id: 'ojutangsho',
    labelEn: 'Ojutangsho',
    labelBn: 'অযুতাংশ',
    shortUnit: 'Ojutangsho',
    note: '1 Decimal = 100 Ojutangsho (4.356 sq. ft.)',
  },
  {
    id: 'sqFt',
    labelEn: 'Square Feet',
    labelBn: 'বর্গফুট',
    shortUnit: 'sq. ft.',
    note: 'Base survey area unit',
  },
  {
    id: 'sqM',
    labelEn: 'Square Meter',
    labelBn: 'বর্গমিটার',
    shortUnit: 'sq. m.',
    note: '1 sq. m. = 10.7639 sq. ft.',
  },
  {
    id: 'gonda',
    labelEn: 'Gonda',
    labelBn: 'গণ্ডা',
    shortUnit: 'Gonda',
    note: '864 sq. ft. (1 Gonda = 2 Kora = 4 Kranti)',
  },
];

const SQ_FT_PER_SQ_M = 1 / (0.3048 * 0.3048); // 10.763910416709722

export function getSqFtFactor(unit: LandUnitId, kathaVariant: KathaVariant): number {
  const kathaSqFt = KATHA_VARIANTS[kathaVariant].sqFtPerKatha;
  switch (unit) {
    case 'sqFt':
      return 1;
    case 'decimal':
      return 435.6;
    case 'ojutangsho':
      return 4.356;
    case 'katha':
      return kathaSqFt;
    case 'bigha':
      return kathaSqFt * 20;
    case 'acre':
      return 43560;
    case 'sqM':
      return SQ_FT_PER_SQ_M;
    case 'gonda':
      return 864;
  }
}

export function formatLandValue(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (value === 0) return '0';
  // Clean floating point noise up to 6 significant decimal digits
  const rounded = Number(value.toFixed(6));
  return String(rounded);
}

export function convertAllLandUnits(
  rawValue: string,
  fromUnit: LandUnitId,
  kathaVariant: KathaVariant = 'standard_720'
): Record<LandUnitId, string> {
  const empty: Record<LandUnitId, string> = {
    decimal: '',
    katha: '',
    bigha: '',
    acre: '',
    ojutangsho: '',
    sqFt: '',
    sqM: '',
    gonda: '',
  };

  const trimmed = rawValue.trim();
  if (!trimmed) return empty;

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { ...empty, [fromUnit]: rawValue };
  }

  const totalSqFt = numeric * getSqFtFactor(fromUnit, kathaVariant);

  return {
    decimal: fromUnit === 'decimal' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('decimal', kathaVariant)),
    katha: fromUnit === 'katha' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('katha', kathaVariant)),
    bigha: fromUnit === 'bigha' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('bigha', kathaVariant)),
    acre: fromUnit === 'acre' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('acre', kathaVariant)),
    ojutangsho: fromUnit === 'ojutangsho' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('ojutangsho', kathaVariant)),
    sqFt: fromUnit === 'sqFt' ? rawValue : formatLandValue(totalSqFt),
    sqM: fromUnit === 'sqM' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('sqM', kathaVariant)),
    gonda: fromUnit === 'gonda' ? rawValue : formatLandValue(totalSqFt / getSqFtFactor('gonda', kathaVariant)),
  };
}
