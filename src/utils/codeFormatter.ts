/**
 * Pure client-side language detection, code formatting, minification,
 * JSON syntax diagnostics, and editor metrics utilities for Notepad.
 */

export type NotepadLanguage =
  | 'plaintext'
  | 'json'
  | 'html'
  | 'xml'
  | 'css'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'python'
  | 'sql'
  | 'markdown';

export interface LanguageMeta {
  id: NotepadLanguage;
  label: string;
  shortLabel: string;
  defaultExt: string;
  supportsFormat: boolean;
  supportsMinify: boolean;
  supportsSortKeys?: boolean;
}

export const NOTEPAD_LANGUAGES: LanguageMeta[] = [
  {
    id: 'plaintext',
    label: 'Plain Text (.txt)',
    shortLabel: 'Plain Text',
    defaultExt: 'txt',
    supportsFormat: true,
    supportsMinify: false,
  },
  {
    id: 'json',
    label: 'JSON (.json)',
    shortLabel: 'JSON',
    defaultExt: 'json',
    supportsFormat: true,
    supportsMinify: true,
    supportsSortKeys: true,
  },
  {
    id: 'javascript',
    label: 'JavaScript (.js)',
    shortLabel: 'JavaScript',
    defaultExt: 'js',
    supportsFormat: true,
    supportsMinify: false,
  },
  {
    id: 'typescript',
    label: 'TypeScript (.ts)',
    shortLabel: 'TypeScript',
    defaultExt: 'ts',
    supportsFormat: true,
    supportsMinify: false,
  },
  {
    id: 'jsx',
    label: 'React JSX (.jsx)',
    shortLabel: 'JSX',
    defaultExt: 'jsx',
    supportsFormat: true,
    supportsMinify: false,
  },
  {
    id: 'tsx',
    label: 'React TSX (.tsx)',
    shortLabel: 'TSX',
    defaultExt: 'tsx',
    supportsFormat: true,
    supportsMinify: false,
  },
  {
    id: 'html',
    label: 'HTML (.html)',
    shortLabel: 'HTML',
    defaultExt: 'html',
    supportsFormat: true,
    supportsMinify: true,
  },
  {
    id: 'css',
    label: 'CSS (.css)',
    shortLabel: 'CSS',
    defaultExt: 'css',
    supportsFormat: true,
    supportsMinify: true,
  },
  {
    id: 'python',
    label: 'Python (.py)',
    shortLabel: 'Python',
    defaultExt: 'py',
    supportsFormat: true,
    supportsMinify: false,
  },
  {
    id: 'sql',
    label: 'SQL (.sql)',
    shortLabel: 'SQL',
    defaultExt: 'sql',
    supportsFormat: true,
    supportsMinify: true,
  },
  {
    id: 'xml',
    label: 'XML / SVG (.xml)',
    shortLabel: 'XML',
    defaultExt: 'xml',
    supportsFormat: true,
    supportsMinify: true,
  },
  {
    id: 'markdown',
    label: 'Markdown (.md)',
    shortLabel: 'Markdown',
    defaultExt: 'md',
    supportsFormat: true,
    supportsMinify: false,
  },
];

export function getLanguageMeta(language: NotepadLanguage): LanguageMeta {
  return (
    NOTEPAD_LANGUAGES.find((l) => l.id === language) ?? NOTEPAD_LANGUAGES[0]
  );
}

export function normalizeLanguage(raw: string | undefined | null): NotepadLanguage {
  const val = (raw ?? '').trim().toLowerCase();
  if (NOTEPAD_LANGUAGES.some((l) => l.id === val)) {
    return val as NotepadLanguage;
  }
  return 'plaintext';
}

export function detectLanguageFromFilename(fileName: string): NotepadLanguage {
  const lower = fileName.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return 'plaintext';
  const ext = lower.slice(dotIdx + 1);

  switch (ext) {
    case 'json':
    case 'jsonc':
      return 'json';
    case 'html':
    case 'htm':
      return 'html';
    case 'xml':
    case 'svg':
    case 'xhtml':
    case 'plist':
      return 'xml';
    case 'css':
    case 'scss':
      return 'css';
    case 'js':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'jsx':
      return 'jsx';
    case 'ts':
    case 'mts':
    case 'cts':
      return 'typescript';
    case 'tsx':
      return 'tsx';
    case 'py':
    case 'pyw':
      return 'python';
    case 'sql':
      return 'sql';
    case 'md':
    case 'mdx':
    case 'markdown':
      return 'markdown';
    default:
      return 'plaintext';
  }
}

