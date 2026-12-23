import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'node:child_process';
import net from 'node:net';

type QualityPreset = 'best' | '1080p' | '720p' | '480p' | '360p' | 'audio';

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

function isAllowedUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost') ||
      (net.isIP(host) !== 0 &&
        (host.startsWith('127.') ||
          host.startsWith('10.') ||
          host.startsWith('192.168.') ||
          host.startsWith('169.254.') ||
          host === '::1'))
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: { url?: string; quality?: QualityPreset; title?: string };
  try {
    body = (await req.json()) as { url?: string; quality?: QualityPreset; title?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  if (!isAllowedUrl(rawUrl)) {
    return NextResponse.json({ error: 'Invalid or restricted URL.' }, { status: 400 });
  }

  const quality: QualityPreset = body.quality ?? 'best';
  const { formatArg, ext, contentType } = getFormatSelector(quality);
  const safeName = sanitizeFilename(body.title || 'biswas-box-media');

  try {
    const child = spawn(
      'yt-dlp',
      ['--no-playlist', '--no-warnings', '-f', formatArg, '-o', '-', rawUrl],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );

    const firstChunkOrError = await new Promise<
      { ok: true; firstChunk: Uint8Array | null } | { ok: false; missing: boolean; message: string }
    >((resolve) => {
      let resolved = false;
      let stderrText = '';

      child.stderr.on('data', (chunk: Buffer) => {
        stderrText += chunk.toString('utf8');
      });

      child.on('error', (err: NodeJS.ErrnoException) => {
        if (resolved) return;
        resolved = true;
        resolve({
          ok: false,
          missing: err.code === 'ENOENT',
          message:
            err.code === 'ENOENT'
              ? 'yt-dlp is not installed on this host. Install with "winget install yt-dlp.yt-dlp" or "pip install yt-dlp".'
              : err.message,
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
        if (code === 0) {
          resolve({ ok: true, firstChunk: null });
        } else {
          resolve({
            ok: false,
            missing: false,
            message: stderrText.trim() || `yt-dlp exited with code ${code ?? 'unknown'}.`,
          });
        }
      });
    });

    if (!firstChunkOrError.ok) {
      return NextResponse.json(
        { error: firstChunkOrError.message, missingBinary: firstChunkOrError.missing },
        { status: firstChunkOrError.missing ? 501 : 422 },
      );
    }

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        if (firstChunkOrError.firstChunk) {
          controller.enqueue(firstChunkOrError.firstChunk);
        }
        child.stdout.resume();

        child.stdout.on('data', (chunk: Buffer) => {
          controller.enqueue(new Uint8Array(chunk));
        });
        child.stdout.on('end', () => {
          controller.close();
        });
        child.stdout.on('error', (err) => {
          controller.error(err);
        });
      },
      cancel() {
        child.kill('SIGTERM');
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeName}.${ext}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start media stream.' },
      { status: 500 },
    );
  }
}
