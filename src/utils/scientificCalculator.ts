/**
 * Casio fx-991EX / ClassWiz inspired mathematical engine:
 * - Precision expression parser & evaluator (DEG / RAD / GRAD)
 * - Exact fraction & surd (S<=>D) converter + NORM / FIX / SCI / ENG formatting
 * - Numerical integration, derivative, summation, combinatorics & memory vars
 * - Complex numbers (rectangular <-> polar), Base-N, Matrix (up to 4x4),
 *   Vector (2D/3D), Equation Solver (Linear 2x2/3x3, Quadratic, Cubic),
 *   Statistics & Linear Regression, Function Table, and Physical Constants.
 */

export type AngleUnit = 'DEG' | 'RAD' | 'GRAD';
export type NumberDisplayMode = 'NORM' | 'FIX' | 'SCI' | 'ENG';
export type CalculatorMode =
  | 'calc'
  | 'complex'
  | 'basen'
  | 'matrix'
  | 'vector'
  | 'equation'
  | 'stats'
  | 'table';

export type MemoryVarName = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'X' | 'Y' | 'M';
export type MemoryVariables = Record<MemoryVarName, number>;

export const DEFAULT_MEMORY_VARIABLES: MemoryVariables = {
  A: 0,
  B: 0,
  C: 0,
  D: 0,
  E: 0,
  F: 0,
  X: 0,
  Y: 0,
  M: 0,
};

export interface ScientificConstantItem {
  symbol: string;
  name: string;
  value: number;
  unit: string;
  exprToken: string;
}

export const SCIENTIFIC_CONSTANTS: ScientificConstantItem[] = [
  { symbol: 'c₀', name: 'Speed of light', value: 299792458, unit: 'm/s', exprToken: '299792458' },
  { symbol: 'g', name: 'Standard gravity', value: 9.80665, unit: 'm/s²', exprToken: '9.80665' },
  { symbol: 'G', name: 'Gravitational constant', value: 6.6743e-11, unit: 'm³/(kg·s²)', exprToken: '6.6743e-11' },
  { symbol: 'h', name: 'Planck constant', value: 6.62607015e-34, unit: 'J·s', exprToken: '6.62607015e-34' },
  { symbol: 'Nₐ', name: 'Avogadro constant', value: 6.02214076e23, unit: 'mol⁻¹', exprToken: '6.02214076e23' },
  { symbol: 'R', name: 'Molar gas constant', value: 8.314462618, unit: 'J/(mol·K)', exprToken: '8.314462618' },
  { symbol: 'k', name: 'Boltzmann constant', value: 1.380649e-23, unit: 'J/K', exprToken: '1.380649e-23' },
  { symbol: 'e', name: 'Elementary charge', value: 1.602176634e-19, unit: 'C', exprToken: '1.602176634e-19' },
  { symbol: 'mₑ', name: 'Electron mass', value: 9.1093837015e-31, unit: 'kg', exprToken: '9.1093837015e-31' },
  { symbol: 'mₚ', name: 'Proton mass', value: 1.67262192369e-27, unit: 'kg', exprToken: '1.67262192369e-27' },
  { symbol: 'ε₀', name: 'Vacuum permittivity', value: 8.8541878128e-12, unit: 'F/m', exprToken: '8.8541878128e-12' },
  { symbol: 'μ₀', name: 'Vacuum permeability', value: 1.25663706212e-6, unit: 'N/A²', exprToken: '1.25663706212e-6' },
];

export interface EvalContext {
  angleUnit: AngleUnit;
  ans: number;
  preAns: number;
  vars: Partial<MemoryVariables>;
}

// ---------- Angle & Formatting Utilities ----------

export function toRadians(value: number, unit: AngleUnit): number {
  if (unit === 'DEG') return (value * Math.PI) / 180;
  if (unit === 'GRAD') return (value * Math.PI) / 200;
  return value;
}

export function fromRadians(radians: number, unit: AngleUnit): number {
  if (unit === 'DEG') return (radians * 180) / Math.PI;
  if (unit === 'GRAD') return (radians * 200) / Math.PI;
  return radians;
}

export function cleanZero(n: number, eps = 1e-12): number {
  if (!Number.isFinite(n)) return n;
  return Math.abs(n) < eps ? 0 : n;
}

export function formatDms(decimalDeg: number): string {
  const sign = decimalDeg < 0 ? '-' : '';
  const abs = Math.abs(decimalDeg);
  const d = Math.floor(abs + 1e-12);
  const remMin = (abs - d) * 60;
  const m = Math.floor(remMin + 1e-10);
  const s = Math.max(0, (remMin - m) * 60);
  const sClean = Math.abs(s - Math.round(s)) < 1e-6 ? Math.round(s) : Number(s.toFixed(2));
  if (sClean >= 60) {
    return `${sign}${d}° ${m + 1}′ 0″`;
  }
  return `${sign}${d}° ${m}′ ${sClean}″`;
}

