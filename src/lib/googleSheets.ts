import { google, type sheets_v4 } from 'googleapis';

export type SheetTabName =
  | 'users'
  | 'sessions'
  | 'accounts'
  | 'verifications'
  | 'speed_dials'
  | 'scratchpads'
  | 'user_preferences'
  | 'bdt_history'
  | 'shared_files'
  | 'notepad_files';

export const SHEET_SCHEMAS: Record<SheetTabName, string[]> = {
  users: ['id', 'name', 'email', 'image', 'emailVerified', 'createdAt', 'updatedAt'],
  sessions: [
    'id',
    'userId',
    'token',
    'expiresAt',
    'ipAddress',
    'userAgent',
    'createdAt',
    'updatedAt',
  ],
  accounts: [
    'id',
    'userId',
    'accountId',
    'providerId',
    'accessToken',
    'refreshToken',
    'expiresAt',
    'createdAt',
    'updatedAt',
    'accessTokenExpiresAt',
    'refreshTokenExpiresAt',
    'idToken',
    'scope',
    'password',
  ],
  verifications: ['id', 'identifier', 'value', 'expiresAt', 'createdAt', 'updatedAt'],
  speed_dials: ['id', 'userId', 'title', 'url', 'icon', 'order', 'createdAt'],
  scratchpads: ['userId', 'content', 'updatedAt'],
  user_preferences: ['userId', 'defaultSearchEngine', 'pinnedTools', 'updatedAt'],
  bdt_history: [
    'id',
    'userId',
    'amount',
    'formattedNumber',
    'englishWords',
    'banglaWords',
    'createdAt',
  ],
  shared_files: [
    'shareId',
    'userId',
    'uploaderName',
    'fileName',
    'mimeType',
    'fileSize',
    'telegramFileId',
    'telegramMessageId',
    'downloadCount',
    'createdAt',
  ],
  notepad_files: [
    'fileId',
    'userId',
    'fileName',
    'language',
    'content',
    'updatedAt',
    'createdAt',
  ],
};

export interface SheetRowEntry<T = Record<string, unknown>> {
  rowIndex: number; // 1-based row number in Google Sheet (data starts at row 2)
  data: T;
}

export function isGoogleSheetsConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() &&
      process.env.GOOGLE_PRIVATE_KEY?.trim() &&
      process.env.GOOGLE_SHEET_ID?.trim()
  );
}

function getSpreadsheetId(): string {
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim();
  if (!sheetId) {
    throw new Error('GOOGLE_SHEET_ID environment variable is not configured.');
  }
  return sheetId;
}

let cachedSheetsClient: sheets_v4.Sheets | null = null;
let cachedAuthKey = '';

function getSheetsClient(): sheets_v4.Sheets {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_PRIVATE_KEY?.trim();

  if (!email || !rawKey) {
    throw new Error(
      'GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY must be configured.'
    );
  }

  const privateKey = rawKey.replace(/\\n/g, '\n');
  const keyFingerprint = `${email}:${privateKey.length}`;

  if (cachedSheetsClient && cachedAuthKey === keyFingerprint) {
    return cachedSheetsClient;
  }

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  cachedSheetsClient = google.sheets({ version: 'v4', auth });
  cachedAuthKey = keyFingerprint;
  return cachedSheetsClient;
}

const sheetIdsByTitle = new Map<string, number>();
let schemaVerificationPromise: Promise<void> | null = null;
let verifiedSpreadsheetId = '';

// Serialize write operations per tab to avoid Google Sheets row-index race conditions
const tabWriteQueues = new Map<string, Promise<unknown>>();

export async function withTabLock<T>(
  tabName: string,
  operation: () => Promise<T>
): Promise<T> {
  const previous = tabWriteQueues.get(tabName) ?? Promise.resolve();
  const next = previous.then(operation, operation);
  const tail = next.then(
    () => undefined,
    () => undefined
  );
  tabWriteQueues.set(tabName, tail);
  return next;
}

function columnNumberToLetter(colIndex1Based: number): string {
  let n = colIndex1Based;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters || 'A';
}

/**
 * Ensures all required worksheet tabs and row-1 headers exist in GOOGLE_SHEET_ID.
 */
