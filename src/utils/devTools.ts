/**
 * Pure client-side developer utilities:
 * JSON formatting/validation, UTF-8 Base64, URL parsing, JWT decoding,
 * safe Regex evaluation, and CSPRNG password generation.
 */

export type DevToolkitTabId =
  | 'json'
  | 'encoding'
  | 'jwt'
  | 'regex-password'
  | 'case-converter'
  | 'color-studio';
export type JsonIndentOption = '2' | '4' | 'tab';

export interface JsonProcessResult {
  isValid: boolean;
  output: string;
  errorMessage?: string;
  line?: number;
  column?: number;
}

export interface UrlBreakdownResult {
  ok: boolean;
  protocol?: string;
  host?: string;
  pathname?: string;
  hash?: string;
  params: Array<{ key: string; value: string }>;
  error?: string;
}

export interface JwtTimestampClaim {
  claim: 'iat' | 'exp' | 'nbf';
  label: string;
  unixSeconds: number;
  formattedLocal: string;
}

export interface DecodedJwtResult {
  isValid: boolean;
  error?: string;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  signature?: string;
  algorithm?: string;
  tokenType?: string;
  status: 'active' | 'expired' | 'not_yet_valid' | 'no_exp';
  timestamps: JwtTimestampClaim[];
}

export interface RegexMatchItem {
  index: number;
  end: number;
  text: string;
  groups: string[];
  namedGroups?: Record<string, string>;
}

export interface HighlightSegment {
  text: string;
  isMatch: boolean;
  matchNumber?: number;
}

export interface RegexEvaluationResult {
  isValid: boolean;
  error?: string;
  matches: RegexMatchItem[];
  segments: HighlightSegment[];
  truncated?: boolean;
}

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PasswordStrengthInfo {
  label: 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  score: 1 | 2 | 3 | 4;
  entropyBits: number;
}

// ============================================================================
// 1. JSON Formatter & Validator
// ============================================================================

export function sortJsonKeysRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeysRecursively);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortJsonKeysRecursively(obj[key]);
    }
    return sorted;
  }
  return value;
}

function extractLineAndColumn(
  raw: string,
  errMsg: string
): { line?: number; column?: number } {
  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(errMsg);
  if (lineColMatch) {
    return {
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }

  const posMatch = /position\s+(\d+)/i.exec(errMsg);
  if (posMatch) {
    const pos = Math.max(0, Math.min(raw.length, Number(posMatch[1])));
    const before = raw.slice(0, pos);
    const lines = before.split('\n');
    return {
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  return {};
}

export function processJsonText(
  raw: string,
  options: {
    mode: 'pretty' | 'minify';
    indent: JsonIndentOption;
    sortKeys: boolean;
  }
): JsonProcessResult {
  if (!raw.trim()) {
    return { isValid: false, output: '', errorMessage: 'Paste or type JSON to validate.' };
  }

  try {
    let parsed: unknown = JSON.parse(raw);
    if (options.sortKeys) {
      parsed = sortJsonKeysRecursively(parsed);
    }
    const indentArg =
      options.mode === 'minify'
        ? undefined
        : options.indent === 'tab'
          ? '\t'
          : Number(options.indent);
    const output = JSON.stringify(parsed, null, indentArg);
    return { isValid: true, output };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
    const { line, column } = extractLineAndColumn(raw, message);
    return {
      isValid: false,
      output: '',
      errorMessage: message,
      line,
      column,
    };
  }
}

export function escapeJsonString(raw: string): string {
  return JSON.stringify(raw).slice(1, -1);
}

export function unescapeJsonString(raw: string): {
  ok: boolean;
  output: string;
  error?: string;
} {
  const trimmed = raw.trim();
  try {
    if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
      const parsed = JSON.parse(trimmed);
      return {
        ok: true,
        output: typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2),
      };
    }
    const parsed = JSON.parse(`"${raw.replace(/"/g, '\\"').replace(/\\\\"/g, '\\"')}"`);
    return { ok: true, output: String(parsed) };
  } catch (err: unknown) {
    return {
      ok: false,
      output: '',
      error: err instanceof Error ? err.message : 'Unable to unescape string.',
    };
  }
}

// ============================================================================
// 2. Base64 & URL Encoder / Decoder
// ============================================================================

export function encodeBase64Utf8(text: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  const base64 = btoa(binary);
  if (!urlSafe) return base64;
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBase64Utf8(
  rawBase64: string
): { ok: true; text: string } | { ok: false; error: string } {
  const cleaned = rawBase64.replace(/\s+/g, '');
  if (!cleaned) return { ok: true, text: '' };

  let normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const mod = normalized.length % 4;
  if (mod === 1) {
    return { ok: false, error: 'Invalid Base64 string length.' };
  }
  if (mod > 0) {
    normalized += '='.repeat(4 - mod);
  }

  try {
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { ok: true, text };
  } catch {
    return { ok: false, error: 'Invalid Base64 or malformed UTF-8 byte sequence.' };
  }
}

export function parseUrlBreakdown(rawUrl: string): UrlBreakdownResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, params: [], error: 'Enter a URL to inspect query parameters.' };
  }

  try {
    const url = new URL(trimmed);
    const params: Array<{ key: string; value: string }> = [];
    url.searchParams.forEach((value, key) => {
      params.push({ key, value });
    });

    return {
      ok: true,
      protocol: url.protocol.replace(/:$/, ''),
      host: url.host,
      pathname: url.pathname,
      hash: url.hash,
      params,
    };
  } catch {
    return {
      ok: false,
      params: [],
      error: 'Enter a full URL including protocol (e.g., https://example.com?a=1).',
    };
  }
}