export function formatNumberDisplay(
  value: number,
  mode: NumberDisplayMode = 'NORM',
  digits = 4
): string {
  if (Number.isNaN(value)) return 'Math ERROR';
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '-∞';

  const v = cleanZero(value, 1e-13);
  if (v === 0) {
    return mode === 'FIX' ? `0.${'0'.repeat(Math.max(1, digits))}`.replace(/\.$/, '') : '0';
  }

  if (mode === 'FIX') {
    const dp = Math.max(0, Math.min(9, digits));
    if (Math.abs(v) >= 1e12) return v.toExponential(dp);
    return v.toFixed(dp);
  }

  if (mode === 'SCI') {
    const sig = Math.max(1, Math.min(10, digits));
    return v.toExponential(Math.max(0, sig - 1)).replace('e+', '×10^').replace('e', '×10^');
  }

  if (mode === 'ENG') {
    const sign = v < 0 ? '-' : '';
    const abs = Math.abs(v);
    const exp3 = Math.floor(Math.log10(abs) / 3) * 3;
    const mantissa = abs / Math.pow(10, exp3);
    const rounded = Number(mantissa.toPrecision(Math.max(2, Math.min(10, digits + 1))));
    return exp3 === 0 ? `${sign}${rounded}` : `${sign}${rounded}×10^${exp3}`;
  }

  // NORM mode (Casio style clean 12-digit precision)
  const abs = Math.abs(v);
  if (abs >= 1e10 || (abs > 0 && abs < 1e-7)) {
    const [m, e] = v.toExponential(8).split('e');
    const cleanM = Number(m).toString();
    const expNum = Number(e);
    return `${cleanM}×10^${expNum}`;
  }
  return Number(v.toPrecision(12)).toString();
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Attempts to represent a floating value as an exact rational fraction or π / √k multiple (Casio S<=>D).
 */
export function toSymbolicOrFraction(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  const v = cleanZero(value, 1e-12);
  if (v === 0) return '0';

  // 1. Check rational fraction p/q
  const approxRational = (target: number, maxDen = 10000): [number, number] | null => {
    const sign = target < 0 ? -1 : 1;
    const x = Math.abs(target);
    if (x > 1e7) return null;
    let h1 = 1;
    let h0 = 0;
    let k1 = 0;
    let k0 = 1;
    let b = x;
    for (let iter = 0; iter < 24; iter++) {
      const a = Math.floor(b);
      const h2 = a * h1 + h0;
      const k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1;
      h1 = h2;
      k0 = k1;
      k1 = k2;
      const diff = Math.abs(x - h1 / k1);
      if (diff < 1e-10) {
        const g = gcdInt(h1, k1);
        return [(sign * h1) / g, k1 / g];
      }
      const frac = b - a;
      if (frac < 1e-12) break;
      b = 1 / frac;
    }
    return null;
  };

  const rat = approxRational(v);
  if (rat) {
    const [num, den] = rat;
    if (den === 1) return null; // Already integer
    return `${num}/${den}`;
  }

  // 2. Check π multiples
  const piRatio = approxRational(v / Math.PI, 360);
  if (piRatio) {
    const [num, den] = piRatio;
    const sign = num < 0 ? '-' : '';
    const absN = Math.abs(num);
    const numStr = absN === 1 ? 'π' : `${absN}π`;
    return den === 1 ? `${sign}${numStr}` : `${sign}${numStr}/${den}`;
  }

  // 3. Check √k surd multiples (k = 2, 3, 5, 6, 7, 10, 11)
  for (const k of [2, 3, 5, 6, 7, 10, 11]) {
    const surdRatio = approxRational(v / Math.sqrt(k), 120);
    if (surdRatio) {
      const [num, den] = surdRatio;
      const sign = num < 0 ? '-' : '';
      const absN = Math.abs(num);
      const numStr = absN === 1 ? `√${k}` : `${absN}√${k}`;
      return den === 1 ? `${sign}${numStr}` : `${sign}${numStr}/${den}`;
    }
  }

  return null;
}

// ---------- Scientific Expression Parser & Evaluator ----------

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' }
  | { type: 'string'; value: string };

function factorialValue(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.abs(n - Math.round(n)) > 1e-10) {
    throw new Error('Domain ERROR: factorial requires non-negative integer');
  }
  const intN = Math.round(n);
  if (intN > 170) throw new Error('Math ERROR: overflow');
  let res = 1;
  for (let i = 2; i <= intN; i++) res *= i;
  return res;
}

function nPrValue(n: number, r: number): number {
  const ni = Math.round(n);
  const ri = Math.round(r);
  if (
    Math.abs(n - ni) > 1e-9 ||
    Math.abs(r - ri) > 1e-9 ||
    ni < 0 ||
    ri < 0 ||
    ri > ni
  ) {
    throw new Error('Domain ERROR: invalid nPr');
  }
  let res = 1;
  for (let i = 0; i < ri; i++) res *= ni - i;
  return res;
}

function nCrValue(n: number, r: number): number {
  const ni = Math.round(n);
  const ri = Math.round(r);
  if (
    Math.abs(n - ni) > 1e-9 ||
    Math.abs(r - ri) > 1e-9 ||
    ni < 0 ||
    ri < 0 ||
    ri > ni
  ) {
    throw new Error('Domain ERROR: invalid nCr');
  }
  const k = Math.min(ri, ni - ri);
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (ni - k + i)) / i;
  }
  return Math.round(res);
}

const KNOWN_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'csc',
  'sec',
  'cot',
  'asin',
  'acos',
  'atan',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'log',
  'log10',
  'ln',
  'log2',
  'logbase',
  'exp',
  'sqrt',
  'cbrt',
  'nthroot',
  'abs',
  'floor',
  'ceil',
  'round',
  'npr',
  'ncr',
  'gcd',
  'lcm',
  'ranint',
  'ran',
  'integrate',
  'diff',
  'sum',
  'prod',
  'pol',
  'rec',
  'deg',
  'rad',
]);

function normalizeRawExpression(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, ' pi ')
    .replace(/√/g, ' sqrt ')
    .replace(/∛/g, ' cbrt ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁻¹/g, '^(-1)')
    .replace(/sin⁻¹/gi, 'asin')
    .replace(/cos⁻¹/gi, 'acos')
    .replace(/tan⁻¹/gi, 'atan')
    .replace(/sinh⁻¹/gi, 'asinh')
    .replace(/cosh⁻¹/gi, 'acosh')
    .replace(/tanh⁻¹/gi, 'atanh')
    .replace(/×10\^/g, 'e')
    .replace(/\u200B/g, '')
    .trim();
}

