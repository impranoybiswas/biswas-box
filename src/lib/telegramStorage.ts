import https from 'node:https';
import type { IncomingMessage } from 'node:http';
import crypto from 'node:crypto';
import {
  appendSheetRow,
  deleteSheetRowsByIndices,
  getSheetRows,
  isGoogleSheetsConfigured,
  updateSheetRowByIndex,
  withTabLock,
} from '@/lib/googleSheets';
import type { PublicSharedFile, SharedFileRecord } from '@/types/telegramShare';

export const MAX_TELEGRAM_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB Bot API limit
const TELEGRAM_API_HOST = 'api.telegram.org';
const SHARE_ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;
const RETRYABLE_NET_CODES = new Set([
  'ECONNRESET',
  'ECONNABORTED',
  'ETIMEDOUT',
  'EPIPE',
  'EAI_AGAIN',
]);

interface GlobalShareFallbackStore {
  __biswasBoxTelegramShares?: Map<string, SharedFileRecord>;
}

function getMemoryFallbackMap(): Map<string, SharedFileRecord> {
  const g = globalThis as unknown as GlobalShareFallbackStore;
  if (!g.__biswasBoxTelegramShares) {
    g.__biswasBoxTelegramShares = new Map<string, SharedFileRecord>();
  }
  return g.__biswasBoxTelegramShares;
}

export function isValidShareId(shareId: string): boolean {
  return SHARE_ID_PATTERN.test(shareId);
}

function normalizeToken(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function normalizeChatId(raw: string | undefined): string {
  let cleaned = (raw ?? '').trim();
  if (!cleaned) return '';

  // Handle common .env typos like -"-1001234567890" or "-1001234567890"
  cleaned = cleaned.replace(/^['"]+|['"]+$/g, '');
  if (/^-[-"']+/.test(cleaned)) {
    const digitsOnly = cleaned.replace(/[^0-9]/g, '');
    if (digitsOnly) return `-${digitsOnly}`;
  }
  if (/^--+\d+$/.test(cleaned)) {
    return `-${cleaned.replace(/[^0-9]/g, '')}`;
  }
  cleaned = cleaned.replace(/['"]/g, '').trim();
  return cleaned;
}

export function isTelegramStorageConfigured(): boolean {
  return Boolean(
    normalizeToken(process.env.TELEGRAM_BOT_TOKEN) &&
      normalizeChatId(process.env.TELEGRAM_STORAGE_CHAT_ID)
  );
}

function getTelegramCredentials(): { token: string; chatId: string } {
  const token = normalizeToken(process.env.TELEGRAM_BOT_TOKEN);
  const chatId = normalizeChatId(process.env.TELEGRAM_STORAGE_CHAT_ID);
  if (!token || !chatId) {
    throw new Error(
      'Telegram Cloud Storage is not configured. Please set TELEGRAM_BOT_TOKEN and TELEGRAM_STORAGE_CHAT_ID in .env.local.'
    );
  }
  return { token, chatId };
}

export function toPublicSharedFile(record: SharedFileRecord): PublicSharedFile {
  return {
    shareId: record.shareId,
    uploaderName: record.uploaderName || 'Guest',
    fileName: record.fileName,
    mimeType: record.mimeType || 'application/octet-stream',
    fileSize: Number(record.fileSize) || 0,
    downloadCount: Number(record.downloadCount) || 0,
    createdAt: record.createdAt,
  };
}

function isRetryableNetworkError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  const code =
    typeof record.code === 'string'
      ? record.code
      : typeof record.cause?.code === 'string'
        ? record.cause.code
        : '';
  return RETRYABLE_NET_CODES.has(code);
}

interface HttpsResponseBuffer {
  status: number;
  body: string;
}

/**
 * Direct IPv4 node:https request (Connection: close) avoiding Undici keep-alive ECONNRESET
 * and chunked FormData streaming issues against api.telegram.org on Windows.
 */
function httpsRequestBuffer(options: {
  path: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string | number>;
  body?: Buffer;
  timeoutMs?: number;
}): Promise<HttpsResponseBuffer> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: TELEGRAM_API_HOST,
        port: 443,
        path: options.path,
        method: options.method,
        family: 4,
        agent: false,
        headers: {
          Connection: 'close',
          ...(options.headers ?? {}),
        },
        timeout: options.timeoutMs ?? 30_000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 500,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
        res.on('error', reject);
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      const err = new Error('Telegram API request timed out.') as Error & {
        code?: string;
      };
      err.code = 'ETIMEDOUT';
      req.destroy(err);
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

async function httpsRequestWithRetry(
  options: Parameters<typeof httpsRequestBuffer>[0],
  attempts = 3
): Promise<HttpsResponseBuffer> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await httpsRequestBuffer(options);
    } catch (err) {
      lastErr = err;
      if (!isRetryableNetworkError(err) || i === attempts - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 350 * (i + 1)));
    }
  }
  throw lastErr;
}

function buildMultipartBody(
  fields: Array<{ name: string; value: string }>,
  fileField: {
    name: string;
    fileName: string;
    contentType: string;
    data: Buffer;
  }
): { boundary: string; body: Buffer } {
  const boundary = `----BiswasBoxTg${crypto.randomBytes(12).toString('hex')}`;
  const chunks: Buffer[] = [];

  for (const field of fields) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"\r\n\r\n${field.value}\r\n`,
        'utf8'
      )
    );
  }

  const safeFileName = fileField.fileName.replace(/[\r\n"]/g, '_');
  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fileField.name}"; filename="${safeFileName}"\r\nContent-Type: ${fileField.contentType}\r\n\r\n`,
      'utf8'
    )
  );
  chunks.push(fileField.data);
  chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));

  return { boundary, body: Buffer.concat(chunks) };
}