export async function ensureSheetSchema(): Promise<void> {
  const spreadsheetId = getSpreadsheetId();
  if (schemaVerificationPromise && verifiedSpreadsheetId === spreadsheetId) {
    return schemaVerificationPromise;
  }

  verifiedSpreadsheetId = spreadsheetId;
  schemaVerificationPromise = (async () => {
    try {
      const sheets = getSheetsClient();
      const meta = await sheets.spreadsheets.get({
        spreadsheetId,
        fields: 'sheets.properties(sheetId,title)',
      });

      const existingSheets = meta.data.sheets ?? [];
      sheetIdsByTitle.clear();
      for (const s of existingSheets) {
        const title = s.properties?.title;
        const sheetId = s.properties?.sheetId;
        if (title && typeof sheetId === 'number') {
          sheetIdsByTitle.set(title, sheetId);
        }
      }

      const requiredTabs = Object.keys(SHEET_SCHEMAS) as SheetTabName[];
      const missingTabs = requiredTabs.filter((tab) => !sheetIdsByTitle.has(tab));

      if (missingTabs.length > 0) {
        const batchRes = await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: missingTabs.map((title) => ({
              addSheet: { properties: { title } },
            })),
          },
        });

        for (const reply of batchRes.data.replies ?? []) {
          const props = reply.addSheet?.properties;
          if (props?.title && typeof props.sheetId === 'number') {
            sheetIdsByTitle.set(props.title, props.sheetId);
          }
        }
      }

      // Verify row-1 headers for every required tab
      const headerRanges = requiredTabs.map((tab) => `'${tab}'!1:1`);
      const headersRes = await sheets.spreadsheets.values.batchGet({
        spreadsheetId,
        ranges: headerRanges,
      });

      const valueRanges = headersRes.data.valueRanges ?? [];
      const headerUpdates: sheets_v4.Schema$ValueRange[] = [];

      requiredTabs.forEach((tab, idx) => {
        const currentRow = valueRanges[idx]?.values?.[0] ?? [];
        if (currentRow.length === 0) {
          headerUpdates.push({
            range: `'${tab}'!A1`,
            values: [SHEET_SCHEMAS[tab]],
          });
        } else {
          // Append any missing schema columns if tab already existed with fewer columns
          const missingCols = SHEET_SCHEMAS[tab].filter(
            (col) => !currentRow.includes(col)
          );
          if (missingCols.length > 0) {
            const nextHeaders = [...currentRow, ...missingCols];
            headerUpdates.push({
              range: `'${tab}'!A1`,
              values: [nextHeaders],
            });
          }
        }
      });

      if (headerUpdates.length > 0) {
        await sheets.spreadsheets.values.batchUpdate({
          spreadsheetId,
          requestBody: {
            valueInputOption: 'RAW',
            data: headerUpdates,
          },
        });
      }
    } catch (err) {
      schemaVerificationPromise = null;
      throw err;
    }
  })();

  return schemaVerificationPromise;
}

export function serializeCellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const BOOLEAN_FIELDS = new Set(['emailVerified']);
const NUMERIC_FIELDS = new Set(['order', 'fileSize', 'downloadCount']);

export function deserializeCellValue(field: string, raw: unknown): unknown {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  const str = String(raw);
  if (BOOLEAN_FIELDS.has(field)) {
    return str === 'true' || str === '1';
  }
  if (NUMERIC_FIELDS.has(field)) {
    const num = Number(str);
    return Number.isFinite(num) ? num : 0;
  }
  return str;
}

async function getSheetIdForTab(tabName: string): Promise<number> {
  await ensureSheetSchema();
  const id = sheetIdsByTitle.get(tabName);
  if (typeof id === 'number') return id;

  // Refresh metadata once if missing
  schemaVerificationPromise = null;
  await ensureSheetSchema();
  const refreshed = sheetIdsByTitle.get(tabName);
  if (typeof refreshed !== 'number') {
    throw new Error(`Worksheet tab "${tabName}" could not be resolved.`);
  }
  return refreshed;
}