function tokenizeMath(rawInput: string): Token[] {
  const s = normalizeRawExpression(rawInput);
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Quoted sub-expression for integrate("x^2", x, 0, 1)
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      let str = '';
      while (j < s.length && s[j] !== q) {
        str += s[j];
        j++;
      }
      if (j >= s.length) throw new Error('Syntax ERROR: unclosed string');
      rawTokens.push({ type: 'string', value: str });
      i = j + 1;
      continue;
    }

    // Number literal (with scientific notation)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s[i + 1] ?? ''))) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if (
        (s[j] === 'e' || s[j] === 'E') &&
        (/[0-9]/.test(s[j + 1] ?? '') ||
          ((s[j + 1] === '+' || s[j + 1] === '-') && /[0-9]/.test(s[j + 2] ?? '')))
      ) {
        j++;
        if (s[j] === '+' || s[j] === '-') j++;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
      }
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) throw new Error('Syntax ERROR: invalid number');
      rawTokens.push({ type: 'num', value: num });
      i = j;
      continue;
    }

    // Identifiers (functions, constants, variables, combinatorics P / C)
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
      const ident = s.slice(i, j);
      const lower = ident.toLowerCase();
      if (lower === 'p' && rawTokens.length > 0) {
        rawTokens.push({ type: 'op', op: 'P' });
      } else if (lower === 'c' && rawTokens.length > 0) {
        rawTokens.push({ type: 'op', op: 'C' });
      } else if (lower === 'mod') {
        rawTokens.push({ type: 'op', op: '%' });
      } else {
        rawTokens.push({ type: 'ident', name: ident });
      }
      i = j;
      continue;
    }

    if (ch === '(' || ch === '[') {
      rawTokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      rawTokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      rawTokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if (ch === '°') {
      // Degree symbol converts preceding expression or multiplies by pi/180 when RAD/GRAD
      rawTokens.push({ type: 'op', op: '°' });
      i++;
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      rawTokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }

    throw new Error(`Syntax ERROR: unexpected "${ch}"`);
  }

  // Insert implicit multiplication cleanly
  const out: Token[] = [];
  const isValueEnd = (t: Token | undefined): boolean =>
    Boolean(
      t &&
        (t.type === 'num' ||
          t.type === 'rparen' ||
          (t.type === 'ident' && !KNOWN_FUNCS.has(t.name.toLowerCase())) ||
          (t.type === 'op' && (t.op === '!' || t.op === '%' || t.op === '°')))
    );
  const isValueStart = (t: Token | undefined): boolean =>
    Boolean(
      t &&
        (t.type === 'num' || t.type === 'lparen' || t.type === 'ident')
    );

  for (const tok of rawTokens) {
    const prev = out[out.length - 1];
    if (isValueEnd(prev) && isValueStart(tok)) {
      // Don't multiply funcName followed by '('
      if (!(prev?.type === 'ident' && KNOWN_FUNCS.has(prev.name.toLowerCase()) && tok.type === 'lparen')) {
        out.push({ type: 'op', op: '*' });
      }
    }
    out.push(tok);
  }

  return out;
}

class MathParser {
  private pos = 0;
  constructor(
    private readonly tokens: Token[],
    private readonly ctx: EvalContext
  ) {}

