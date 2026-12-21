/**
 * Pure client-side color math, multi-format conversion (HEX, RGB, HSL, CMYK, OKLCH),
 * harmonious palette generation, Tailwind-style shade ramps, WCAG contrast, and PNG export.
 */

export type HarmonyMode =
  | 'balanced'
  | 'analogous'
  | 'complementary'
  | 'triadic'
  | 'split-complementary'
  | 'monochromatic'
  | 'pastel'
  | 'dark-slate';

export interface PaletteSwatch {
  id: string;
  hex: string;
  locked: boolean;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export interface CmykColor {
  c: number;
  m: number;
  y: number;
  k: number;
}

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export interface FormattedColorSet {
  hex: string;
  rgb: string;
  hsl: string;
  cmyk: string;
  oklch: string;
}

export const DEFAULT_PALETTE: PaletteSwatch[] = [
  { id: 'swatch-1', hex: '#0f172a', locked: false },
  { id: 'swatch-2', hex: '#059669', locked: false },
  { id: 'swatch-3', hex: '#34d399', locked: false },
  { id: 'swatch-4', hex: '#e2e8f0', locked: false },
  { id: 'swatch-5', hex: '#f8fafc', locked: false },
];

export const HARMONY_MODES: Array<{ value: HarmonyMode; label: string }> = [
  { value: 'balanced', label: 'Random / Balanced' },
  { value: 'analogous', label: 'Analogous' },
  { value: 'complementary', label: 'Complementary' },
  { value: 'triadic', label: 'Triadic' },
  { value: 'split-complementary', label: 'Split-Complementary' },
  { value: 'monochromatic', label: 'Monochromatic' },
  { value: 'pastel', label: 'Pastel' },
  { value: 'dark-slate', label: 'Dark UI / Slate' },
];

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function wrapHue(h: number): number {
  return ((h % 360) + 360) % 360;
}

export function normalizeHex(hex: string): string | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toLowerCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex) ?? '#000000';
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }

  return {
    h: Math.round(wrapHue(h)),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = wrapHue(h) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  if (sn === 0) {
    const val = Math.round(ln * 255);
    return { r: val, g: val, b: val };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export function rgbToCmyk(r: number, g: number, b: number): CmykColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1 - 1e-6) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const c = ((1 - rn - k) / (1 - k)) * 100;
  const m = ((1 - gn - k) / (1 - k)) * 100;
  const y = ((1 - bn - k) / (1 - k)) * 100;
  return {
    c: Math.round(c),
    m: Math.round(m),
    y: Math.round(y),
    k: Math.round(k * 100),
  };
}

export function cmykToRgb(c: number, m: number, y: number, k: number): RgbColor {
  const cn = clamp(c, 0, 100) / 100;
  const mn = clamp(m, 0, 100) / 100;
  const yn = clamp(y, 0, 100) / 100;
  const kn = clamp(k, 0, 100) / 100;
  return {
    r: Math.round(255 * (1 - cn) * (1 - kn)),
    g: Math.round(255 * (1 - mn) * (1 - kn)),
    b: Math.round(255 * (1 - yn) * (1 - kn)),
  };
}

function srgbToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(lin: number): number {
  const c = clamp(lin, 0, 1);
  const srgb = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(srgb * 255);
}