// ============================================================================
// 3. Client-Side JWT Decoder
// ============================================================================

const JWT_CLAIM_LABELS: Record<'iat' | 'exp' | 'nbf', string> = {
  iat: 'Issued At (iat)',
  exp: 'Expires At (exp)',
  nbf: 'Not Before (nbf)',
};

export function decodeJwtToken(
  rawToken: string,
  nowEpochSeconds: number = Math.floor(Date.now() / 1000)
): DecodedJwtResult {
  const token = rawToken.trim();
  if (!token) {
    return {
      isValid: false,
      status: 'no_exp',
      timestamps: [],
      error: 'Paste a JWT token (header.payload.signature) to decode.',
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      isValid: false,
      status: 'no_exp',
      timestamps: [],
      error: `Expected 3 dot-separated JWT segments, found ${parts.length}.`,
    };
  }

  const [headerB64, payloadB64, signature] = parts;
  const headerDecoded = decodeBase64Utf8(headerB64);
  if (!headerDecoded.ok) {
    return {
      isValid: false,
      status: 'no_exp',
      timestamps: [],
      error: `Header decode failed: ${headerDecoded.error}`,
    };
  }

  const payloadDecoded = decodeBase64Utf8(payloadB64);
  if (!payloadDecoded.ok) {
    return {
      isValid: false,
      status: 'no_exp',
      timestamps: [],
      error: `Payload decode failed: ${payloadDecoded.error}`,
    };
  }

  try {
    const header = JSON.parse(headerDecoded.text) as Record<string, unknown>;
    const payload = JSON.parse(payloadDecoded.text) as Record<string, unknown>;

    const timestamps: JwtTimestampClaim[] = [];
    for (const key of ['iat', 'nbf', 'exp'] as const) {
      const val = payload[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        timestamps.push({
          claim: key,
          label: JWT_CLAIM_LABELS[key],
          unixSeconds: val,
          formattedLocal: new Date(val * 1000).toLocaleString(),
        });
      }
    }

    let status: DecodedJwtResult['status'] = 'no_exp';
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
      status = nowEpochSeconds >= payload.exp ? 'expired' : 'active';
    }
    if (
      status !== 'expired' &&
      typeof payload.nbf === 'number' &&
      Number.isFinite(payload.nbf) &&
      nowEpochSeconds < payload.nbf
    ) {
      status = 'not_yet_valid';
    }

    return {
      isValid: true,
      header,
      payload,
      signature,
      algorithm: typeof header.alg === 'string' ? header.alg : 'Unknown',
      tokenType: typeof header.typ === 'string' ? header.typ : 'JWT',
      status,
      timestamps,
    };
  } catch {
    return {
      isValid: false,
      status: 'no_exp',
      timestamps: [],
      error: 'JWT header or payload is not valid JSON.',
    };
  }
}

// ============================================================================
// 4. Regex Tester & Cryptographic Password Generator
// ============================================================================

const MAX_REGEX_MATCHES = 1500;