export interface CodeFormatResult {
  ok: boolean;
  output: string;
  message: string;
  line?: number;
  column?: number;
}

function sortJsonDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonDeep);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortJsonDeep(obj[key]);
    }
    return sorted;
  }
  return value;
}

function extractJsonErrorPosition(
  input: string,
  err: unknown
): { message: string; line?: number; column?: number } {
  const rawMessage =
    err instanceof Error ? err.message : 'Invalid JSON syntax.';

  const lineColMatch = rawMessage.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return {
      message: rawMessage,
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }

  const posMatch = rawMessage.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Math.max(0, Math.min(input.length, Number(posMatch[1])));
    const before = input.slice(0, pos);
    const lines = before.split('\n');
    return {
      message: rawMessage,
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  return { message: rawMessage };
}

const HTML_VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function formatMarkup(
  input: string,
  indentStr: string,
  isHtml: boolean
): string {
  const normalized = input.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';

  // Split into tags / comments / doctype / text segments while preserving quoted attrs
  const tokens: string[] = [];
  let i = 0;
  while (i < normalized.length) {
    if (normalized[i] === '<') {
      if (normalized.startsWith('<!--', i)) {
        const end = normalized.indexOf('-->', i + 4);
        const endPos = end === -1 ? normalized.length : end + 3;
        tokens.push(normalized.slice(i, endPos));
        i = endPos;
        continue;
      }
      if (normalized.startsWith('<![CDATA[', i)) {
        const end = normalized.indexOf(']]>', i + 9);
        const endPos = end === -1 ? normalized.length : end + 3;
        tokens.push(normalized.slice(i, endPos));
        i = endPos;
        continue;
      }
      let j = i + 1;
      let quote: string | null = null;
      while (j < normalized.length) {
        const ch = normalized[j];
        if (quote) {
          if (ch === quote) quote = null;
        } else {
          if (ch === '"' || ch === "'") quote = ch;
          else if (ch === '>') {
            j += 1;
            break;
          }
        }
        j += 1;
      }
      tokens.push(normalized.slice(i, j));
      i = j;
    } else {
      const nextTag = normalized.indexOf('<', i);
      const endPos = nextTag === -1 ? normalized.length : nextTag;
      const text = normalized.slice(i, endPos).replace(/\s+/g, ' ').trim();
      if (text) tokens.push(text);
      i = endPos;
    }
  }

  const lines: string[] = [];
  let depth = 0;

  for (let idx = 0; idx < tokens.length; idx++) {
    const token = tokens[idx];
    if (token.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      lines.push(`${indentStr.repeat(depth)}${token}`);
    } else if (
      token.startsWith('<!') ||
      token.startsWith('<?') ||
      token.startsWith('<![CDATA[')
    ) {
      lines.push(`${indentStr.repeat(depth)}${token}`);
    } else if (token.startsWith('<')) {
      const tagMatch = token.match(/^<\s*([a-zA-Z0-9:_-]+)/);
      const tagName = tagMatch ? tagMatch[1].toLowerCase() : '';
      const selfClosing =
        token.endsWith('/>') || (isHtml && HTML_VOID_TAGS.has(tagName));

      // Keep <tag>short text</tag> on one line when simple
      const nextToken = tokens[idx + 1];
      const closeToken = tokens[idx + 2];
      if (
        !selfClosing &&
        nextToken &&
        !nextToken.startsWith('<') &&
        nextToken.length <= 60 &&
        closeToken &&
        closeToken.toLowerCase() === `</${tagName}>`
      ) {
        lines.push(`${indentStr.repeat(depth)}${token}${nextToken}${closeToken}`);
        idx += 2;
        continue;
      }

      lines.push(`${indentStr.repeat(depth)}${token}`);
      if (!selfClosing) {
        depth += 1;
      }
    } else {
      lines.push(`${indentStr.repeat(depth)}${token}`);
    }
  }

  return lines.join('\n');
}

function minifyMarkup(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatCss(input: string, indentStr: string): string {
  const src = input.replace(/\r\n?/g, '\n').trim();
  if (!src) return '';

  let out = '';
  let depth = 0;
  let i = 0;
  let inQuote: string | null = null;
  let inParen = 0;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    // Comments
    if (!inQuote && ch === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      const endPos = end === -1 ? src.length : end + 2;
      const comment = src.slice(i, endPos).trim();
      out = out.trimEnd();
      if (out && !out.endsWith('\n')) out += '\n';
      out += `${indentStr.repeat(depth)}${comment}\n`;
      i = endPos;
      continue;
    }

    if (inQuote) {
      out += ch;
      if (ch === '\\' && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === inQuote) inQuote = null;
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'") {
      inQuote = ch;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '(') inParen += 1;
    if (ch === ')' && inParen > 0) inParen -= 1;

    if (ch === '{') {
      out = out.replace(/[ \t]+$/g, '');
      if (!out.endsWith(' ') && !out.endsWith('\n') && out.length > 0) {
        out += ' ';
      }
      depth += 1;
      out += '{\n' + indentStr.repeat(depth);
      i += 1;
      while (i < src.length && /\s/.test(src[i])) i += 1;
      continue;
    }

    if (ch === '}') {
      out = out.replace(/\s+$/g, '');
      depth = Math.max(0, depth - 1);
      out += '\n' + indentStr.repeat(depth) + '}\n';
      if (depth === 0) out += '\n';
      else out += indentStr.repeat(depth);
      i += 1;
      while (i < src.length && /\s/.test(src[i])) i += 1;
      continue;
    }

    if (ch === ';' && inParen === 0) {
      out = out.replace(/[ \t]+$/g, '') + ';\n' + indentStr.repeat(depth);
      i += 1;
      while (i < src.length && /\s/.test(src[i])) i += 1;
      continue;
    }

    if (ch === ':' && inParen === 0 && depth > 0) {
      // Check if this looks like property declaration rather than pseudo-selector inside nested rules
      out = out.replace(/[ \t]+$/g, '') + ': ';
      i += 1;
      while (i < src.length && src[i] === ' ') i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      if (!out.endsWith(' ') && !out.endsWith('\n') && !out.endsWith(indentStr)) {
        out += ' ';
      }
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function minifyCss(input: string): string {
  const src = input.replace(/\/\*[\s\S]*?\*\//g, '');
  let out = '';
  let inQuote: string | null = null;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuote) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += src[i + 1];
        i += 1;
        continue;
      }
      if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      out += ch;
      continue;
    }
    if (/\s/.test(ch)) {
      const prev = out[out.length - 1] ?? '';
      const next = src[i + 1] ?? '';
      if (
        prev &&
        next &&
        !/[\s{:;,>+~()]/.test(prev) &&
        !/[\s{:;,>+~()]/.test(next)
      ) {
        out += ' ';
      }
      continue;
    }
    if (ch === '}' && out.endsWith(';')) {
      out = out.slice(0, -1);
    }
    out += ch;
  }
  return out.trim();
}

function formatBraceCode(input: string, indentStr: string): string {
  const normalized = input.replace(/\r\n?/g, '\n');
  if (!normalized.trim()) return '';

  const rawLines = normalized.split('\n');
  const result: string[] = [];
  let depth = 0;
  let inBlockComment = false;
  let blankStreak = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      blankStreak += 1;
      if (blankStreak <= 1 && result.length > 0) {
        result.push('');
      }
      continue;
    }
    blankStreak = 0;

    // Count net brace delta outside strings/comments for formatting indentation
    let leadingClosing = 0;
    let scan = trimmed;
    while (scan.startsWith('}') || scan.startsWith(']') || scan.startsWith(')')) {
      leadingClosing += 1;
      scan = scan.slice(1).trimStart();
    }

    const lineDepth = Math.max(0, depth - leadingClosing);
    result.push(`${indentStr.repeat(lineDepth)}${trimmed}`);

    // Update depth scanning characters safely
    let netDelta = 0;
    let quote: string | null = null;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      const next = trimmed[i + 1];

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i += 1;
        }
        continue;
      }

      if (quote) {
        if (ch === '\\') {
          i += 1;
          continue;
        }
        if (ch === quote) quote = null;
        continue;
      }

      if (ch === '/' && next === '/') break;
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
        continue;
      }
      if (ch === '{' || ch === '[' || ch === '(') netDelta += 1;
      else if (ch === '}' || ch === ']' || ch === ')') netDelta -= 1;
    }

    depth = Math.max(0, depth + netDelta);
  }

  return result.join('\n').trim();
}

