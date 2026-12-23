import { NextRequest, NextResponse } from 'next/server';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_PROXY_BYTES = 100 * 1024 * 1024; // 100 MB
const FETCH_TIMEOUT_MS = 25_000;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers':
    'Content-Type, Content-Length, Content-Disposition, X-Proxied-Filename',
};

function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: CORS_HEADERS });
}

function isPrivateIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^::ffff:/, '');
  const family = net.isIP(normalized);
  if (family === 4) {
    const parts = normalized.split('.').map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    return false;
  }
  if (family === 6) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local
    if (normalized.startsWith('fe80:')) return true; // Link-local
    return false;
  }
  return true;
}

async function validatePublicUrl(rawUrl: string): Promise<{ ok: true; url: URL } | { ok: false; status: number; message: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, status: 400, message: 'Invalid URL format. Please enter a full http:// or https:// URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, status: 400, message: 'Only http:// and https:// URLs are supported.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { ok: false, status: 403, message: 'Local and private network addresses are blocked.' };
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateIpAddress(hostname)) {
      return { ok: false, status: 403, message: 'Private or loopback IP addresses are blocked.' };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await lookup(hostname, { all: true });
    if (records.length === 0 || records.some((r) => isPrivateIpAddress(r.address))) {
      return { ok: false, status: 403, message: 'Target host resolves to a restricted private IP address.' };
    }
  } catch {
    return { ok: false, status: 400, message: 'Could not resolve target hostname.' };
  }

  return { ok: true, url: parsed };
}

function extractFilename(targetUrl: URL, contentDisposition: string | null): string {
  if (contentDisposition) {
    const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1].trim());
      } catch {
        return utf8Match[1].trim();
      }
    }
    const plainMatch = /filename="?([^";]+)"?/i.exec(contentDisposition);
    if (plainMatch?.[1]) {
      return plainMatch[1].trim();
    }
  }

  const pathPart = targetUrl.pathname.split('/').filter(Boolean).pop();
  if (pathPart) {
    try {
      return decodeURIComponent(pathPart);
    } catch {
      return pathPart;
    }
  }
  return 'imported-file';
}

async function handleProxy(req: NextRequest, method: 'GET' | 'HEAD'): Promise<NextResponse> {
  const rawUrl = req.nextUrl.searchParams.get('url');
  if (!rawUrl) {
    return jsonError('Missing required "url" query parameter.', 400);
  }

  const validation = await validatePublicUrl(rawUrl);
  if (!validation.ok) {
    return jsonError(validation.message, validation.status);
  }

  try {
    const upstream = await fetch(validation.url.toString(), {
      method,
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'BiswasBox-Proxy/1.0 (+https://biswas-box.local)',
        Accept: '*/*',
      },
    });

    if (upstream.url) {
      const finalCheck = await validatePublicUrl(upstream.url);
      if (!finalCheck.ok) {
        return jsonError('Redirected to a restricted address.', 403);
      }
    }

    if (!upstream.ok) {
      return jsonError(
        `Remote server returned HTTP ${upstream.status} (${upstream.statusText || 'Error'}).`,
        upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502,
      );
    }

    const contentLengthHeader = upstream.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredSize = Number.parseInt(contentLengthHeader, 10);
      if (!Number.isNaN(declaredSize) && declaredSize > MAX_PROXY_BYTES) {
        return jsonError('Remote file exceeds the 100 MB proxy size limit.', 413);
      }
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const contentDisposition = upstream.headers.get('content-disposition');
    const filename = extractFilename(validation.url, contentDisposition);

    const responseHeaders = new Headers(CORS_HEADERS);
    responseHeaders.set('Content-Type', contentType);
    if (contentLengthHeader) {
      responseHeaders.set('Content-Length', contentLengthHeader);
    }
    if (contentDisposition) {
      responseHeaders.set('Content-Disposition', contentDisposition);
    }
    responseHeaders.set('X-Proxied-Filename', encodeURIComponent(filename));
    responseHeaders.set('Cache-Control', 'no-store');

    if (method === 'HEAD' || !upstream.body) {
      return new NextResponse(null, { status: 200, headers: responseHeaders });
    }

    // Stream with a strict byte-limit guard in case Content-Length was omitted
    let totalBytes = 0;
    const reader = upstream.body.getReader();
    const guardedStream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          totalBytes += value.byteLength;
          if (totalBytes > MAX_PROXY_BYTES) {
            await reader.cancel();
            controller.error(new Error('File exceeds 100 MB limit'));
            return;
          }
          controller.enqueue(value);
        } catch (err) {
          controller.error(err);
        }
      },
      async cancel() {
        await reader.cancel();
      },
    });

    return new NextResponse(guardedStream, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return jsonError('Remote server timed out while fetching the URL.', 504);
    }
    return jsonError(
      error instanceof Error ? error.message : 'Failed to fetch remote URL.',
      500,
    );
  }
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function HEAD(req: NextRequest): Promise<NextResponse> {
  return handleProxy(req, 'HEAD');
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleProxy(req, 'GET');
}