export function evaluateRegex(
  pattern: string,
  flags: string,
  testString: string
): RegexEvaluationResult {
  if (!pattern) {
    return {
      isValid: true,
      matches: [],
      segments: testString ? [{ text: testString, isMatch: false }] : [],
    };
  }

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags);
  } catch (err: unknown) {
    return {
      isValid: false,
      error: err instanceof Error ? err.message : 'Invalid regular expression.',
      matches: [],
      segments: testString ? [{ text: testString, isMatch: false }] : [],
    };
  }

  const matches: RegexMatchItem[] = [];
  let truncated = false;

  if (flags.includes('g')) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(testString)) !== null) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        text: m[0],
        groups: m.slice(1).map((g) => g ?? ''),
        namedGroups: m.groups ? { ...m.groups } : undefined,
      });

      if (matches.length >= MAX_REGEX_MATCHES) {
        truncated = true;
        break;
      }

      if (m[0].length === 0) {
        regex.lastIndex += 1;
        if (regex.lastIndex > testString.length) break;
      }
    }
  } else {
    const m = regex.exec(testString);
    if (m) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        text: m[0],
        groups: m.slice(1).map((g) => g ?? ''),
        namedGroups: m.groups ? { ...m.groups } : undefined,
      });
    }
  }

  // Build non-overlapping segments for safe React highlight rendering
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  matches.forEach((item, idx) => {
    if (item.end <= item.index) return; // skip zero-length highlights in visual text
    if (item.index > cursor) {
      segments.push({ text: testString.slice(cursor, item.index), isMatch: false });
    }
    if (item.index >= cursor) {
      segments.push({
        text: testString.slice(item.index, item.end),
        isMatch: true,
        matchNumber: idx + 1,
      });
      cursor = item.end;
    }
  });

  if (cursor < testString.length) {
    segments.push({ text: testString.slice(cursor), isMatch: false });
  }

  return {
    isValid: true,
    matches,
    segments,
    truncated,
  };
}

const CHAR_SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?',
} as const;

const AMBIGUOUS_CHARS = new Set(['0', 'O', 'o', 'l', '1', 'I']);

function getSecureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % maxExclusive;
    }
  }
}

function buildCharPool(options: PasswordGeneratorOptions): {
  pools: string[];
  combined: string;
} {
  const filterSet = (chars: string) =>
    options.excludeAmbiguous
      ? [...chars].filter((c) => !AMBIGUOUS_CHARS.has(c)).join('')
      : chars;

  const pools: string[] = [];
  if (options.uppercase) pools.push(filterSet(CHAR_SETS.uppercase));
  if (options.lowercase) pools.push(filterSet(CHAR_SETS.lowercase));
  if (options.numbers) pools.push(filterSet(CHAR_SETS.numbers));
  if (options.symbols) pools.push(filterSet(CHAR_SETS.symbols));

  const validPools = pools.filter((p) => p.length > 0);
  return {
    pools: validPools,
    combined: validPools.join(''),
  };
}

export function generateSecurePassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(4, Math.min(128, Math.round(options.length)));
  const { pools, combined } = buildCharPool(options);
  if (!combined) return '';

  const chars: string[] = [];

  // Guarantee at least one character from each enabled set when length permits
  for (const pool of pools) {
    if (chars.length < length) {
      chars.push(pool[getSecureRandomInt(pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[getSecureRandomInt(combined.length)]);
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getSecureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function generateSecurePasswords(
  options: PasswordGeneratorOptions,
  count: number
): string[] {
  const safeCount = Math.max(1, Math.min(20, count));
  return Array.from({ length: safeCount }, () => generateSecurePassword(options));
}

export function evaluatePasswordStrength(password: string): PasswordStrengthInfo {
  if (!password) {
    return { label: 'Weak', score: 1, entropyBits: 0 };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 28;

  const entropyBits = Math.round(password.length * Math.log2(Math.max(2, poolSize)));

  if (entropyBits >= 80) {
    return { label: 'Very Strong', score: 4, entropyBits };
  }
  if (entropyBits >= 60) {
    return { label: 'Strong', score: 3, entropyBits };
  }
  if (entropyBits >= 40) {
    return { label: 'Fair', score: 2, entropyBits };
  }
  return { label: 'Weak', score: 1, entropyBits };
}