  parse(): number {
    if (this.tokens.length === 0) {
      throw new Error('Syntax ERROR: empty expression');
    }
    const val = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error('Syntax ERROR');
    }
    return val;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  private parseAddSub(): number {
    let left = this.parseMulDiv();
    while (true) {
      const t = this.peek();
      if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
        this.consume();
        const right = this.parseMulDiv();
        left = t.op === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): number {
    let left = this.parseComb();
    while (true) {
      const t = this.peek();
      if (t?.type === 'op' && (t.op === '*' || t.op === '/')) {
        this.consume();
        const right = this.parseComb();
        if (t.op === '/' && right === 0) {
          throw new Error('Math ERROR: division by zero');
        }
        left = t.op === '*' ? left * right : left / right;
      } else {
        break;
      }
    }
    return left;
  }

  private parseComb(): number {
    let left = this.parseUnary();
    while (true) {
      const t = this.peek();
      if (t?.type === 'op' && (t.op === 'P' || t.op === 'C')) {
        this.consume();
        const right = this.parseUnary();
        left = t.op === 'P' ? nPrValue(left, right) : nCrValue(left, right);
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): number {
    const t = this.peek();
    if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
      this.consume();
      const val = this.parseUnary();
      return t.op === '-' ? -val : val;
    }
    return this.parsePower();
  }

  private parsePower(): number {
    const base = this.parsePostfix();
    const t = this.peek();
    if (t?.type === 'op' && t.op === '^') {
      this.consume();
      const exp = this.parseUnary();
      const res = Math.pow(base, exp);
      if (Number.isNaN(res)) {
        throw new Error('Math ERROR: domain error');
      }
      return res;
    }
    return base;
  }

  private parsePostfix(): number {
    let val = this.parsePrimary();
    while (true) {
      const t = this.peek();
      if (t?.type === 'op' && t.op === '!') {
        this.consume();
        val = factorialValue(val);
      } else if (t?.type === 'op' && t.op === '%') {
        // Modulo if followed by value, percentage if trailing/before op
        const next = this.tokens[this.pos + 1];
        if (
          next &&
          (next.type === 'num' ||
            next.type === 'lparen' ||
            next.type === 'ident' ||
            (next.type === 'op' && (next.op === '+' || next.op === '-')))
        ) {
          this.consume();
          const right = this.parsePower();
          if (right === 0) throw new Error('Math ERROR: modulo by zero');
          val = val % right;
        } else {
          this.consume();
          val = val / 100;
        }
      } else if (t?.type === 'op' && t.op === '°') {
        this.consume();
        if (this.ctx.angleUnit === 'RAD') val = (val * Math.PI) / 180;
        else if (this.ctx.angleUnit === 'GRAD') val = (val * 200) / 180;
      } else {
        break;
      }
    }
    return val;
  }

  private parsePrimary(): number {
    const t = this.peek();
    if (!t) throw new Error('Syntax ERROR');

    if (t.type === 'num') {
      this.consume();
      return t.value;
    }

    if (t.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      const close = this.peek();
      if (close?.type !== 'rparen') {
        throw new Error('Syntax ERROR: missing ")"');
      }
      this.consume();
      return inner;
    }

    if (t.type === 'ident') {
      this.consume();
      const lower = t.name.toLowerCase();

      // Function call
      if (this.peek()?.type === 'lparen') {
        return this.parseFunctionCall(lower);
      }

      // If known 1-arg function called without parens (e.g. sin 30 or √9)
      if (KNOWN_FUNCS.has(lower)) {
        if (lower === 'ran') return Math.random();
        const arg = this.parsePower();
        return this.applySingleArgFunc(lower, arg);
      }

      // Constants & variables
      if (lower === 'pi') return Math.PI;
      if (lower === 'e') return Math.E;
      if (lower === 'ans') return this.ctx.ans;
      if (lower === 'preans') return this.ctx.preAns;

      const upper = t.name.toUpperCase();
      if (upper in DEFAULT_MEMORY_VARIABLES) {
        return this.ctx.vars[upper as MemoryVarName] ?? 0;
      }

      throw new Error(`Syntax ERROR: unknown symbol "${t.name}"`);
    }

    throw new Error('Syntax ERROR');
  }

  private parseFunctionCall(funcLower: string): number {
    this.consume(); // '('

    // Special calculus / multi-arg symbolic functions: integrate("expr", x, a, b)
    if (
      funcLower === 'integrate' ||
      funcLower === 'diff' ||
      funcLower === 'sum' ||
      funcLower === 'prod'
    ) {
      const exprTok = this.peek();
      let exprText = '';
      if (exprTok?.type === 'string') {
        this.consume();
        exprText = exprTok.value;
      } else {
        throw new Error(`Syntax ERROR: ${funcLower} requires quoted expression like ${funcLower}("X^2", X, 0, 1)`);
      }

      if (this.peek()?.type !== 'comma') throw new Error('Syntax ERROR: expected ","');
      this.consume();

      const varTok = this.peek();
      if (varTok?.type !== 'ident') throw new Error('Syntax ERROR: expected variable');
      this.consume();
      const varName = varTok.name.toUpperCase() as MemoryVarName;

      const nums: number[] = [];
      while (this.peek()?.type === 'comma') {
        this.consume();
        nums.push(this.parseAddSub());
      }
      if (this.peek()?.type !== 'rparen') throw new Error('Syntax ERROR: missing ")"');
      this.consume();

      if (funcLower === 'integrate') {
        if (nums.length < 2) throw new Error('Syntax ERROR: integrate("expr", X, a, b)');
        return numericIntegrate(exprText, varName, nums[0], nums[1], this.ctx);
      }
      if (funcLower === 'diff') {
        if (nums.length < 1) throw new Error('Syntax ERROR: diff("expr", X, x0)');
        return numericDerivative(exprText, varName, nums[0], this.ctx);
      }
      if (funcLower === 'sum') {
        if (nums.length < 2) throw new Error('Syntax ERROR: sum("expr", X, start, end)');
        return numericSeries(exprText, varName, nums[0], nums[1], 'sum', this.ctx);
      }
      if (nums.length < 2) throw new Error('Syntax ERROR: prod("expr", X, start, end)');
      return numericSeries(exprText, varName, nums[0], nums[1], 'prod', this.ctx);
    }

    const args: number[] = [];
    if (this.peek()?.type !== 'rparen') {
      args.push(this.parseAddSub());
      while (this.peek()?.type === 'comma') {
        this.consume();
        args.push(this.parseAddSub());
      }
    }
    if (this.peek()?.type !== 'rparen') {
      throw new Error('Syntax ERROR: missing ")"');
    }
    this.consume();

    if (args.length === 0) {
      if (funcLower === 'ran') return Math.random();
      throw new Error(`Syntax ERROR: ${funcLower}() expects arguments`);
    }

    if (args.length === 1) {
      return this.applySingleArgFunc(funcLower, args[0]);
    }

    const [a, b] = args;
    switch (funcLower) {
      case 'logbase':
        if (a <= 0 || a === 1 || b <= 0) throw new Error('Math ERROR: invalid log base');
        return Math.log(b) / Math.log(a);
      case 'nthroot':
        if (a === 0) throw new Error('Math ERROR: 0th root');
        if (b < 0 && Math.round(a) % 2 === 1 && Math.abs(a - Math.round(a)) < 1e-9) {
          return -Math.pow(-b, 1 / a);
        }
        if (b < 0) throw new Error('Math ERROR: even root of negative');
        return Math.pow(b, 1 / a);
      case 'npr':
        return nPrValue(a, b);
      case 'ncr':
        return nCrValue(a, b);
      case 'gcd':
        return gcdInt(a, b);
      case 'lcm': {
        if (a === 0 || b === 0) return 0;
        return Math.abs(Math.round(a) * Math.round(b)) / gcdInt(a, b);
      }
      case 'ranint': {
        const lo = Math.ceil(Math.min(a, b));
        const hi = Math.floor(Math.max(a, b));
        return Math.floor(Math.random() * (hi - lo + 1)) + lo;
      }
      case 'pol':
        return Math.hypot(a, b);
      case 'rec':
        return a * Math.cos(toRadians(b, this.ctx.angleUnit));
      default:
        throw new Error(`Syntax ERROR: ${funcLower} does not take ${args.length} args`);
    }
  }

  private applySingleArgFunc(funcLower: string, x: number): number {
    const unit = this.ctx.angleUnit;
    switch (funcLower) {
      case 'sin':
        return cleanZero(Math.sin(toRadians(x, unit)));
      case 'cos':
        return cleanZero(Math.cos(toRadians(x, unit)));
      case 'tan': {
        const rad = toRadians(x, unit);
        const c = cleanZero(Math.cos(rad), 1e-14);
        if (c === 0) throw new Error('Math ERROR: tan undefined');
        return cleanZero(Math.sin(rad) / c);
      }
      case 'csc': {
        const s = cleanZero(Math.sin(toRadians(x, unit)), 1e-14);
        if (s === 0) throw new Error('Math ERROR: csc undefined');
        return 1 / s;
      }
      case 'sec': {
        const c = cleanZero(Math.cos(toRadians(x, unit)), 1e-14);
        if (c === 0) throw new Error('Math ERROR: sec undefined');
        return 1 / c;
      }
      case 'cot': {
        const rad = toRadians(x, unit);
        const s = cleanZero(Math.sin(rad), 1e-14);
        if (s === 0) throw new Error('Math ERROR: cot undefined');
        return cleanZero(Math.cos(rad) / s);
      }
      case 'asin':
      case 'arcsin':
        if (x < -1 || x > 1) throw new Error('Math ERROR: domain [-1, 1]');
        return fromRadians(Math.asin(x), unit);
      case 'acos':
      case 'arccos':
        if (x < -1 || x > 1) throw new Error('Math ERROR: domain [-1, 1]');
        return fromRadians(Math.acos(x), unit);
      case 'atan':
      case 'arctan':
        return fromRadians(Math.atan(x), unit);
      case 'sinh':
        return Math.sinh(x);
      case 'cosh':
        return Math.cosh(x);
      case 'tanh':
        return Math.tanh(x);
      case 'asinh':
        return Math.asinh(x);
      case 'acosh':
        if (x < 1) throw new Error('Math ERROR: acosh domain x >= 1');
        return Math.acosh(x);
      case 'atanh':
        if (x <= -1 || x >= 1) throw new Error('Math ERROR: atanh domain (-1, 1)');
        return Math.atanh(x);
      case 'log':
      case 'log10':
        if (x <= 0) throw new Error('Math ERROR: log domain x > 0');
        return Math.log10(x);
      case 'ln':
        if (x <= 0) throw new Error('Math ERROR: ln domain x > 0');
        return Math.log(x);
      case 'log2':
        if (x <= 0) throw new Error('Math ERROR: log2 domain x > 0');
        return Math.log2(x);
      case 'exp':
        return Math.exp(x);
      case 'sqrt':
        if (x < 0) throw new Error('Math ERROR: negative sqrt');
        return Math.sqrt(x);
      case 'cbrt':
        return Math.cbrt(x);
      case 'abs':
        return Math.abs(x);
      case 'floor':
        return Math.floor(x);
      case 'ceil':
        return Math.ceil(x);
      case 'round':
        return Math.round(x);
      case 'deg':
        return (x * 180) / Math.PI;
      case 'rad':
        return (x * Math.PI) / 180;
      default:
        throw new Error(`Syntax ERROR: unknown function "${funcLower}"`);
    }
  }
}

export function evaluateScientificExpression(
  expression: string,
  ctx: EvalContext
): number {
  const tokens = tokenizeMath(expression);
  const parser = new MathParser(tokens, ctx);
  const result = parser.parse();
  if (!Number.isFinite(result)) {
    throw new Error('Math ERROR: overflow / undefined');
  }
  return cleanZero(result);
}

// ---------- Numerical Calculus Helpers ----------

function evalWithVar(
  expr: string,
  varName: MemoryVarName,
  x: number,
  ctx: EvalContext
): number {
  return evaluateScientificExpression(expr, {
    ...ctx,
    vars: { ...ctx.vars, [varName]: x },
  });
}

export function numericIntegrate(
  expr: string,
  varName: MemoryVarName,
  a: number,
  b: number,
  ctx: EvalContext,
  subIntervals = 1000
): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error('Math ERROR: invalid bounds');
  }
  if (a === b) return 0;
  const n = subIntervals % 2 === 0 ? subIntervals : subIntervals + 1;
  const h = (b - a) / n;
  let sum = evalWithVar(expr, varName, a, ctx) + evalWithVar(expr, varName, b, ctx);
  for (let i = 1; i < n; i++) {
    const x = a + i * h;
    sum += (i % 2 === 0 ? 2 : 4) * evalWithVar(expr, varName, x, ctx);
  }
  return (h / 3) * sum;
}

