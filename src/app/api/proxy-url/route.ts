import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { fetchPublicUrlWithSafeRedirects } from '@/lib/publicUrl';
import { checkRateLimit } from '@/lib/rateLimit';

const MAX_PROXY_BYTES = 100 * 1024 * 1024; // 100 MB
const FETCH_TIMEOUT_MS = 25_000;
const RATE_LIMIT_MAX = 60;
const RATE_LIMIT_WINDOW_MS = 60_000;

function jsonError(
  message: string,
  status: number,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: extraHeaders });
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

export async function handleProxyRequest(
  req: NextRequest,
  method: 'GET' | 'HEAD',
  deps?: {
    fetchFn?: typeof fetch;
  }
): Promise<NextResponse> {
  const session = await getServerSession();
  const userId = session?.user?.id;
  if (!userId) {
    return jsonError('Sign in required to fetch remote URLs.', 401);
  }

  const rate = checkRateLimit(`proxy:${userId}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rate.allowed) {
    return jsonError('Rate limit exceeded. Please wait before fetching more URLs.', 429, {
      'Retry-After': String(rate.retryAfterSeconds),
    });
  }

  const rawUrl = req.nextUrl.searchParams.get('url');
  if (!rawUrl) {
    return jsonError('Missing required "url" query parameter.', 400);
  }

  try {
    const fetched = await fetchPublicUrlWithSafeRedirects(rawUrl, {
      method,
      timeoutMs: FETCH_TIMEOUT_MS,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'BiswasBox-Proxy/1.0 (+https://biswas-box.local)',
        Accept: '*/*',
      },
      fetchFn: deps?.fetchFn,
    });

    if (!fetched.ok) {
      return jsonError(fetched.message, fetched.status);
    }

    const upstream = fetched.response;
    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => {});
      return jsonError(
        `Remote server returned HTTP ${upstream.status}.`,
        upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502
      );
    }

    const contentLengthHeader = upstream.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredSize = Number.parseInt(contentLengthHeader, 10);
      if (!Number.isNaN(declaredSize) && declaredSize > MAX_PROXY_BYTES) {
        await upstream.body?.cancel().catch(() => {});
        return jsonError('Remote file exceeds the 100 MB proxy size limit.', 413);
      }
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const upstreamDisposition = upstream.headers.get('content-disposition');
    const filename = extractFilename(fetched.finalUrl, upstreamDisposition);

    const responseHeaders = new Headers();
    responseHeaders.set('Content-Type', contentType);
    // Security headers: never render proxied upstream responses inline as active HTML/JS
    responseHeaders.set('Content-Disposition', 'attachment');
    responseHeaders.set('X-Content-Type-Options', 'nosniff');
    responseHeaders.set('Content-Security-Policy', "sandbox; default-src 'none'");
    responseHeaders.set('X-Proxied-Filename', encodeURIComponent(filename));
    responseHeaders.set('Cache-Control', 'no-store');
    if (contentLengthHeader) {
      responseHeaders.set('Content-Length', contentLengthHeader);
    }

    if (method === 'HEAD' || !upstream.body) {
      return new NextResponse(null, { status: 200, headers: responseHeaders });
    }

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
            controller.error(new Error('Size limit exceeded'));
            return;
          }
          controller.enqueue(value);
        } catch {
          controller.error(new Error('Stream interrupted'));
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
    console.error('[GET /api/proxy-url]', error);
    return jsonError('Failed to fetch the requested URL.', 500);
  }
}

export async function HEAD(req: NextRequest): Promise<NextResponse> {
  return handleProxyRequest(req, 'HEAD');
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleProxyRequest(req, 'GET');
}
