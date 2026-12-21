import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export type DataFormat = 'excel' | 'csv' | 'tsv' | 'json';

export type DataRow = Record<string, unknown>;

export interface ParsedDataResult {
  sheets: Record<string, DataRow[]>;
  sheetNames: string[];
  activeColumns: string[];
  format: DataFormat;
}

export interface NumericColumnStats {
  column: string;
  count: number;
  sum: number;
  average: number;
  min: number;
  max: number;
}

export const SALES_CSV_SAMPLE = `Order ID,Date,Customer,Region,Product,Category,Units,Unit Price,Total
ORD-1001,2026-01-05,Amina Rahman,Dhaka,Wireless Mouse,Electronics,4,1250,5000
ORD-1002,2026-01-07,Tariq Hasan,Chattogram,Mechanical Keyboard,Electronics,2,4800,9600
ORD-1003,2026-01-09,Nadia Islam,Sylhet,Standing Desk Mat,Office,6,950,5700
ORD-1004,2026-01-11,Rafiq Ahmed,Rajshahi,USB-C Hub,Electronics,3,2200,6600
ORD-1005,2026-01-14,Sadia Karim,Dhaka,Ergonomic Chair,Furniture,1,18500,18500
ORD-1006,2026-01-16,Amina Rahman,Dhaka,Wireless Mouse,Electronics,4,1250,5000
ORD-1007,2026-01-18,Mehedi Chowdhury,Khulna,Monitor Stand,Office,5,1650,8250
ORD-1008,2026-01-21,Farhana Akter,Barishal,Noise Cancelling Headphones,Electronics,2,7400,14800`;

export const USERS_JSON_SAMPLE = JSON.stringify(
  [
    {
      id: 101,
      name: 'Arifuzzaman Biswas',
      role: 'Lead Engineer',
      department: 'Platform',
      contact: { email: 'arif@biswasbox.dev', city: 'Dhaka' },
      projects: ['Biswas Box', 'Data Engine'],
      score: 96,
      active: true,
    },
    {
      id: 102,
      name: 'Tasfia Hossain',
      role: 'Product Designer',
      department: 'Design',
      contact: { email: 'tasfia@biswasbox.dev', city: 'Chattogram' },
      projects: ['UI Kit', 'Mobile Shell'],
      score: 91,
      active: true,
    },
    {
      id: 103,
      name: 'Mahmudul Hasan',
      role: 'Data Analyst',
      department: 'Analytics',
      contact: { email: 'mahmud@biswasbox.dev', city: 'Sylhet' },
      projects: ['ETL Pipeline'],
      score: 88,
      active: false,
    },
    {
      id: 104,
      name: 'Nusrat Jahan',
      role: 'QA Specialist',
      department: 'Platform',
      contact: { email: 'nusrat@biswasbox.dev', city: 'Dhaka' },
      projects: ['E2E Suite', 'Perf Monitor'],
      score: 94,
      active: true,
    },
    {
      id: 105,
      name: 'Sajidul Islam',
      role: 'Frontend Engineer',
      department: 'Web',
      contact: { email: 'sajid@biswasbox.dev', city: 'Rajshahi' },
      projects: ['Dashboard', 'Accessibility'],
      score: 89,
      active: true,
    },
  ],
  null,
  2
);

/**
 * Flatten nested plain objects using dot notation (e.g. `contact.email`)
 * and stringify arrays so every JSON record renders cleanly as a flat table row.
 */
export function flattenRecord(
  obj: Record<string, unknown>,
  prefix = '',
  depth = 0
): DataRow {
  const result: DataRow = {};

  for (const [key, value] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;

    if (value === null || value === undefined) {
      result[nextKey] = '';
    } else if (Array.isArray(value)) {
      result[nextKey] = value
        .map((item) =>
          typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item)
        )
        .join(', ');
    } else if (typeof value === 'object' && !(value instanceof Date)) {
      if (depth >= 3) {
        result[nextKey] = JSON.stringify(value);
      } else {
        const nested = flattenRecord(value as Record<string, unknown>, nextKey, depth + 1);
        if (Object.keys(nested).length === 0) {
          result[nextKey] = '';
        } else {
          Object.assign(result, nested);
        }
      }
    } else if (value instanceof Date) {
      result[nextKey] = value.toISOString();
    } else {
      result[nextKey] = value;
    }
  }

  return result;
}

