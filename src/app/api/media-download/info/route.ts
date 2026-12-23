import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import net from 'node:net';

const execFileAsync = promisify(execFile);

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

function isValidPublicMediaUrl(rawUrl: string): { ok: true; url: string } | { ok: false; message: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, message: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, message: 'Only http:// and https:// URLs are supported.' };
  }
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
    return { ok: false, message: 'Local and private network URLs are blocked.' };
  }
  return { ok: true, url: parsed.toString() };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: { url?: string };
  try {
    body = (await req.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawUrl = typeof body.url === 'string' ? body.url : '';
  const check = isValidPublicMediaUrl(rawUrl);
  if (!check.ok) {
    return NextResponse.json({ error: check.message }, { status: 400 });
  }

  try {
    const { stdout } = await execFileAsync(
      'yt-dlp',
      ['--dump-single-json', '--no-playlist', '--no-warnings', check.url],
      {
        timeout: 25_000,
        maxBuffer: 10 * 1024 * 1024,
      },
    );

    const parsed = JSON.parse(stdout) as YtDlpJson;
    return NextResponse.json({
      available: true,
      title: parsed.title || 'Untitled Media',
      thumbnail: parsed.thumbnail || null,
      duration: typeof parsed.duration === 'number' ? parsed.duration : null,
      uploader: parsed.uploader || parsed.channel || parsed.extractor_key || 'Unknown Source',
      webpageUrl: parsed.webpage_url || check.url,
      directUrl: parsed.url || null,
      formats: DEFAULT_FORMATS,
    });
  } catch (err) {
    const errObj = err as { code?: string; message?: string; stderr?: string };
    const msg = String(errObj.message || '');
    const stderr = String(errObj.stderr || '');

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

    const cleanDetail =
      stderr.split(/\r?\n/).find((l) => l.includes('ERROR:')) ||
      'Could not extract media info from this URL. Make sure it is public and non-DRM.';

    return NextResponse.json(
      {
        available: true,
        error: cleanDetail.replace(/^ERROR:\s*/i, ''),
      },
      { status: 422 },
    );
  }
}
