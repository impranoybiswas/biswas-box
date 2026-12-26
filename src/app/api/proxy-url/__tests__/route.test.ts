import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetServerSession = vi.fn();

vi.mock('@/lib/auth', () => ({
  getServerSession: () => mockGetServerSession(),
}));

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]),
}));

import { handleProxyRequest } from '@/app/api/proxy-url/route';
import { resetRateLimitStore } from '@/lib/rateLimit';

describe('/api/proxy-url security', () => {
  beforeEach(() => {
    resetRateLimitStore();
    mockGetServerSession.mockReset();
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetServerSession.mockResolvedValue(null);
    const req = new NextRequest('http://localhost:3000/api/proxy-url?url=https://example.com/a.txt');
    const res = await handleProxyRequest(req, 'GET');
    expect(res.status).toBe(401);
  });

  it('forces attachment disposition, nosniff, sandbox CSP and omits ACAO=* on text/html upstream', async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: 'user-1' } });
    const fetchSpy = vi.fn(async () => {
      return new Response('<html><script>alert(1)</script></html>', {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'content-disposition': 'inline; filename="evil.html"',
        },
      });
    });

    const req = new NextRequest('http://localhost:3000/api/proxy-url?url=https://example.com/page.html');
    const res = await handleProxyRequest(req, 'GET', {
      fetchFn: fetchSpy as unknown as typeof fetch,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe('attachment');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'");
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(res.headers.get('x-proxied-filename')).toBe('evil.html');
  });

  it('never requests a redirect target pointing to a private IP', async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: 'user-1' } });
    const fetchSpy = vi.fn(async () => {
      return new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1/admin' },
      });
    });

    const req = new NextRequest('http://localhost:3000/api/proxy-url?url=https://example.com/redir');
    const res = await handleProxyRequest(req, 'GET', {
      fetchFn: fetchSpy as unknown as typeof fetch,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(403);
  });
});