export function numericDerivative(
  expr: string,
  varName: MemoryVarName,
  x0: number,
  ctx: EvalContext
): number {
  const h = Math.max(1e-5, Math.abs(x0) * 1e-5);
  const f1 = evalWithVar(expr, varName, x0 - 2 * h, ctx);
  const f2 = evalWithVar(expr, varName, x0 - h, ctx);
  const f3 = evalWithVar(expr, varName, x0 + h, ctx);
  const f4 = evalWithVar(expr, varName, x0 + 2 * h, ctx);
  return (f1 - 8 * f2 + 8 * f3 - f4) / (12 * h);
}

export function numericSeries(
  expr: string,
  varName: MemoryVarName,
  start: number,
  end: number,
  kind: 'sum' | 'prod',
  ctx: EvalContext
): number {
  const s = Math.round(start);
  const e = Math.round(end);
  if (e - s > 10000) throw new Error('Math ERROR: series limit > 10000');
  let acc = kind === 'sum' ? 0 : 1;
  for (let i = s; i <= e; i++) {
    const val = evalWithVar(expr, varName, i, ctx);
    acc = kind === 'sum' ? acc + val : acc * val;
  }
  return acc;
}

// ---------- Complex Number Engine (CMPLX) ----------

export interface ComplexNum {
  re: number;
  im: number;
}

export function cAdd(a: ComplexNum, b: ComplexNum): ComplexNum {
  return { re: a.re + b.re, im: a.im + b.im };
}
export function cSub(a: ComplexNum, b: ComplexNum): ComplexNum {
  return { re: a.re - b.re, im: a.im - b.im };
}
export function cMul(a: ComplexNum, b: ComplexNum): ComplexNum {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
export function cDiv(a: ComplexNum, b: ComplexNum): ComplexNum {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) throw new Error('Math ERROR: complex division by zero');
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}
export function cPow(a: ComplexNum, expReal: number): ComplexNum {
  const r = Math.hypot(a.re, a.im);
  const theta = Math.atan2(a.im, a.re);
  if (r === 0) return expReal === 0 ? { re: 1, im: 0 } : { re: 0, im: 0 };
  const newR = Math.pow(r, expReal);
  const newTheta = theta * expReal;
  return { re: newR * Math.cos(newTheta), im: newR * Math.sin(newTheta) };
}
export function cSqrt(z: ComplexNum): ComplexNum {
  const r = Math.hypot(z.re, z.im);
  const theta = Math.atan2(z.im, z.re) / 2;
  const sr = Math.sqrt(r);
  return { re: sr * Math.cos(theta), im: sr * Math.sin(theta) };
}

export function formatComplexRect(z: ComplexNum): string {
  const re = cleanZero(z.re, 1e-11);
  const im = cleanZero(z.im, 1e-11);
  const reStr = formatNumberDisplay(re, 'NORM');
  if (im === 0) return reStr;
  const absIm = Math.abs(im);
  const imStr = absIm === 1 ? 'i' : `${formatNumberDisplay(absIm, 'NORM')}i`;
  if (re === 0) return im < 0 ? `-${imStr}` : imStr;
  return im < 0 ? `${reStr} - ${imStr}` : `${reStr} + ${imStr}`;
}

export function formatComplexPolar(z: ComplexNum, angleUnit: AngleUnit): string {
  const r = cleanZero(Math.hypot(z.re, z.im), 1e-11);
  const theta = cleanZero(fromRadians(Math.atan2(z.im, z.re), angleUnit), 1e-11);
  return `${formatNumberDisplay(r, 'NORM')} ∠ ${formatNumberDisplay(theta, 'NORM')}${angleUnit === 'DEG' ? '°' : angleUnit === 'GRAD' ? 'ᵍ' : ' rad'}`;
}