interface TelegramMediaPayload {
  file_id?: string;
  file_unique_id?: string;
  mime_type?: string;
  file_size?: number;
}

interface TelegramSendDocumentResponse {
  ok: boolean;
  description?: string;
  result?: {
    message_id?: number;
    document?: TelegramMediaPayload;
    video?: TelegramMediaPayload;
    audio?: TelegramMediaPayload;
    animation?: TelegramMediaPayload;
    voice?: TelegramMediaPayload;
    photo?: TelegramMediaPayload[];
  };
}

export interface TelegramUploadResult {
  telegramFileId: string;
  telegramFileUniqueId: string;
  telegramMessageId: string;
  mimeType: string;
  fileSize: number;
}

export async function uploadFileToTelegram(
  file: File,
  meta: { shareId: string; fileName: string; uploaderName: string }
): Promise<TelegramUploadResult> {
  const { token, chatId } = getTelegramCredentials();

  const captionLines = [
    `Biswas Box Share · ${meta.shareId}`,
    `File: ${meta.fileName}`,
    `Uploader: ${meta.uploaderName}`,
  ]
    .join('\n')
    .slice(0, 1000);

  const fileBuffer = Buffer.from(await file.arrayBuffer());
  const { boundary, body } = buildMultipartBody(
    [
      { name: 'chat_id', value: chatId },
      { name: 'disable_content_type_detection', value: 'true' },
      { name: 'caption', value: captionLines },
    ],
    {
      name: 'document',
      fileName: meta.fileName,
      contentType: file.type || 'application/octet-stream',
      data: fileBuffer,
    }
  );

  const res = await httpsRequestWithRetry({
    path: `/bot${token}/sendDocument`,
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': body.length,
    },
    body,
    timeoutMs: 300_000,
  });

  let json: TelegramSendDocumentResponse;
  try {
    json = JSON.parse(res.body) as TelegramSendDocumentResponse;
  } catch {
    throw new Error(`Telegram upload returned invalid JSON (HTTP ${res.status}).`);
  }

  if (res.status < 200 || res.status >= 300 || !json.ok || !json.result) {
    throw new Error(
      json.description || `Telegram upload failed with HTTP ${res.status}.`
    );
  }

  const msg = json.result;
  const media =
    msg.document ??
    msg.video ??
    msg.audio ??
    msg.animation ??
    msg.voice ??
    (Array.isArray(msg.photo) && msg.photo.length > 0
      ? msg.photo[msg.photo.length - 1]
      : undefined);

  if (!media?.file_id) {
    throw new Error('Telegram response did not include a file_id.');
  }

  return {
    telegramFileId: media.file_id,
    telegramFileUniqueId: media.file_unique_id ?? '',
    telegramMessageId: String(msg.message_id ?? ''),
    mimeType: media.mime_type || file.type || 'application/octet-stream',
    fileSize:
      typeof media.file_size === 'number' && media.file_size > 0
        ? media.file_size
        : file.size,
  };
}

