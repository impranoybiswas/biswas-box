import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';
import {
  getSharedFileRecord,
  incrementSharedFileDownloadCount,
  isTelegramStorageConfigured,
  openTelegramFileStream,
  resolveTelegramDownloadPath,
} from '@/lib/telegramStorage';

function buildContentDisposition(
  mode: 'preview' | 'download',
  fileName: string
): string {
  const dispositionType = mode === 'download' ? 'attachment' : 'inline';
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

function getSafeResponseContentType(
  mimeType: string,
  mode: 'preview' | 'download'
): string {
  const normalized = (mimeType || 'application/octet-stream').toLowerCase();
  // Prevent same-origin inline execution of active HTML/SVG payloads
  if (
    mode === 'preview' &&
    (normalized.includes('text/html') ||
      normalized.includes('application/xhtml+xml') ||
      normalized.includes('image/svg+xml'))
  ) {
    return 'text/plain; charset=utf-8';
  }
  return mimeType || 'application/octet-stream';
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

    const responseHeaders = new Headers();
    responseHeaders.set(
      'Content-Type',
      getSafeResponseContentType(record.mimeType, mode)
    );
    responseHeaders.set(
      'Content-Disposition',
      buildContentDisposition(mode, record.fileName)
    );
    responseHeaders.set('X-Content-Type-Options', 'nosniff');
    responseHeaders.set(
      'Cache-Control',
      mode === 'preview' ? 'private, max-age=120' : 'no-store'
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
            : message,
      },
      { status }
    );
  }
}