export function parseComplexTokenExpr(rawExpr: string, angleUnit: AngleUnit): ComplexNum {
  const s = rawExpr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
  if (!s) throw new Error('Syntax ERROR: empty expression');

  // Supports recursive expression evaluator with complex literals (a+bi or r<theta)
  type CTok =
    | { type: 'cnum'; val: ComplexNum }
    | { type: 'op'; op: string }
    | { type: 'lp' }
    | { type: 'rp' }
    | { type: 'fn'; name: string };

  const toks: CTok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if ((s[j] === 'e' || s[j] === 'E') && /[+-]?[0-9]/.test(s.slice(j + 1))) {
        j++;
        if (s[j] === '+' || s[j] === '-') j++;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
      }
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) throw new Error('Syntax ERROR');
      if (s[j] === 'i' || s[j] === 'I') {
        toks.push({ type: 'cnum', val: { re: 0, im: num } });
        i = j + 1;
      } else {
        toks.push({ type: 'cnum', val: { re: num, im: 0 } });
        i = j;
      }
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
      const name = s.slice(i, j).toLowerCase();
      if (name === 'i') {
        toks.push({ type: 'cnum', val: { re: 0, im: 1 } });
      } else if (name === 'pi') {
        toks.push({ type: 'cnum', val: { re: Math.PI, im: 0 } });
      } else if (name === 'e') {
        toks.push({ type: 'cnum', val: { re: Math.E, im: 0 } });
      } else {
        toks.push({ type: 'fn', name });
      }
      i = j;
      continue;
    }
    if (ch === '(') {
      toks.push({ type: 'lp' });
      i++;
      continue;
    }
    if (ch === ')') {
      toks.push({ type: 'rp' });
      i++;
      continue;
    }
    if (ch === '∠' || ch === '<') {
      toks.push({ type: 'op', op: '∠' });
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      toks.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    throw new Error(`Syntax ERROR: "${ch}"`);
  }

  let pos = 0;
  const peek = () => toks[pos];
  const next = () => toks[pos++];

  const parseAdd = (): ComplexNum => {
    let left = parseMul();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
        next();
        const right = parseMul();
        left = t.op === '+' ? cAdd(left, right) : cSub(left, right);
      } else break;
    }
    return left;
  };

  const parseMul = (): ComplexNum => {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '*' || t.op === '/')) {
        next();
        const right = parseUnary();
        left = t.op === '*' ? cMul(left, right) : cDiv(left, right);
      } else break;
    }
    return left;
  };

  const parseUnary = (): ComplexNum => {
    const t = peek();
    if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
      next();
      const v = parseUnary();
      return t.op === '-' ? { re: -v.re, im: -v.im } : v;
    }
    return parsePow();
  };

  const parsePow = (): ComplexNum => {
    let left = parsePolar();
    const t = peek();
    if (t?.type === 'op' && t.op === '^') {
      next();
      const right = parseUnary();
      if (Math.abs(right.im) > 1e-12) {
        throw new Error('Only real exponents supported in complex power');
      }
      left = cPow(left, right.re);
    }
    return left;
  };

  const parsePolar = (): ComplexNum => {
    const left = parsePrimary();
    const t = peek();
    if (t?.type === 'op' && t.op === '∠') {
      next();
      const ang = parseUnary();
      const rad = toRadians(ang.re, angleUnit);
      return {
        re: left.re * Math.cos(rad),
        im: left.re * Math.sin(rad),
      };
    }
    return left;
  };

  const parsePrimary = (): ComplexNum => {
    const t = next();
    if (!t) throw new Error('Syntax ERROR');
    if (t.type === 'cnum') return t.val;
    if (t.type === 'lp') {
      const val = parseAdd();
      if (peek()?.type !== 'rp') throw new Error('Syntax ERROR: missing ")"');
      next();
      return val;
    }
    if (t.type === 'fn') {
      if (peek()?.type !== 'lp') throw new Error('Syntax ERROR: expected "("');
      next();
      const z = parseAdd();
      if (peek()?.type !== 'rp') throw new Error('Syntax ERROR: missing ")"');
      next();
      switch (t.name) {
        case 'conj':
          return { re: z.re, im: -z.im };
        case 'abs':
          return { re: Math.hypot(z.re, z.im), im: 0 };
        case 'arg':
          return { re: fromRadians(Math.atan2(z.im, z.re), angleUnit), im: 0 };
        case 're':
        case 'real':
          return { re: z.re, im: 0 };
        case 'im':
        case 'imag':
          return { re: z.im, im: 0 };
        case 'sqrt':
          return cSqrt(z);
        case 'exp': {
          const er = Math.exp(z.re);
          return { re: er * Math.cos(z.im), im: er * Math.sin(z.im) };
        }
        default:
          throw new Error(`Unknown complex function "${t.name}"`);
      }
    }
    throw new Error('Syntax ERROR');
  };

  const result = parseAdd();
  if (pos < toks.length) throw new Error('Syntax ERROR');
  return result;
}

// ---------- Base-N Programmer Mode ----------

export type BaseMode = 10 | 16 | 2 | 8;

export function parseIntegerInBase(raw: string, base: BaseMode): bigint {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return BigInt(0);
  const sign = cleaned.startsWith('-') ? BigInt(-1) : BigInt(1);
  const body = cleaned.replace(/^[+-]/, '');
  const prefix = base === 16 ? '0x' : base === 2 ? '0b' : base === 8 ? '0o' : '';
  const validRegex =
    base === 16
      ? /^[0-9A-F]+$/
      : base === 2
        ? /^[01]+$/
        : base === 8
          ? /^[0-7]+$/
          : /^[0-9]+$/;
  if (!validRegex.test(body)) {
    throw new Error(`Invalid base-${base} integer`);
  }
  return sign * BigInt(`${prefix}${body}`);
}

export function formatBigIntAllBases(value: bigint): {
  dec: string;
  hex: string;
  bin: string;
  oct: string;
} {
  // 32-bit signed mask for negative hex/bin/oct just like Casio Base-N
  const unsigned32 = BigInt.asUintN(32, value);
  return {
    dec: value.toString(10),
    hex: unsigned32.toString(16).toUpperCase(),
    bin: unsigned32.toString(2).replace(/\B(?=(\d{4})+(?!\d))/g, ' '),
    oct: unsigned32.toString(8),
  };
}

// ---------- Matrix Operations (up to 4x4) ----------

export type MatrixData = number[][];

export function createMatrix(rows: number, cols: number, identity = false): MatrixData {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (identity && r === c ? 1 : 0))
  );
}

export function matrixAddSub(a: MatrixData, b: MatrixData, sign: 1 | -1): MatrixData {
  if (a.length !== b.length || a[0].length !== b[0].length) {
    throw new Error('Dimension ERROR: matrices must match dimensions');
  }
  return a.map((row, r) => row.map((v, c) => cleanZero(v + sign * b[r][c])));
}