interface TelegramGetFileResponse {
  ok: boolean;
  description?: string;
  result?: {
    file_id?: string;
    file_unique_id?: string;
    file_size?: number;
    file_path?: string;
  };
}

export async function resolveTelegramDownloadPath(
  telegramFileId: string
): Promise<string> {
  const { token } = getTelegramCredentials();

  const res = await httpsRequestWithRetry({
    path: `/bot${token}/getFile?file_id=${encodeURIComponent(telegramFileId)}`,
    method: 'GET',
    timeoutMs: 20_000,
  });

  let json: TelegramGetFileResponse;
  try {
    json = JSON.parse(res.body) as TelegramGetFileResponse;
  } catch {
    throw new Error(`Telegram getFile returned invalid JSON (HTTP ${res.status}).`);
  }

  if (res.status < 200 || res.status >= 300 || !json.ok || !json.result?.file_path) {
    throw new Error(
      json.description ||
        `Failed to resolve file path from Telegram (HTTP ${res.status}).`
    );
  }

  return `/file/bot${token}/${json.result.file_path}`;
}

export function openTelegramFileStream(
  telegramFilePath: string,
  rangeHeader?: string | null
): Promise<IncomingMessage> {
  const attemptOpen = () =>
    new Promise<IncomingMessage>((resolve, reject) => {
      const headers: Record<string, string> = {
        Connection: 'close',
      };
      if (rangeHeader) {
        headers.Range = rangeHeader;
      }

      const req = https.get(
        {
          hostname: TELEGRAM_API_HOST,
          port: 443,
          path: telegramFilePath,
          family: 4,
          agent: false,
          headers,
          timeout: 120_000,
        },
        (res) => resolve(res)
      );

      req.on('error', reject);
      req.on('timeout', () => {
        const err = new Error('Telegram file stream timed out.') as Error & {
          code?: string;
        };
        err.code = 'ETIMEDOUT';
        req.destroy(err);
      });
    });

  return attemptOpen().catch(async (err) => {
    if (!isRetryableNetworkError(err)) throw err;
    await new Promise((r) => setTimeout(r, 300));
    return attemptOpen();
  });
}

export async function deleteTelegramStorageMessage(
  telegramMessageId: string
): Promise<void> {
  if (!telegramMessageId || !isTelegramStorageConfigured()) return;
  try {
    const { token, chatId } = getTelegramCredentials();
    const numericMsgId = Number(telegramMessageId);
    if (!Number.isFinite(numericMsgId) || numericMsgId <= 0) return;

    const body = Buffer.from(
      JSON.stringify({
        chat_id: chatId,
        message_id: numericMsgId,
      }),
      'utf8'
    );

    await httpsRequestWithRetry(
      {
        path: `/bot${token}/deleteMessage`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': body.length,
        },
        body,
        timeoutMs: 10_000,
      },
      2
    );
  } catch {
    // Best-effort cleanup in Telegram storage channel
  }
}