function formatPython(input: string, tabSize: 2 | 4): string {
  const indent = ' '.repeat(tabSize);
  const lines = input.replace(/\r\n?/g, '\n').split('\n');
  const cleaned: string[] = [];
  let blankStreak = 0;

  for (const line of lines) {
    // Expand leading tabs only so strings aren't altered
    const leadMatch = line.match(/^([ \t]*)(.*)$/);
    const rawLead = leadMatch ? leadMatch[1] : '';
    const body = (leadMatch ? leadMatch[2] : line).replace(/[ \t]+$/g, '');

    if (!body) {
      blankStreak += 1;
      if (blankStreak <= 2 && cleaned.length > 0) {
        cleaned.push('');
      }
      continue;
    }
    blankStreak = 0;
    const normalizedLead = rawLead.replace(/\t/g, indent);
    cleaned.push(`${normalizedLead}${body}`);
  }

  while (cleaned.length > 0 && cleaned[cleaned.length - 1] === '') {
    cleaned.pop();
  }
  return cleaned.join('\n');
}

const SQL_CLAUSE_REGEX =
  /\b(SELECT|FROM|WHERE|LEFT OUTER JOIN|RIGHT OUTER JOIN|FULL OUTER JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN|CROSS JOIN|JOIN|ON|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|CREATE TABLE|ALTER TABLE|UNION ALL|UNION|AND|OR)\b/gi;