export function rgbToOklch(r: number, g: number, b: number): OklchColor {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bOk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(a * a + bOk * bOk);
  let H = (Math.atan2(bOk, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: Number((L * 100).toFixed(1)),
    c: Number(C.toFixed(3)),
    h: Math.round(C < 0.0005 ? 0 : H),
  };
}

export function oklchToRgb(lPercent: number, c: number, h: number): RgbColor {
  const L = clamp(lPercent, 0, 100) / 100;
  const C = Math.max(0, c);
  const hRad = (h * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const bOk = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * bOk;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * bOk;
  const s_ = L - 0.0894841775 * a - 1.291485548 * bOk;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgb(lr),
    g: linearToSrgb(lg),
    b: linearToSrgb(lb),
  };
}

/**
 * Parse HEX, RGB, HSL, CMYK, or OKLCH string into normalized `#rrggbb` hex.
 */
export function parseColorInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const hexAttempt = normalizeHex(trimmed);
  if (hexAttempt) return hexAttempt;

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i
  );
  if (rgbMatch) {
    return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
  }

  const hslMatch = trimmed.match(
    /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%?\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%?(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i
  );
  if (hslMatch) {
    return hslToHex(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
  }

  const cmykMatch = trimmed.match(
    /^cmyk\(\s*(\d{1,3})%?\s*,\s*(\d{1,3})%?\s*,\s*(\d{1,3})%?\s*,\s*(\d{1,3})%?\s*\)$/i
  );
  if (cmykMatch) {
    const { r, g, b } = cmykToRgb(
      Number(cmykMatch[1]),
      Number(cmykMatch[2]),
      Number(cmykMatch[3]),
      Number(cmykMatch[4])
    );
    return rgbToHex(r, g, b);
  }

  const oklchMatch = trimmed.match(
    /^oklch\(\s*(\d+(?:\.\d+)?)(%?)\s+(\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:deg)?\s*\)$/i
  );
  if (oklchMatch) {
    const rawL = Number(oklchMatch[1]);
    const lPercent = oklchMatch[2] === '%' || rawL > 1 ? rawL : rawL * 100;
    const { r, g, b } = oklchToRgb(lPercent, Number(oklchMatch[3]), Number(oklchMatch[4]));
    return rgbToHex(r, g, b);
  }

  return null;
}

export function formatColorAll(hex: string): FormattedColorSet {
  const norm = normalizeHex(hex) ?? '#10b981';
  const { r, g, b } = hexToRgb(norm);
  const hsl = rgbToHsl(r, g, b);
  const cmyk = rgbToCmyk(r, g, b);
  const oklch = rgbToOklch(r, g, b);

  return {
    hex: norm,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
    cmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
    oklch: `oklch(${oklch.l}% ${oklch.c} ${oklch.h})`,
  };
}

/**
 * Generate a 50-950 Tailwind-style shade & tint ramp for any hex color.
 */
export function generateShadeRamp(hex: string): Array<{ stop: number; hex: string }> {
  const { r, g, b } = hexToRgb(hex);
  const { h, s } = rgbToHsl(r, g, b);
  const stops: Array<{ stop: number; l: number }> = [
    { stop: 50, l: 96 },
    { stop: 100, l: 91 },
    { stop: 200, l: 82 },
    { stop: 300, l: 71 },
    { stop: 400, l: 58 },
    { stop: 500, l: 47 },
    { stop: 600, l: 38 },
    { stop: 700, l: 30 },
    { stop: 800, l: 22 },
    { stop: 900, l: 15 },
    { stop: 950, l: 9 },
  ];

  return stops.map(({ stop, l }) => ({
    stop,
    hex: hslToHex(h, Math.max(s, 12), l),
  }));
}

/**
 * WCAG 2.1 relative luminance and contrast ratio.
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

export function getContrastRatio(hex1: string, hex2: string): number {
  const l1 = getRelativeLuminance(hex1);
  const l2 = getRelativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getAccessibleTextColor(bgHex: string): '#0f172a' | '#ffffff' {
  const whiteContrast = getContrastRatio(bgHex, '#ffffff');
  const darkContrast = getContrastRatio(bgHex, '#0f172a');
  return whiteContrast >= darkContrast ? '#ffffff' : '#0f172a';
}

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Generate a harmonious palette of `count` swatches while preserving locked swatches.
 */
export function generateHarmoniousPalette(
  count: number,
  mode: HarmonyMode,
  existing?: PaletteSwatch[]
): PaletteSwatch[] {
  const baseHue = Math.floor(Math.random() * 360);
  const result: PaletteSwatch[] = [];

  for (let i = 0; i < count; i += 1) {
    const prev = existing?.[i];
    if (prev?.locked) {
      result.push(prev);
      continue;
    }

    let h = baseHue;
    let s = 68;
    let l = 50;

    switch (mode) {
      case 'analogous':
        h = wrapHue(baseHue + (i - Math.floor(count / 2)) * 26 + randBetween(-6, 6));
        s = randBetween(55, 82);
        l = randBetween(36, 72);
        break;

      case 'complementary':
        h = wrapHue(i % 2 === 0 ? baseHue + randBetween(-10, 10) : baseHue + 180 + randBetween(-10, 10));
        s = randBetween(58, 84);
        l = 32 + (i / Math.max(count - 1, 1)) * 42;
        break;

      case 'triadic':
        h = wrapHue(baseHue + (i % 3) * 120 + randBetween(-8, 8));
        s = randBetween(58, 82);
        l = randBetween(36, 68);
        break;

      case 'split-complementary': {
        const offsets = [0, 150, 210, 25, 180];
        h = wrapHue(baseHue + offsets[i % offsets.length] + randBetween(-6, 6));
        s = randBetween(55, 80);
        l = randBetween(35, 70);
        break;
      }

      case 'monochromatic':
        h = wrapHue(baseHue + randBetween(-4, 4));
        s = randBetween(42, 78);
        l = 18 + (i / Math.max(count - 1, 1)) * 68;
        break;

      case 'pastel':
        h = wrapHue(baseHue + i * 48 + randBetween(-12, 12));
        s = randBetween(52, 78);
        l = randBetween(76, 89);
        break;

      case 'dark-slate':
        h = wrapHue(baseHue + i * 18);
        s = i === 2 ? randBetween(62, 82) : randBetween(12, 28);
        l = i === 2 ? randBetween(48, 60) : 10 + i * 14;
        break;

      case 'balanced':
      default: {
        const goldenAngle = 137.508;
        h = wrapHue(baseHue + i * goldenAngle + randBetween(-15, 15));
        s = randBetween(52, 84);
        l = 24 + (i / Math.max(count - 1, 1)) * 54;
        break;
      }
    }

    result.push({
      id: prev?.id ?? `swatch-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      hex: hslToHex(h, s, l),
      locked: false,
    });
  }

  return result;
}

export function exportPaletteCssVariables(hexes: string[]): string {
  const lines = hexes.map((hex, i) => `  --color-${i + 1}: ${hex};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function exportPaletteTailwindConfig(hexes: string[]): string {
  const entries = hexes.map((hex, i) => `        palette${i + 1}: '${hex}',`);
  return `// tailwind.config.ts\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${entries.join('\n')}\n      },\n    },\n  },\n};`;
}

export function exportPaletteJson(hexes: string[]): string {
  return JSON.stringify(
    hexes.map((hex, i) => ({
      name: `color-${i + 1}`,
      ...formatColorAll(hex),
    })),
    null,
    2
  );
}

/**
 * Render and download a crisp PNG palette card using HTML5 Canvas.
 */
export function downloadPalettePng(hexes: string[], filename = 'biswas-box-palette.png') {
  if (hexes.length === 0) return;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  const colWidth = width / hexes.length;
  const headerHeight = 72;

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Biswas Box · Color Studio Palette', 32, 44);

  hexes.forEach((hex, idx) => {
    const x = idx * colWidth;
    ctx.fillStyle = hex;
    ctx.fillRect(x, headerHeight, colWidth + 1, height - headerHeight);

    const textColor = getAccessibleTextColor(hex);
    ctx.fillStyle = textColor;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(hex.toUpperCase(), x + 20, height - 48);

    const { r, g, b } = hexToRgb(hex);
    ctx.font = '14px monospace';
    ctx.fillText(`rgb(${r}, ${g}, ${b})`, x + 20, height - 24);
  });

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
