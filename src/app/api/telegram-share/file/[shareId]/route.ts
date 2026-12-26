import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';
import {
  getSharedFileRecord,
  incrementSharedFileDownloadCount,
  isTelegramStorageConfigured,
  openTelegramFileStream,
  resolveTelegramDownloadPath,
} from '@/lib/telegramStorage';

const INLINE_PREVIEW_ALLOWLIST = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'audio/aac',
  'application/pdf',
  'text/plain',
]);

export function normalizeMimeType(mimeType: string | null | undefined): string {
  return (mimeType || 'application/octet-stream')
    .split(';')[0]
    .trim()
    .toLowerCase();
}

export function isInlinePreviewAllowed(mimeType: string | null | undefined): boolean {
  return INLINE_PREVIEW_ALLOWLIST.has(normalizeMimeType(mimeType));
}

export function buildContentDisposition(
  dispositionType: 'inline' | 'attachment',
  fileName: string
): string {
  const asciiFallback =
    fileName
      .replace(/[\r\n"\\]/g, '_')
      .replace(/[^\x20-\x7E]/g, '_')
      .trim() || 'file';
  const encodedUtf8 = encodeURIComponent(fileName).replace(
    /['()*!]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`;
}

export function resolveTelegramFileResponsePolicy(
  mimeType: string | null | undefined,
  requestedMode: 'preview' | 'download',
  fileName: string
): {
  contentType: string;
  contentDisposition: string;
  csp: string;
  isInline: boolean;
} {
  const baseMime = normalizeMimeType(mimeType);
  const canInline = requestedMode === 'preview' && isInlinePreviewAllowed(baseMime);
  const dispositionType = canInline ? 'inline' : 'attachment';

  const contentType =
    baseMime === 'text/plain' ? 'text/plain; charset=utf-8' : baseMime;

  const csp = canInline
    ? "default-src 'none'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'self'; style-src 'unsafe-inline'; script-src 'none'; frame-ancestors 'self'"
    : "sandbox; default-src 'none'";

  return {
    contentType,
    contentDisposition: buildContentDisposition(dispositionType, fileName),
    csp,
    isInline: canInline,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shareId: string }> }
) {
  if (!isTelegramStorageConfigured()) {
    return NextResponse.json(
      { error: 'Telegram Cloud Storage is not configured.' },
      { status: 503 }
    );
  }

  try {
    const { shareId } = await params;
    const modeParam = request.nextUrl.searchParams.get('mode');
    const mode: 'preview' | 'download' =
      modeParam === 'download' ? 'download' : 'preview';

    const record = await getSharedFileRecord(shareId);
    if (!record || !record.telegramFileId) {
      return NextResponse.json(
        { error: 'Shared file not found or link has been removed.' },
        { status: 404 }
      );
    }

    const telegramFilePath = await resolveTelegramDownloadPath(
      record.telegramFileId
    );
    const rangeHeader = request.headers.get('range');
    const upstreamRes = await openTelegramFileStream(telegramFilePath, rangeHeader);
    const statusCode = upstreamRes.statusCode ?? 500;

    if (statusCode !== 200 && statusCode !== 206) {
      upstreamRes.resume();
      return NextResponse.json(
        {
          error: `Failed to stream file from Telegram (HTTP ${statusCode}).`,
        },
        { status: 502 }
      );
    }

    if (
      mode === 'download' &&
      (!rangeHeader || rangeHeader.startsWith('bytes=0-'))
    ) {
      void incrementSharedFileDownloadCount(shareId).catch(() => {});
    }

    const policy = resolveTelegramFileResponsePolicy(
      record.mimeType,
      mode,
      record.fileName
    );

    const responseHeaders = new Headers();
    responseHeaders.set('Content-Type', policy.contentType);
    responseHeaders.set('Content-Disposition', policy.contentDisposition);
    responseHeaders.set('Content-Security-Policy', policy.csp);
    responseHeaders.set('X-Content-Type-Options', 'nosniff');
    responseHeaders.set(
      'Cache-Control',
      policy.isInline ? 'private, max-age=120' : 'no-store'
    );

    const contentLength = upstreamRes.headers['content-length'];
    if (typeof contentLength === 'string' && contentLength) {
      responseHeaders.set('Content-Length', contentLength);
    } else if (record.fileSize > 0 && statusCode === 200) {
      responseHeaders.set('Content-Length', String(record.fileSize));
    }

    const contentRange = upstreamRes.headers['content-range'];
    if (typeof contentRange === 'string' && contentRange) {
      responseHeaders.set('Content-Range', contentRange);
    }

    const acceptRanges = upstreamRes.headers['accept-ranges'];
    responseHeaders.set(
      'Accept-Ranges',
      typeof acceptRanges === 'string' && acceptRanges ? acceptRanges : 'bytes'
    );

    const webStream = Readable.toWeb(upstreamRes) as ReadableStream<Uint8Array>;

    return new NextResponse(webStream, {
      status: statusCode === 206 ? 206 : 200,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error('[GET /api/telegram-share/file/[shareId]]', err);
    const message =
      err instanceof Error ? err.message : 'Failed to retrieve file.';
    const lower = message.toLowerCase();
    const status = lower.includes('file is too big') ? 413 : 500;
    return NextResponse.json(
      {
        error:
          status === 413
            ? 'This file exceeds Telegram Bot API’s 20 MB download limit for hosted bots.'
            : 'Failed to retrieve file.',
      },
      { status }
    );
  }
}