function formatSql(input: string, indentStr: string): string {
  const src = input.replace(/\r\n?/g, '\n').trim();
  if (!src) return '';

  // Tokenize keeping strings and comments intact
  let out = '';
  let i = 0;
  let quote: string | null = null;
  const segments: Array<{ kind: 'code' | 'literal'; text: string }> = [];
  let buf = '';

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (!quote && ch === '-' && next === '-') {
      if (buf) {
        segments.push({ kind: 'code', text: buf });
        buf = '';
      }
      const nl = src.indexOf('\n', i);
      const end = nl === -1 ? src.length : nl;
      segments.push({ kind: 'literal', text: `\n${src.slice(i, end)}\n` });
      i = end + 1;
      continue;
    }

    if (!quote && ch === '/' && next === '*') {
      if (buf) {
        segments.push({ kind: 'code', text: buf });
        buf = '';
      }
      const end = src.indexOf('*/', i + 2);
      const endPos = end === -1 ? src.length : end + 2;
      segments.push({ kind: 'literal', text: src.slice(i, endPos) });
      i = endPos;
      continue;
    }

    if (quote) {
      buf += ch;
      if (ch === quote && next === quote) {
        buf += next;
        i += 2;
        continue;
      }
      if (ch === quote) {
        segments.push({ kind: 'literal', text: buf });
        buf = '';
        quote = null;
      }
      i += 1;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      if (buf) {
        segments.push({ kind: 'code', text: buf });
        buf = '';
      }
      quote = ch;
      buf = ch;
      i += 1;
      continue;
    }

    buf += ch;
    i += 1;
  }

  if (buf) {
    segments.push({ kind: quote ? 'literal' : 'code', text: buf });
  }

  for (const seg of segments) {
    if (seg.kind === 'literal') {
      out += seg.text;
    } else {
      const collapsed = seg.text.replace(/\s+/g, ' ');
      const withBreaks = collapsed.replace(SQL_CLAUSE_REGEX, (kw) => {
        const upper = kw.toUpperCase();
        if (upper === 'AND' || upper === 'OR') {
          return `\n${indentStr}${upper}`;
        }
        return `\n${upper}`;
      });
      out += withBreaks;
    }
  }

  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').replace(/^ +(?=\S)/, (m) => (m.length >= indentStr.length ? indentStr : '')))
    .filter((line, idx, arr) => !(idx === 0 && !line) && !(idx > 0 && !line && !arr[idx - 1]))
    .join('\n')
    .trim();
}

function formatPlainOrMarkdown(input: string): string {
  const lines = input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''));

  const out: string[] = [];
  let blankStreak = 0;
  for (const line of lines) {
    if (!line) {
      blankStreak += 1;
      if (blankStreak <= 2 && out.length > 0) out.push('');
    } else {
      blankStreak = 0;
      out.push(line);
    }
  }
  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop();
  }
  return out.join('\n');
}