/**
 * Collect ordered unique column names across all rows.
 */
export function collectColumns(rows: DataRow[]): string[] {
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
      }
    }
  }
  return Array.from(seen);
}

/**
 * Normalize rows so every row has every column key defined.
 */
function normalizeRows(rows: DataRow[], columns: string[]): DataRow[] {
  return rows.map((row) => {
    const normalized: DataRow = {};
    for (const col of columns) {
      const val = row[col];
      normalized[col] = val === undefined || val === null ? '' : val;
    }
    return normalized;
  });
}

/**
 * Auto-detect format from file name or raw text content.
 */
export function detectDataFormat(content: string, fileName?: string): DataFormat {
  if (fileName) {
    const lower = fileName.toLowerCase();
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'excel';
    if (lower.endsWith('.json')) return 'json';
    if (lower.endsWith('.tsv') || lower.endsWith('.tab')) return 'tsv';
    if (lower.endsWith('.csv')) return 'csv';
  }

  const trimmed = content.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return 'json';
  }

  const firstLines = trimmed.split(/\r?\n/).slice(0, 5);
  const tabCount = firstLines.reduce(
    (acc, line) => acc + (line.match(/\t/g)?.length ?? 0),
    0
  );
  const commaCount = firstLines.reduce(
    (acc, line) => acc + (line.match(/,/g)?.length ?? 0),
    0
  );

  if (tabCount > 0 && tabCount >= commaCount) {
    return 'tsv';
  }

  return 'csv';
}

/**
 * Parse raw text content (JSON, TSV, or CSV) into the unified table structure.
 */
export function parseRawTextData(
  rawText: string,
  preferredFormat?: Exclude<DataFormat, 'excel'>,
  fileName?: string
): ParsedDataResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('The input is empty. Paste CSV, TSV, JSON data or upload a file.');
  }

  const format = preferredFormat ?? detectDataFormat(trimmed, fileName);

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
      throw new Error(`Malformed JSON: ${msg}`);
    }

    let records: unknown[] = [];
    if (Array.isArray(parsed)) {
      records = parsed;
    } else if (typeof parsed === 'object' && parsed !== null) {
      const obj = parsed as Record<string, unknown>;
      const arrayCandidate = Object.values(obj).find((v) => Array.isArray(v));
      if (Array.isArray(arrayCandidate) && Object.keys(obj).length <= 3) {
        records = arrayCandidate;
      } else {
        records = [obj];
      }
    } else {
      throw new Error('JSON must be an array of objects or a JSON object.');
    }

    if (records.length === 0) {
      throw new Error('The JSON array is empty (0 records found).');
    }

    const flatRows: DataRow[] = records.map((item) => {
      if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
        return flattenRecord(item as Record<string, unknown>);
      }
      return { value: item ?? '' };
    });

    const activeColumns = collectColumns(flatRows);
    const normalized = normalizeRows(flatRows, activeColumns);

    return {
      sheets: { Sheet1: normalized },
      sheetNames: ['Sheet1'],
      activeColumns,
      format: 'json',
    };
  }

  // CSV or TSV parsing via PapaParse
  const delimiter = format === 'tsv' ? '\t' : undefined;
  const result = Papa.parse<Record<string, unknown>>(trimmed, {
    header: true,
    skipEmptyLines: 'greedy',
    delimiter,
    dynamicTyping: false,
    transformHeader: (header) => header.trim(),
  });

  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`Failed to parse ${format.toUpperCase()}: ${result.errors[0].message}`);
  }

  if (!result.data || result.data.length === 0) {
    throw new Error(`No rows were found in the ${format.toUpperCase()} data.`);
  }

  const rawCols =
    result.meta.fields && result.meta.fields.length > 0
      ? result.meta.fields.filter((f) => f.length > 0)
      : collectColumns(result.data);

  const activeColumns = rawCols.length > 0 ? rawCols : collectColumns(result.data);
  if (activeColumns.length === 0) {
    throw new Error('Could not detect any column headers in the input.');
  }

  const normalized = normalizeRows(result.data, activeColumns);

  return {
    sheets: { Sheet1: normalized },
    sheetNames: ['Sheet1'],
    activeColumns,
    format,
  };
}

