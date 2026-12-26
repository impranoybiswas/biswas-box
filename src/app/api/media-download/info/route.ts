import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { getServerSession } from '@/lib/auth';
import { validatePublicUrl } from '@/lib/publicUrl';
import { checkRateLimit } from '@/lib/rateLimit';

const execFileAsync = promisify(execFile);

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

interface YtDlpJson {
  title?: string;
  thumbnail?: string;
  duration?: number;
  uploader?: string;
  channel?: string;
  webpage_url?: string;
  extractor_key?: string;
  url?: string;
}

export interface MediaFormatOption {
  id: 'best' | '1080p' | '720p' | '480p' | '360p' | 'audio';
  label: string;
  ext: string;
}

const DEFAULT_FORMATS: MediaFormatOption[] = [
  { id: 'best', label: 'Best Quality (MP4)', ext: 'mp4' },
  { id: '1080p', label: '1080p HD (MP4)', ext: 'mp4' },
  { id: '720p', label: '720p HD (MP4)', ext: 'mp4' },
  { id: '480p', label: '480p SD (MP4)', ext: 'mp4' },
  { id: '360p', label: '360p Data Saver (MP4)', ext: 'mp4' },
  { id: 'audio', label: 'Audio Only (MP3 / M4A)', ext: 'm4a' },
];

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await getServerSession();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: 'Sign in required to inspect social media links.' },
      { status: 401 }
    );
  }

  const rate = checkRateLimit(`media-info:${userId}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait before checking more links.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  let body: { url?: string };
  try {
    body = (await req.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawUrl = typeof body.url === 'string' ? body.url : '';
  const check = await validatePublicUrl(rawUrl);
  if (!check.ok) {
    return NextResponse.json({ error: check.message }, { status: check.status });
  }

  try {
    const { stdout } = await execFileAsync(
      'yt-dlp',
      ['--dump-single-json', '--no-playlist', '--no-warnings', check.url.toString()],
      {
        timeout: 25_000,
        maxBuffer: 10 * 1024 * 1024,
      }
    );

    const parsed = JSON.parse(stdout) as YtDlpJson;
    return NextResponse.json({
      available: true,
      title: parsed.title || 'Untitled Media',
      thumbnail: parsed.thumbnail || null,
      duration: typeof parsed.duration === 'number' ? parsed.duration : null,
      uploader: parsed.uploader || parsed.channel || parsed.extractor_key || 'Unknown Source',
      webpageUrl: parsed.webpage_url || check.url.toString(),
      directUrl: parsed.url || null,
      formats: DEFAULT_FORMATS,
    });
  } catch (err) {
    const errObj = err as { code?: string; message?: string };
    const msg = String(errObj.message || '');

    if (
      errObj.code === 'ENOENT' ||
      msg.includes('not recognized') ||
      msg.includes('ENOENT')
    ) {
      return NextResponse.json({
        available: false,
        installHint:
          'yt-dlp is not installed on this host environment. Install it locally with "winget install yt-dlp.yt-dlp" (Windows) or "pip install yt-dlp" to enable social media downloads, or use the HLS / .m3u8 tab for 100% browser-based stream downloads.',
        formats: DEFAULT_FORMATS,
      });
    }

    console.error('[POST /api/media-download/info]', err);
    return NextResponse.json(
      {
        available: true,
        error: 'Could not extract media info from this URL. Make sure it is public and non-DRM.',
      },
      { status: 422 }
    );
  }
}