export function formatCode(
  content: string,
  language: NotepadLanguage,
  options: { tabSize: 2 | 4; sortJsonKeys?: boolean }
): CodeFormatResult {
  const indentStr = ' '.repeat(options.tabSize);

  if (!content.trim()) {
    return {
      ok: true,
      output: '',
      message: 'Nothing to format.',
    };
  }

  if (language === 'json') {
    try {
      const parsed = JSON.parse(content);
      const target = options.sortJsonKeys ? sortJsonDeep(parsed) : parsed;
      return {
        ok: true,
        output: JSON.stringify(target, null, options.tabSize),
        message: options.sortJsonKeys
          ? 'Formatted & sorted JSON keys.'
          : 'Formatted JSON successfully.',
      };
    } catch (err) {
      const diag = extractJsonErrorPosition(content, err);
      return {
        ok: false,
        output: content,
        message: diag.message,
        line: diag.line,
        column: diag.column,
      };
    }
  }

  if (language === 'html' || language === 'xml') {
    return {
      ok: true,
      output: formatMarkup(content, indentStr, language === 'html'),
      message: `Formatted ${language.toUpperCase()} indentation.`,
    };
  }

  if (language === 'css') {
    return {
      ok: true,
      output: formatCss(content, indentStr),
      message: 'Formatted CSS stylesheet.',
    };
  }

  if (
    language === 'javascript' ||
    language === 'typescript' ||
    language === 'jsx' ||
    language === 'tsx'
  ) {
    return {
      ok: true,
      output: formatBraceCode(content, indentStr),
      message: `Formatted ${getLanguageMeta(language).shortLabel} code.`,
    };
  }

  if (language === 'python') {
    return {
      ok: true,
      output: formatPython(content, options.tabSize),
      message: 'Cleaned Python indentation and whitespace.',
    };
  }

  if (language === 'sql') {
    return {
      ok: true,
      output: formatSql(content, indentStr),
      message: 'Formatted SQL query clauses.',
    };
  }

  return {
    ok: true,
    output: formatPlainOrMarkdown(content),
    message: 'Cleaned trailing spaces and line breaks.',
  };
}

export function minifyCode(
  content: string,
  language: NotepadLanguage
): CodeFormatResult {
  if (!content.trim()) {
    return { ok: true, output: '', message: 'Nothing to minify.' };
  }

  if (language === 'json') {
    try {
      const parsed = JSON.parse(content);
      return {
        ok: true,
        output: JSON.stringify(parsed),
        message: 'Minified JSON to single line.',
      };
    } catch (err) {
      const diag = extractJsonErrorPosition(content, err);
      return {
        ok: false,
        output: content,
        message: diag.message,
        line: diag.line,
        column: diag.column,
      };
    }
  }

  if (language === 'css') {
    return {
      ok: true,
      output: minifyCss(content),
      message: 'Minified CSS stylesheet.',
    };
  }

  if (language === 'html' || language === 'xml') {
    return {
      ok: true,
      output: minifyMarkup(content),
      message: `Minified ${language.toUpperCase()}.`,
    };
  }

  if (language === 'sql') {
    return {
      ok: true,
      output: content.replace(/\s+/g, ' ').trim(),
      message: 'Compacted SQL query.',
    };
  }

  return {
    ok: false,
    output: content,
    message: `Minify is not available for ${getLanguageMeta(language).shortLabel}.`,
  };
}

export function computeEditorMetrics(content: string): {
  words: number;
  chars: number;
  bytes: number;
  formattedSize: string;
} {
  const trimmed = content.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const chars = content.length;
  const bytes = new TextEncoder().encode(content).length;
  const formattedSize =
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${(bytes / 1024).toFixed(2)} KB`
        : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  return { words, chars, bytes, formattedSize };
}

export type TextTransformMode =
  | 'uppercase'
  | 'lowercase'
  | 'capitalize'
  | 'sentence'
  | 'trim-spaces'
  | 'remove-empty-lines'
  | 'sort-lines';

export function applyTextTransform(
  input: string,
  mode: TextTransformMode
): string {
  switch (mode) {
    case 'uppercase':
      return input.toUpperCase();
    case 'lowercase':
      return input.toLowerCase();
    case 'capitalize':
      return input
        .toLowerCase()
        .replace(
          /(^|[\s\-_/.,;:(["'])(\p{L})/gu,
          (_m, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`
        );
    case 'sentence':
      return input
        .toLowerCase()
        .replace(
          /(^\s*|[.!?।]\s+)(\p{L})/gu,
          (_m, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`
        );
    case 'trim-spaces':
      return input
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+$/g, ''))
        .join('\n');
    case 'remove-empty-lines':
      return input
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .join('\n');
    case 'sort-lines':
      return input
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .sort((a, b) => a.localeCompare(b))
        .join('\n');
  }
}