/**
 * Parse an uploaded File (`.xlsx`, `.xls`, `.csv`, `.tsv`, or `.json`) 100% locally in the browser.
 */
export async function parseDataFile(file: File): Promise<ParsedDataResult> {
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty (0 bytes).`);
  }

  const format = detectDataFormat('', file.name);

  if (format === 'excel') {
    const buffer = await file.arrayBuffer();
    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    } catch {
      throw new Error(`Unable to read "${file.name}" as an Excel workbook.`);
    }

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error(`"${file.name}" contains no worksheets.`);
    }

    const sheets: Record<string, DataRow[]> = {};
    const validSheetNames: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) continue;
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
        raw: false,
      });

      const flatRows = rawRows.map((r) => flattenRecord(r));
      const cols = collectColumns(flatRows);
      sheets[sheetName] = normalizeRows(flatRows, cols);
      validSheetNames.push(sheetName);
    }

    if (validSheetNames.length === 0) {
      throw new Error(`No readable sheets found in "${file.name}".`);
    }

    const firstSheetRows = sheets[validSheetNames[0]] ?? [];
    const activeColumns = collectColumns(firstSheetRows);

    return {
      sheets,
      sheetNames: validSheetNames,
      activeColumns,
      format: 'excel',
    };
  }

  const text = await file.text();
  return parseRawTextData(text, format, file.name);
}

/**
 * Count empty cells (`""`, `null`, `undefined`) across rows and columns.
 */
export function countEmptyCells(rows: DataRow[], columns: string[]): number {
  let empty = 0;
  for (const row of rows) {
    for (const col of columns) {
      const val = row[col];
      if (val === null || val === undefined || String(val).trim() === '') {
        empty += 1;
      }
    }
  }
  return empty;
}

/**
 * Compute numeric statistics (Sum, Average, Min, Max) for columns where >= 60% of non-empty values are numeric.
 */
export function computeNumericColumnStats(
  rows: DataRow[],
  columns: string[]
): NumericColumnStats[] {
  const stats: NumericColumnStats[] = [];

  for (const col of columns) {
    const numbers: number[] = [];
    let nonEmptyCount = 0;

    for (const row of rows) {
      const raw = row[col];
      if (raw === null || raw === undefined) continue;
      const str = String(raw).trim();
      if (!str) continue;

      nonEmptyCount += 1;
      const cleaned = str.replace(/,/g, '');
      const num = Number(cleaned);
      if (Number.isFinite(num)) {
        numbers.push(num);
      }
    }

    if (nonEmptyCount > 0 && numbers.length >= Math.max(1, Math.ceil(nonEmptyCount * 0.6))) {
      let sum = 0;
      let min = numbers[0];
      let max = numbers[0];
      for (const n of numbers) {
        sum += n;
        if (n < min) min = n;
        if (n > max) max = n;
      }
      stats.push({
        column: col,
        count: numbers.length,
        sum,
        average: sum / numbers.length,
        min,
        max,
      });
    }
  }

  return stats;
}

/**
 * Remove duplicate rows based on exact column values.
 */
export function deduplicateRows(
  rows: DataRow[],
  columns: string[]
): { rows: DataRow[]; removedCount: number } {
  const seen = new Set<string>();
  const unique: DataRow[] = [];

  for (const row of rows) {
    const signature = JSON.stringify(columns.map((col) => row[col] ?? ''));
    if (!seen.has(signature)) {
      seen.add(signature);
      unique.push(row);
    }
  }

  return {
    rows: unique,
    removedCount: rows.length - unique.length,
  };
}

/**
 * Trim leading/trailing whitespace across all stringable cells.
 */
export function trimRowsWhitespace(
  rows: DataRow[],
  columns: string[]
): { rows: DataRow[]; trimmedCount: number } {
  let trimmedCount = 0;
  const cleaned = rows.map((row) => {
    const next: DataRow = { ...row };
    for (const col of columns) {
      const val = next[col];
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed !== val) {
          trimmedCount += 1;
          next[col] = trimmed;
        }
      }
    }
    return next;
  });

  return { rows: cleaned, trimmedCount };
}

/**
 * Project rows to a specific list of columns in order.
 */
export function projectRows(rows: DataRow[], columns: string[]): DataRow[] {
  return rows.map((row) => {
    const out: DataRow = {};
    for (const col of columns) {
      out[col] = row[col] ?? '';
    }
    return out;
  });
}

/**
 * Trigger browser file download from a Blob or string.
 */
function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export rows as an `.xlsx` workbook.
 */
export function exportToXlsx(rows: DataRow[], columns: string[], sheetName = 'Data', filename = 'data-table.xlsx') {
  const projected = projectRows(rows, columns);
  const worksheet = XLSX.utils.json_to_sheet(projected, { header: columns });
  const workbook = XLSX.utils.book_new();
  const safeSheet = sheetName.slice(0, 31) || 'Sheet1';
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheet);
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, filename);
}

/**
 * Export rows as `.csv`.
 */
export function exportToCsv(rows: DataRow[], columns: string[], filename = 'data-table.csv') {
  const projected = projectRows(rows, columns);
  const csv = Papa.unparse(projected, { columns });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

/**
 * Export rows as pretty-printed `.json`.
 */
export function exportToJson(rows: DataRow[], columns: string[], filename = 'data-table.json') {
  const projected = projectRows(rows, columns);
  const json = JSON.stringify(projected, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  triggerDownload(blob, filename);
}

/**
 * Format rows as a GitHub-Flavored Markdown table.
 */
export function formatAsMarkdownTable(rows: DataRow[], columns: string[]): string {
  if (columns.length === 0) return '';
  const escapeCell = (val: unknown) =>
    String(val ?? '')
      .replace(/\|/g, '\\|')
      .replace(/\r?\n/g, ' ');

  const header = `| ${columns.map(escapeCell).join(' | ')} |`;
  const separator = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map(
    (row) => `| ${columns.map((col) => escapeCell(row[col])).join(' | ')} |`
  );

  return [header, separator, ...body].join('\n');
}

/**
 * Format rows as SQL `INSERT INTO` statements.
 */
export function formatAsSqlInserts(
  rows: DataRow[],
  columns: string[],
  tableName = 'my_table'
): string {
  if (columns.length === 0 || rows.length === 0) return '';

  const safeTable = tableName.trim().replace(/[^a-zA-Z0-9_]/g, '_') || 'my_table';
  const escapeIdent = (ident: string) => `"${ident.replace(/"/g, '""')}"`;

  const colsSql = columns.map(escapeIdent).join(', ');

  const formatValue = (val: unknown): string => {
    if (val === null || val === undefined || val === '') return 'NULL';
    if (typeof val === 'number' && Number.isFinite(val)) return String(val);
    if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
    const str = String(val).trim();
    if (/^-?\d+(\.\d+)?$/.test(str)) return str;
    return `'${String(val).replace(/'/g, "''")}'`;
  };

  return rows
    .map(
      (row) =>
        `INSERT INTO ${escapeIdent(safeTable)} (${colsSql}) VALUES (${columns
          .map((col) => formatValue(row[col]))
          .join(', ')});`
    )
    .join('\n');
}