export function matrixMultiply(a: MatrixData, b: MatrixData): MatrixData {
  const rowsA = a.length;
  const colsA = a[0].length;
  const rowsB = b.length;
  const colsB = b[0].length;
  if (colsA !== rowsB) {
    throw new Error(`Dimension ERROR: (${rowsA}×${colsA}) cannot multiply (${rowsB}×${colsB})`);
  }
  return Array.from({ length: rowsA }, (_, r) =>
    Array.from({ length: colsB }, (_, c) => {
      let sum = 0;
      for (let k = 0; k < colsA; k++) sum += a[r][k] * b[k][c];
      return cleanZero(sum);
    })
  );
}

export function matrixTranspose(a: MatrixData): MatrixData {
  return Array.from({ length: a[0].length }, (_, c) =>
    Array.from({ length: a.length }, (_, r) => a[r][c])
  );
}

export function matrixDeterminant(a: MatrixData): number {
  const n = a.length;
  if (n !== a[0].length) throw new Error('Dimension ERROR: determinant requires square matrix');
  const m = a.map((row) => [...row]);
  let det = 1;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(m[r][i]) > Math.abs(m[pivot][i])) pivot = r;
    }
    if (Math.abs(m[pivot][i]) < 1e-12) return 0;
    if (pivot !== i) {
      [m[i], m[pivot]] = [m[pivot], m[i]];
      det = -det;
    }
    det *= m[i][i];
    for (let r = i + 1; r < n; r++) {
      const factor = m[r][i] / m[i][i];
      for (let c = i; c < n; c++) {
        m[r][c] -= factor * m[i][c];
      }
    }
  }
  return cleanZero(det);
}

export function matrixInverse(a: MatrixData): MatrixData {
  const n = a.length;
  if (n !== a[0].length) throw new Error('Dimension ERROR: inverse requires square matrix');
  const aug = a.map((row, r) => [
    ...row,
    ...Array.from({ length: n }, (_, c) => (r === c ? 1 : 0)),
  ]);

  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(aug[r][i]) > Math.abs(aug[pivot][i])) pivot = r;
    }
    if (Math.abs(aug[pivot][i]) < 1e-12) {
      throw new Error('Math ERROR: matrix is singular (det = 0)');
    }
    [aug[i], aug[pivot]] = [aug[pivot], aug[i]];
    const diag = aug[i][i];
    for (let c = 0; c < 2 * n; c++) aug[i][c] /= diag;

    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = aug[r][i];
      for (let c = 0; c < 2 * n; c++) {
        aug[r][c] -= factor * aug[i][c];
      }
    }
  }

  return aug.map((row) => row.slice(n).map((v) => cleanZero(v)));
}

export function matrixTrace(a: MatrixData): number {
  const n = Math.min(a.length, a[0].length);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += a[i][i];
  return cleanZero(sum);
}

// ---------- Vector Operations (2D / 3D) ----------

export interface VectorAnalysis {
  sum: number[];
  diff: number[];
  dot: number;
  cross: number[] | null;
  magA: number;
  magB: number;
  unitA: number[];
  unitB: number[];
  angle: number | null;
}

export function analyzeVectors(
  a: number[],
  b: number[],
  angleUnit: AngleUnit
): VectorAnalysis {
  const dim = Math.min(a.length, b.length);
  const sum = Array.from({ length: dim }, (_, i) => cleanZero(a[i] + b[i]));
  const diff = Array.from({ length: dim }, (_, i) => cleanZero(a[i] - b[i]));
  let dot = 0;
  for (let i = 0; i < dim; i++) dot += a[i] * b[i];
  dot = cleanZero(dot);

  const magA = Math.hypot(...a.slice(0, dim));
  const magB = Math.hypot(...b.slice(0, dim));
  const unitA = magA > 0 ? a.slice(0, dim).map((v) => cleanZero(v / magA)) : a.slice(0, dim).map(() => 0);
  const unitB = magB > 0 ? b.slice(0, dim).map((v) => cleanZero(v / magB)) : b.slice(0, dim).map(() => 0);

  const cross =
    dim === 3
      ? [
          cleanZero(a[1] * b[2] - a[2] * b[1]),
          cleanZero(a[2] * b[0] - a[0] * b[2]),
          cleanZero(a[0] * b[1] - a[1] * b[0]),
        ]
      : null;

  let angle: number | null = null;
  if (magA > 0 && magB > 0) {
    const cosT = Math.max(-1, Math.min(1, dot / (magA * magB)));
    angle = cleanZero(fromRadians(Math.acos(cosT), angleUnit));
  }

  return { sum, diff, dot, cross, magA, magB, unitA, unitB, angle };
}

// ---------- Equation Solver ----------

export function solveLinearSystem(
  matrix: number[][],
  rhs: number[]
): { status: 'unique' | 'infinite' | 'none'; solutions: number[] } {
  const n = rhs.length;
  const aug = matrix.map((row, r) => [...row.slice(0, n), rhs[r]]);

  let rank = 0;
  for (let col = 0; col < n && rank < n; col++) {
    let pivot = rank;
    for (let r = rank + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    if (Math.abs(aug[pivot][col]) < 1e-11) continue;
    [aug[rank], aug[pivot]] = [aug[pivot], aug[rank]];
    const div = aug[rank][col];
    for (let c = col; c <= n; c++) aug[rank][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === rank) continue;
      const factor = aug[r][col];
      for (let c = col; c <= n; c++) aug[r][c] -= factor * aug[rank][c];
    }
    rank++;
  }

  for (let r = rank; r < n; r++) {
    if (Math.abs(aug[r][n]) > 1e-9) {
      return { status: 'none', solutions: [] };
    }
  }
  if (rank < n) {
    return { status: 'infinite', solutions: [] };
  }
  return {
    status: 'unique',
    solutions: aug.map((row) => cleanZero(row[n])),
  };
}