export async function getSheetRows<T = Record<string, unknown>>(
  tabName: string
): Promise<{ headers: string[]; rows: SheetRowEntry<T>[] }> {
  await ensureSheetSchema();
  const spreadsheetId = getSpreadsheetId();
  const sheets = getSheetsClient();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${tabName}'!A:Z`,
  });

  const values = res.data.values ?? [];
  if (values.length === 0) {
    const fallbackHeaders =
      (SHEET_SCHEMAS as Record<string, string[]>)[tabName] ?? ['id'];
    return { headers: fallbackHeaders, rows: [] };
  }

  const headers = values[0].map((h) => String(h).trim());
  const rows: SheetRowEntry<T>[] = [];

  for (let i = 1; i < values.length; i++) {
    const rawRow = values[i] ?? [];
    // Skip completely blank rows
    const hasAnyValue = rawRow.some(
      (cell) => cell !== undefined && cell !== null && String(cell) !== ''
    );
    if (!hasAnyValue) continue;

    const record: Record<string, unknown> = {};
    for (let colIdx = 0; colIdx < headers.length; colIdx++) {
      const header = headers[colIdx];
      record[header] = deserializeCellValue(header, rawRow[colIdx]);
    }

    rows.push({
      rowIndex: i + 1, // 1-based Google Sheets row index
      data: record as T,
    });
  }

  return { headers, rows };
}

async function ensureHeadersIncludeRecordKeys(
  tabName: string,
  currentHeaders: string[],
  record: Record<string, unknown>
): Promise<string[]> {
  const extraKeys = Object.keys(record).filter((k) => !currentHeaders.includes(k));
  if (extraKeys.length === 0) return currentHeaders;

  const updatedHeaders = [...currentHeaders, ...extraKeys];
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSpreadsheetId(),
    range: `'${tabName}'!A1`,
    valueInputOption: 'RAW',
    requestBody: {
      values: [updatedHeaders],
    },
  });
  return updatedHeaders;
}

export async function appendSheetRow(
  tabName: string,
  record: Record<string, unknown>
): Promise<void> {
  await withTabLock(tabName, async () => {
    const { headers } = await getSheetRows(tabName);
    const activeHeaders = await ensureHeadersIncludeRecordKeys(tabName, headers, record);
    const rowValues = activeHeaders.map((col) => serializeCellValue(record[col]));

    const sheets = getSheetsClient();
    await sheets.spreadsheets.values.append({
      spreadsheetId: getSpreadsheetId(),
      range: `'${tabName}'!A1`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [rowValues],
      },
    });
  });
}

export async function updateSheetRowByIndex(
  tabName: string,
  rowIndex: number,
  record: Record<string, unknown>,
  headersHint?: string[]
): Promise<void> {
  const baseHeaders = headersHint ?? (await getSheetRows(tabName)).headers;
  const activeHeaders = await ensureHeadersIncludeRecordKeys(tabName, baseHeaders, record);
  const rowValues = activeHeaders.map((col) => serializeCellValue(record[col]));
  const endCol = columnNumberToLetter(activeHeaders.length);

  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSpreadsheetId(),
    range: `'${tabName}'!A${rowIndex}:${endCol}${rowIndex}`,
    valueInputOption: 'RAW',
    requestBody: {
      values: [rowValues],
    },
  });
}

export async function upsertSheetRowByKey(
  tabName: string,
  keyField: string,
  keyValue: string,
  record: Record<string, unknown>
): Promise<void> {
  await withTabLock(tabName, async () => {
    const { headers, rows } = await getSheetRows<Record<string, unknown>>(tabName);
    const existing = rows.find((r) => String(r.data[keyField] ?? '') === keyValue);

    if (existing) {
      const merged = { ...existing.data, ...record, [keyField]: keyValue };
      await updateSheetRowByIndex(tabName, existing.rowIndex, merged, headers);
      return;
    }

    const activeHeaders = await ensureHeadersIncludeRecordKeys(tabName, headers, record);
    const fullRecord = { ...record, [keyField]: keyValue };
    const rowValues = activeHeaders.map((col) => serializeCellValue(fullRecord[col]));
    const sheets = getSheetsClient();
    await sheets.spreadsheets.values.append({
      spreadsheetId: getSpreadsheetId(),
      range: `'${tabName}'!A1`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [rowValues],
      },
    });
  });
}

export async function deleteSheetRowsByIndices(
  tabName: string,
  rowIndices: number[]
): Promise<void> {
  if (rowIndices.length === 0) return;

  const sheetId = await getSheetIdForTab(tabName);
  const sortedDesc = [...new Set(rowIndices)].sort((a, b) => b - a);
  const sheets = getSheetsClient();

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: getSpreadsheetId(),
    requestBody: {
      requests: sortedDesc.map((rowIndex1Based) => ({
        deleteDimension: {
          range: {
            sheetId,
            dimension: 'ROWS',
            startIndex: rowIndex1Based - 1,
            endIndex: rowIndex1Based,
          },
        },
      })),
    },
  });
}
