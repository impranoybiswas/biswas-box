import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'node:child_process';
import { getServerSession } from '@/lib/auth';
import { validatePublicUrl } from '@/lib/publicUrl';
import { checkRateLimit } from '@/lib/rateLimit';

type QualityPreset = 'best' | '1080p' | '720p' | '480p' | '360p' | 'audio';

const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_YTDLP_DURATION_MS = 120_000; // 2 minutes
const MAX_YTDLP_OUTPUT_BYTES = 250 * 1024 * 1024; // 250 MB

function getFormatSelector(quality: QualityPreset): {
  formatArg: string;
  ext: string;
  contentType: string;
} {
  switch (quality) {
    case '1080p':
      return {
        formatArg: 'best[height<=1080][ext=mp4]/best[height<=1080]/best',
        ext: 'mp4',
        contentType: 'video/mp4',
      };
    case '720p':
      return {
        formatArg: 'best[height<=720][ext=mp4]/best[height<=720]/best',
        ext: 'mp4',
        contentType: 'video/mp4',
      };
    case '480p':
      return {
        formatArg: 'best[height<=480][ext=mp4]/best[height<=480]/best',
        ext: 'mp4',
        contentType: 'video/mp4',
      };
    case '360p':
      return {
        formatArg: 'best[height<=360][ext=mp4]/best[height<=360]/best',
        ext: 'mp4',
        contentType: 'video/mp4',
      };
    case 'audio':
      return {
        formatArg: 'bestaudio[ext=m4a]/bestaudio/best',
        ext: 'm4a',
        contentType: 'audio/mp4',
      };
    case 'best':
    default:
      return {
        formatArg: 'best[ext=mp4]/best',
        ext: 'mp4',
        contentType: 'video/mp4',
      };
  }
}

function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/[^\w\s.-]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 80) || 'biswas-box-media'
  );
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await getServerSession();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: 'Sign in required to download media.' },
      { status: 401 }
    );
  }

  const rate = checkRateLimit(`media-stream:${userId}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait before starting another download.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  let body: { url?: string; quality?: QualityPreset; title?: string };
  try {
    body = (await req.json()) as { url?: string; quality?: QualityPreset; title?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  const check = await validatePublicUrl(rawUrl);
  if (!check.ok) {
    return NextResponse.json({ error: check.message }, { status: check.status });
  }

  const quality: QualityPreset = body.quality ?? 'best';
  const { formatArg, ext, contentType } = getFormatSelector(quality);
  const safeName = sanitizeFilename(body.title || 'biswas-box-media');

  try {
    const child = spawn(
      'yt-dlp',
      [
        '--no-playlist',
        '--no-warnings',
        '--max-filesize',
        `${MAX_YTDLP_OUTPUT_BYTES}`,
        '-f',
        formatArg,
        '-o',
        '-',
        check.url.toString(),
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const killChild = () => {
      if (!child.killed) {
        child.kill('SIGTERM');
      }
    };

    const timeoutTimer = setTimeout(killChild, MAX_YTDLP_DURATION_MS);
    req.signal.addEventListener('abort', killChild, { once: true });

    const firstChunkOrError = await new Promise<
      { ok: true; firstChunk: Uint8Array | null } | { ok: false; missing: boolean; message: string }
    >((resolve) => {
      let resolved = false;

      child.on('error', (err: NodeJS.ErrnoException) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeoutTimer);
        resolve({
          ok: false,
          missing: err.code === 'ENOENT',
          message:
            err.code === 'ENOENT'
              ? 'yt-dlp is not installed on this host. Install with "winget install yt-dlp.yt-dlp" or "pip install yt-dlp".'
              : 'Failed to start media downloader process.',
        });
      });

      child.stdout.once('data', (chunk: Buffer) => {
        if (resolved) return;
        resolved = true;
        child.stdout.pause();
        resolve({ ok: true, firstChunk: new Uint8Array(chunk) });
      });

      child.on('close', (code) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeoutTimer);
        if (code === 0) {
          resolve({ ok: true, firstChunk: null });
        } else {
          resolve({
            ok: false,
            missing: false,
            message: 'Unable to stream media from this URL.',
          });
        }
      });
    });

    if (!firstChunkOrError.ok) {
      killChild();
      return NextResponse.json(
        { error: firstChunkOrError.message, missingBinary: firstChunkOrError.missing },
        { status: firstChunkOrError.missing ? 501 : 422 }
      );
    }

    let streamedBytes = 0;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        if (firstChunkOrError.firstChunk) {
          streamedBytes += firstChunkOrError.firstChunk.byteLength;
          controller.enqueue(firstChunkOrError.firstChunk);
        }
        child.stdout.resume();

        child.stdout.on('data', (chunk: Buffer) => {
          streamedBytes += chunk.byteLength;
          if (streamedBytes > MAX_YTDLP_OUTPUT_BYTES) {
            killChild();
            clearTimeout(timeoutTimer);
            controller.error(new Error('Media output exceeded 250 MB limit'));
            return;
          }
          controller.enqueue(new Uint8Array(chunk));
        });

        child.stdout.on('end', () => {
          clearTimeout(timeoutTimer);
          controller.close();
        });

        child.stdout.on('error', () => {
          clearTimeout(timeoutTimer);
          killChild();
          controller.error(new Error('Stream interrupted'));
        });
      },
      cancel() {
        clearTimeout(timeoutTimer);
        killChild();
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeName}.${ext}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[POST /api/media-download/stream]', err);
    return NextResponse.json(
      { error: 'Failed to start media stream.' },
      { status: 500 }
    );
  }
}