export function solveQuadraticEquation(
  a: number,
  b: number,
  c: number
): {
  kind: 'linear' | 'degenerate' | 'real-distinct' | 'real-equal' | 'complex';
  discriminant: number;
  roots: ComplexNum[];
  vertex?: { x: number; y: number };
} {
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) < 1e-12) {
      return { kind: 'degenerate', discriminant: 0, roots: [] };
    }
    return {
      kind: 'linear',
      discriminant: 0,
      roots: [{ re: cleanZero(-c / b), im: 0 }],
    };
  }
  const d = b * b - 4 * a * c;
  const vx = cleanZero(-b / (2 * a));
  const vy = cleanZero(a * vx * vx + b * vx + c);

  if (Math.abs(d) < 1e-11) {
    return {
      kind: 'real-equal',
      discriminant: 0,
      roots: [{ re: vx, im: 0 }],
      vertex: { x: vx, y: vy },
    };
  }
  if (d > 0) {
    const sd = Math.sqrt(d);
    return {
      kind: 'real-distinct',
      discriminant: cleanZero(d),
      roots: [
        { re: cleanZero((-b + sd) / (2 * a)), im: 0 },
        { re: cleanZero((-b - sd) / (2 * a)), im: 0 },
      ],
      vertex: { x: vx, y: vy },
    };
  }
  const sd = Math.sqrt(-d) / Math.abs(2 * a);
  return {
    kind: 'complex',
    discriminant: cleanZero(d),
    roots: [
      { re: vx, im: cleanZero(sd) },
      { re: vx, im: cleanZero(-sd) },
    ],
    vertex: { x: vx, y: vy },
  };
}

export function solveCubicEquation(
  a: number,
  b: number,
  c: number,
  d: number
): ComplexNum[] {
  if (Math.abs(a) < 1e-12) {
    return solveQuadraticEquation(b, c, d).roots;
  }
  const b1 = b / a;
  const c1 = c / a;
  const d1 = d / a;

  const p = c1 - (b1 * b1) / 3;
  const q = (2 * b1 * b1 * b1) / 27 - (b1 * c1) / 3 + d1;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const shift = b1 / 3;

  if (Math.abs(disc) < 1e-12) {
    if (Math.abs(q) < 1e-12) {
      return [{ re: cleanZero(-shift), im: 0 }];
    }
    const u = Math.cbrt(-q / 2);
    return [
      { re: cleanZero(2 * u - shift), im: 0 },
      { re: cleanZero(-u - shift), im: 0 },
    ];
  }

  if (disc > 0) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    const realRoot = cleanZero(u + v - shift);
    const realPart = cleanZero(-(u + v) / 2 - shift);
    const imagPart = cleanZero((Math.sqrt(3) / 2) * Math.abs(u - v));
    return [
      { re: realRoot, im: 0 },
      { re: realPart, im: imagPart },
      { re: realPart, im: -imagPart },
    ];
  }

  // Three distinct real roots (Casus irreducibilis via trigonometric method)
  const r = Math.sqrt((-p * p * p) / 27);
  const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
  const t = 2 * Math.sqrt(-p / 3);
  return [
    { re: cleanZero(t * Math.cos(phi / 3) - shift), im: 0 },
    { re: cleanZero(t * Math.cos((phi + 2 * Math.PI) / 3) - shift), im: 0 },
    { re: cleanZero(t * Math.cos((phi + 4 * Math.PI) / 3) - shift), im: 0 },
  ];
}

// ---------- Statistics & Linear Regression ----------

export interface OneVarStatsResult {
  n: number;
  sum: number;
  sumSq: number;
  mean: number;
  popSd: number;
  sampleSd: number;
  popVar: number;
  sampleVar: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

function medianOfSorted(arr: number[]): number {
  const m = arr.length;
  if (m === 0) return 0;
  const mid = Math.floor(m / 2);
  return m % 2 === 0 ? (arr[mid - 1] + arr[mid]) / 2 : arr[mid];
}

export function computeOneVarStats(
  items: Array<{ x: number; freq: number }>
): OneVarStatsResult {
  let n = 0;
  let sum = 0;
  let sumSq = 0;
  const expanded: number[] = [];

  for (const row of items) {
    if (!Number.isFinite(row.x) || !Number.isFinite(row.freq) || row.freq <= 0) continue;
    n += row.freq;
    sum += row.x * row.freq;
    sumSq += row.x * row.x * row.freq;
    const count = Math.min(200, Math.round(row.freq));
    for (let k = 0; k < count; k++) expanded.push(row.x);
  }

  if (n === 0) {
    throw new Error('Add at least one valid number with Freq > 0');
  }

  const mean = sum / n;
  const popVar = Math.max(0, sumSq / n - mean * mean);
  const sampleVar = n > 1 ? Math.max(0, (sumSq - n * mean * mean) / (n - 1)) : 0;

  expanded.sort((a, b) => a - b);
  const mid = Math.floor(expanded.length / 2);
  const lowerHalf = expanded.slice(0, mid);
  const upperHalf = expanded.slice(expanded.length % 2 === 0 ? mid : mid + 1);

  return {
    n,
    sum: cleanZero(sum),
    sumSq: cleanZero(sumSq),
    mean: cleanZero(mean),
    popSd: cleanZero(Math.sqrt(popVar)),
    sampleSd: cleanZero(Math.sqrt(sampleVar)),
    popVar: cleanZero(popVar),
    sampleVar: cleanZero(sampleVar),
    min: expanded[0],
    q1: expanded.length > 1 ? cleanZero(medianOfSorted(lowerHalf)) : expanded[0],
    median: cleanZero(medianOfSorted(expanded)),
    q3: expanded.length > 1 ? cleanZero(medianOfSorted(upperHalf)) : expanded[0],
    max: expanded[expanded.length - 1],
  };
}

export interface LinearRegressionResult {
  n: number;
  a: number; // intercept in y = a + bx
  b: number; // slope
  r: number;
  r2: number;
  meanX: number;
  meanY: number;
}

export function computeLinearRegression(
  points: Array<{ x: number; y: number }>
): LinearRegressionResult {
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const n = valid.length;
  if (n < 2) {
    throw new Error('Linear regression requires at least 2 (X, Y) points');
  }
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of valid) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    syy += p.y * p.y;
    sxy += p.x * p.y;
  }
  const meanX = sx / n;
  const meanY = sy / n;
  const ssxx = sxx - n * meanX * meanX;
  const ssyy = syy - n * meanY * meanY;
  const ssxy = sxy - n * meanX * meanY;
  if (Math.abs(ssxx) < 1e-14) {
    throw new Error('Math ERROR: vertical X points (variance of X is 0)');
  }
  const b = ssxy / ssxx;
  const a = meanY - b * meanX;
  const r = ssyy > 0 ? ssxy / Math.sqrt(ssxx * ssyy) : 0;

  return {
    n,
    a: cleanZero(a),
    b: cleanZero(b),
    r: cleanZero(r),
    r2: cleanZero(r * r),
    meanX: cleanZero(meanX),
    meanY: cleanZero(meanY),
  };
}
