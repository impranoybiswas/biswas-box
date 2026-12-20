/**
 * Pure client-side text case conversion, line sorting/cleanup,
 * cursor selection tracking, and text distribution statistics.
 */

export type CaseConversionMode =
  | 'original'
  | 'sentence'
  | 'lower'
  | 'upper'
  | 'title'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'constant'
  | 'kebab'
  | 'cobol'
  | 'train'
  | 'alternating'
  | 'inverse';

export type LineSortMode =
  | 'alpha-asc'
  | 'alpha-desc'
  | 'last-word-asc'
  | 'last-word-desc'
  | 'reverse'
  | 'randomize';

export interface SelectionPosition {
  line: number;
  column: number;
  position: number;
}

export interface FrequencyEntry {
  key: string;
  count: number;
}

export interface TextInspectorStats {
  characters: number;
  words: number;
  lines: number;
  sentences: number;
  paragraphs: number;
  bytes: number;
  wordDistribution: FrequencyEntry[];
  charDistribution: FrequencyEntry[];
}

/**
 * Split a phrase/identifier into normalized word tokens
 * handling camelCase, PascalCase, snake_case, kebab-case, spaces, and punctuation.
 */
function tokenizeWords(input: string): string[] {
  if (!input.trim()) return [];
  const separated = input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ');
  const matches = separated.match(/[\p{L}\p{N}]+/gu);
  return matches ? matches : [];
}

function capitalizeWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function transformLineByTokens(
  line: string,
  mapper: (words: string[]) => string
): string {
  if (!line.trim()) return line;
  const words = tokenizeWords(line);
  if (words.length === 0) return line;
  return mapper(words);
}

/**
 * Convert text according to the selected case mode.
 * Identifier modes (camel, pascal, snake, constant, kebab, cobol, train)
 * transform each line independently so multi-line lists stay multi-line.
 */
export function convertTextCase(
  text: string,
  mode: CaseConversionMode,
  originalText?: string
): string {
  if (mode === 'original') {
    return originalText ?? text;
  }

  switch (mode) {
    case 'lower':
      return text.toLowerCase();

    case 'upper':
      return text.toUpperCase();

    case 'sentence': {
      const lower = text.toLowerCase();
      return lower.replace(
        /(^\s*[\p{L}]|[.!?]\s+[\p{L}]|\r?\n\s*[\p{L}])/gu,
        (match) => match.toUpperCase()
      );
    }

    case 'title': {
      const minorWords = new Set([
        'a',
        'an',
        'and',
        'as',
        'at',
        'but',
        'by',
        'for',
        'in',
        'nor',
        'of',
        'on',
        'or',
        'per',
        'the',
        'to',
        'up',
        'via',
      ]);
      return text
        .split(/(\r?\n)/)
        .map((segment) => {
          if (segment === '\n' || segment === '\r\n') return segment;
          const words = segment.split(/(\s+)/);
          const wordIndices = words
            .map((w, idx) => ({ w, idx }))
            .filter((item) => item.w.trim().length > 0);
          const lastWordIdx =
            wordIndices.length > 0 ? wordIndices[wordIndices.length - 1].idx : -1;
          const firstWordIdx = wordIndices.length > 0 ? wordIndices[0].idx : -1;

          return words
            .map((token, idx) => {
              if (!token.trim()) return token;
              const lower = token.toLowerCase();
              if (idx !== firstWordIdx && idx !== lastWordIdx && minorWords.has(lower)) {
                return lower;
              }
              return token.replace(/[\p{L}][\p{L}\p{N}']*/gu, (w) =>
                capitalizeWord(w)
              );
            })
            .join('');
        })
        .join('');
    }

    case 'camel':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) =>
            words
              .map((w, i) => (i === 0 ? w.toLowerCase() : capitalizeWord(w)))
              .join('')
          )
        )
        .join('\n');

    case 'pascal':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) => words.map(capitalizeWord).join(''))
        )
        .join('\n');

    case 'snake':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) =>
            words.map((w) => w.toLowerCase()).join('_')
          )
        )
        .join('\n');

    case 'constant':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) =>
            words.map((w) => w.toUpperCase()).join('_')
          )
        )
        .join('\n');

    case 'kebab':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) =>
            words.map((w) => w.toLowerCase()).join('-')
          )
        )
        .join('\n');

    case 'cobol':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) =>
            words.map((w) => w.toUpperCase()).join('-')
          )
        )
        .join('\n');

    case 'train':
      return text
        .split(/\r?\n/)
        .map((line) =>
          transformLineByTokens(line, (words) => words.map(capitalizeWord).join('-'))
        )
        .join('\n');

    case 'alternating': {
      let toggle = false;
      return Array.from(text)
        .map((ch) => {
          if (/\p{L}/u.test(ch)) {
            const out = toggle ? ch.toUpperCase() : ch.toLowerCase();
            toggle = !toggle;
            return out;
          }
          return ch;
        })
        .join('');
    }

    case 'inverse':
      return Array.from(text)
        .map((ch) => {
          const upper = ch.toUpperCase();
          const lower = ch.toLowerCase();
          if (ch === upper && ch !== lower) return lower;
          if (ch === lower && ch !== upper) return upper;
          return ch;
        })
        .join('');

    default:
      return text;
  }
}