function normalizeSheetRecord(raw: Record<string, unknown>): SharedFileRecord {
  return {
    shareId: String(raw.shareId ?? ''),
    userId: String(raw.userId ?? 'guest') || 'guest',
    uploaderName: String(raw.uploaderName ?? 'Guest') || 'Guest',
    fileName: String(raw.fileName ?? 'file'),
    mimeType: String(raw.mimeType ?? 'application/octet-stream'),
    fileSize: Number(raw.fileSize ?? 0) || 0,
    telegramFileId: String(raw.telegramFileId ?? ''),
    telegramMessageId: String(raw.telegramMessageId ?? ''),
    downloadCount: Number(raw.downloadCount ?? 0) || 0,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

export async function saveSharedFileRecord(
  record: SharedFileRecord
): Promise<void> {
  getMemoryFallbackMap().set(record.shareId, record);

  if (isGoogleSheetsConfigured()) {
    await appendSheetRow(
      'shared_files',
      record as unknown as Record<string, unknown>
    );
  }
}

export async function getSharedFileRecord(
  shareId: string
): Promise<SharedFileRecord | null> {
  if (!isValidShareId(shareId)) return null;

  if (isGoogleSheetsConfigured()) {
    const { rows } = await getSheetRows<Record<string, unknown>>('shared_files');
    const match = rows.find((r) => String(r.data.shareId ?? '') === shareId);
    if (match) {
      const normalized = normalizeSheetRecord(match.data);
      getMemoryFallbackMap().set(shareId, normalized);
      return normalized;
    }
    return null;
  }

  return getMemoryFallbackMap().get(shareId) ?? null;
}

export async function listUserSharedFiles(
  userId: string
): Promise<PublicSharedFile[]> {
  if (!userId) return [];

  if (isGoogleSheetsConfigured()) {
    const { rows } = await getSheetRows<Record<string, unknown>>('shared_files');
    return rows
      .map((r) => normalizeSheetRecord(r.data))
      .filter((item) => item.userId === userId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .map(toPublicSharedFile);
  }

  return Array.from(getMemoryFallbackMap().values())
    .filter((item) => item.userId === userId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .map(toPublicSharedFile);
}

export async function incrementSharedFileDownloadCount(
  shareId: string
): Promise<void> {
  const mem = getMemoryFallbackMap().get(shareId);
  if (mem) {
    mem.downloadCount = (Number(mem.downloadCount) || 0) + 1;
  }

  if (!isGoogleSheetsConfigured()) return;

  await withTabLock('shared_files', async () => {
    const { headers, rows } =
      await getSheetRows<Record<string, unknown>>('shared_files');
    const match = rows.find((r) => String(r.data.shareId ?? '') === shareId);
    if (!match) return;

    const current = normalizeSheetRecord(match.data);
    const updated: SharedFileRecord = {
      ...current,
      downloadCount: (Number(current.downloadCount) || 0) + 1,
    };

    getMemoryFallbackMap().set(shareId, updated);
    await updateSheetRowByIndex(
      'shared_files',
      match.rowIndex,
      updated as unknown as Record<string, unknown>,
      headers
    );
  });
}

export async function deleteSharedFileRecord(
  shareId: string,
  ownerUserId: string
): Promise<{ deleted: boolean; status: 200 | 403 | 404 }> {
  if (!isValidShareId(shareId)) {
    return { deleted: false, status: 404 };
  }

  if (!isGoogleSheetsConfigured()) {
    const mem = getMemoryFallbackMap().get(shareId);
    if (!mem) return { deleted: false, status: 404 };
    if (mem.userId !== ownerUserId) return { deleted: false, status: 403 };
    getMemoryFallbackMap().delete(shareId);
    void deleteTelegramStorageMessage(mem.telegramMessageId);
    return { deleted: true, status: 200 };
  }

  return withTabLock('shared_files', async () => {
    const { rows } = await getSheetRows<Record<string, unknown>>('shared_files');
    const match = rows.find((r) => String(r.data.shareId ?? '') === shareId);
    if (!match) return { deleted: false, status: 404 as const };

    const record = normalizeSheetRecord(match.data);
    if (record.userId !== ownerUserId) {
      return { deleted: false, status: 403 as const };
    }

    await deleteSheetRowsByIndices('shared_files', [match.rowIndex]);
    getMemoryFallbackMap().delete(shareId);
    void deleteTelegramStorageMessage(record.telegramMessageId);
    return { deleted: true, status: 200 as const };
  });
}
