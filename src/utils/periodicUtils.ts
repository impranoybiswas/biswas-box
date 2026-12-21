import type { ChemicalElement, ElementCategory, ElementPhase } from '@/types/periodic';

export const CATEGORY_COLORS: Record<
  ElementCategory,
  { accent: string; badge: string; dot: string }
> = {
  'Alkali Metal': {
    accent: 'border-b-rose-500',
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
    dot: 'bg-rose-500',
  },
  'Alkaline Earth': {
    accent: 'border-b-orange-500',
    badge: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/30',
    dot: 'bg-orange-500',
  },
  'Transition Metal': {
    accent: 'border-b-amber-500',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
    dot: 'bg-amber-500',
  },
  'Post-Transition': {
    accent: 'border-b-teal-500',
    badge: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/30',
    dot: 'bg-teal-500',
  },
  Metalloid: {
    accent: 'border-b-cyan-500',
    badge: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    dot: 'bg-cyan-500',
  },
  Nonmetal: {
    accent: 'border-b-emerald-500',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  Halogen: {
    accent: 'border-b-sky-500',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30',
    dot: 'bg-sky-500',
  },
  'Noble Gas': {
    accent: 'border-b-violet-500',
    badge: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/30',
    dot: 'bg-violet-500',
  },
  Lanthanide: {
    accent: 'border-b-pink-500',
    badge: 'bg-pink-500/12 text-pink-700 dark:text-pink-300 border-pink-500/30',
    dot: 'bg-pink-500',
  },
  Actinide: {
    accent: 'border-b-fuchsia-600',
    badge: 'bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30',
    dot: 'bg-fuchsia-600',
  },
};

export function kelvinToCelsius(k: number): number {
  return Number((k - 273.15).toFixed(2));
}

export function getPhaseAtTemperature(
  el: ChemicalElement,
  tempK: number
): ElementPhase | 'Unknown' {
  if (el.meltingPointK === null && el.boilingPointK === null) {
    return el.phaseAtSTP;
  }
  if (el.boilingPointK !== null && tempK >= el.boilingPointK) {
    return 'Gas';
  }
  if (el.meltingPointK !== null && tempK >= el.meltingPointK) {
    return 'Liquid';
  }
  if (el.meltingPointK !== null && tempK < el.meltingPointK) {
    return 'Solid';
  }
  return el.phaseAtSTP;
}

export function getHeatmapBgStyle(
  value: number | null,
  min: number,
  max: number
): string | undefined {
  if (value === null || !Number.isFinite(value)) return undefined;
  const t = Math.max(0, Math.min(1, (value - min) / Math.max(0.0001, max - min)));
  const hue = Math.round(210 - t * 195); // cool blue -> warm red/amber
  return `hsla(${hue}, 82%, 52%, 0.24)`;
}

/**
 * Parse a chemical formula such as `H2SO4`, `C6H12O6`, `Ca(OH)2`, or `Al2(SO4)3`
 * into an element-symbol -> atom-count map.
 */
export function parseChemicalFormula(formula: string): Record<string, number> {
  const cleaned = formula.replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Enter a chemical formula (e.g. H2SO4 or Ca(OH)2).');
  }

  let index = 0;

  const parseGroup = (): Record<string, number> => {
    const counts: Record<string, number> = {};

    while (index < cleaned.length) {
      const ch = cleaned[index];

      if (ch === ')' || ch === ']') {
        index += 1;
        return counts;
      }

      if (ch === '(' || ch === '[') {
        index += 1;
        const inner = parseGroup();
        const mult = parseNumber();
        for (const [sym, cnt] of Object.entries(inner)) {
          counts[sym] = (counts[sym] ?? 0) + cnt * mult;
        }
        continue;
      }

      if (/[A-Z]/.test(ch)) {
        let sym = ch;
        index += 1;
        while (index < cleaned.length && /[a-z]/.test(cleaned[index])) {
          sym += cleaned[index];
          index += 1;
        }
        const mult = parseNumber();
        counts[sym] = (counts[sym] ?? 0) + mult;
        continue;
      }

      throw new Error(`Unexpected character "${ch}" at position ${index + 1}.`);
    }

    return counts;
  };

  const parseNumber = (): number => {
    const start = index;
    while (index < cleaned.length && /[0-9]/.test(cleaned[index])) {
      index += 1;
    }
    if (start === index) return 1;
    const num = Number(cleaned.slice(start, index));
    return num > 0 ? num : 1;
  };

  const result = parseGroup();
  if (Object.keys(result).length === 0) {
    throw new Error('No valid elements found in formula.');
  }
  return result;
}

export interface MolarMassBreakdownItem {
  element: ChemicalElement;
  count: number;
  subtotal: number;
  percent: number;
}

export interface MolarMassResult {
  totalMass: number;
  breakdown: MolarMassBreakdownItem[];
}

export function calculateMolarMass(
  formula: string,
  elements: ChemicalElement[]
): MolarMassResult {
  const counts = parseChemicalFormula(formula);
  const bySymbol = new Map<string, ChemicalElement>();
  for (const el of elements) {
    bySymbol.set(el.symbol, el);
  }

  let totalMass = 0;
  const items: Array<{ element: ChemicalElement; count: number; subtotal: number }> = [];

  for (const [sym, count] of Object.entries(counts)) {
    const el = bySymbol.get(sym);
    if (!el) {
      throw new Error(`Unknown element symbol "${sym}".`);
    }
    const subtotal = el.atomicMass * count;
    totalMass += subtotal;
    items.push({ element: el, count, subtotal });
  }

  return {
    totalMass,
    breakdown: items.map((item) => ({
      ...item,
      percent: totalMass > 0 ? (item.subtotal / totalMass) * 100 : 0,
    })),
  };
}