function getLastWord(line: string): string {
  const parts = line.trim().split(/\s+/);
  return (parts[parts.length - 1] ?? '').toLowerCase();
}

/**
 * Sort or reorder lines of text.
 */
export function sortTextLines(text: string, mode: LineSortMode): string {
  const lines = text.split(/\r?\n/);

  switch (mode) {
    case 'alpha-asc':
      return [...lines].sort((a, b) => a.localeCompare(b)).join('\n');

    case 'alpha-desc':
      return [...lines].sort((a, b) => b.localeCompare(a)).join('\n');

    case 'last-word-asc':
      return [...lines]
        .sort((a, b) => getLastWord(a).localeCompare(getLastWord(b)))
        .join('\n');

    case 'last-word-desc':
      return [...lines]
        .sort((a, b) => getLastWord(b).localeCompare(getLastWord(a)))
        .join('\n');

    case 'reverse':
      return [...lines].reverse().join('\n');

    case 'randomize': {
      const copy = [...lines];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.join('\n');
    }

    default:
      return text;
  }
}

export function trimLinesWhitespace(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .join('\n');
}

export function removeEmptyLines(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .join('\n');
}

export function deduplicateLines(text: string): string {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!seen.has(line)) {
      seen.add(line);
      result.push(line);
    }
  }
  return result.join('\n');
}

/**
 * Compute 1-based line, 1-based column, and 0-based character index from cursor offset.
 */
export function getSelectionPosition(
  text: string,
  selectionStart: number
): SelectionPosition {
  const clamped = Math.max(0, Math.min(selectionStart, text.length));
  const before = text.slice(0, clamped);
  const splitLines = before.split('\n');
  const line = splitLines.length;
  const column = (splitLines[splitLines.length - 1]?.length ?? 0) + 1;
  return {
    line,
    column,
    position: clamped,
  };
}

/**
 * Compute comprehensive live inspector statistics and frequency distributions.
 */
export function inspectTextStats(text: string): TextInspectorStats {
  const characters = text.length;
  const bytes = new TextEncoder().encode(text).length;

  const trimmed = text.trim();
  const wordsList = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const words = wordsList.length;

  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;

  const sentences = trimmed
    ? trimmed.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim().length > 0).length
    : 0;

  const paragraphs = trimmed
    ? trimmed.split(/\r?\n\s*\r?\n/).filter((p) => p.trim().length > 0).length
    : 0;

  const wordCounts = new Map<string, number>();
  for (const rawWord of wordsList) {
    const clean = rawWord.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
    if (!clean) continue;
    wordCounts.set(clean, (wordCounts.get(clean) ?? 0) + 1);
  }

  const wordDistribution: FrequencyEntry[] = Array.from(wordCounts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, 50);

  const charCounts = new Map<string, number>();
  for (const ch of text) {
    const label = ch === ' ' ? '␣ (space)' : ch === '\n' ? '↵ (newline)' : ch === '\t' ? '⇥ (tab)' : ch;
    charCounts.set(label, (charCounts.get(label) ?? 0) + 1);
  }

  const charDistribution: FrequencyEntry[] = Array.from(charCounts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, 50);

  return {
    characters,
    words,
    lines,
    sentences,
    paragraphs,
    bytes,
    wordDistribution,
    charDistribution,
  };
}
