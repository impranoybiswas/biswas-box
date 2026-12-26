import { describe, expect, it, vi } from 'vitest';
import {
  fetchPublicUrlWithSafeRedirects,
  isPrivateOrReservedIp,
  validatePublicUrl,
  type LookupFn,
} from '@/lib/publicUrl';

const publicLookup: LookupFn = async () => [{ address: '93.184.216.34' }];

describe('isPrivateOrReservedIp', () => {
  it('blocks all private, loopback, and reserved IPv4 and IPv6 addresses', () => {
    const blocked = [
      '127.0.0.1',
      '127.255.0.1',
      '0.0.0.0',
      '10.0.0.1',
      '172.16.0.1',
      '172.31.255.254',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '::1',
      '::',
      '[::1]',
      'fd00::1',
      '[fd00::1]',
      'fc00::1',
      'fe80::1',
      '::ffff:127.0.0.1',
      '[::ffff:127.0.0.1]',
      '::ffff:7f00:1',
      '::ffff:10.0.0.1',
      '::ffff:172.16.0.1',
      '::ffff:192.168.1.1',
      '::ffff:169.254.169.254',
    ];

    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip), `Expected ${ip} to be blocked`).toBe(true);
    }
  });

  it('allows public IPv4 and IPv6 addresses', () => {
    const allowed = ['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111'];
    for (const ip of allowed) {
      expect(isPrivateOrReservedIp(ip), `Expected ${ip} to be allowed`).toBe(false);
    }
  });
});

describe('validatePublicUrl', () => {
  it('rejects non-http(s) schemes', async () => {
    const res = await validatePublicUrl('file:///etc/passwd', publicLookup);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(400);
  });

  it('rejects localhost, *.internal, *.local, and private IP literals', async () => {
    const badUrls = [
      'http://localhost:3000/secret',
      'http://metadata.google.internal/computeMetadata/v1/',
      'http://service.internal/api',
      'http://printer.local/',
      'http://172.16.0.5/admin',
      'http://0.0.0.0:8080/',
      'http://[fd00::1]/',
      'http://[::ffff:127.0.0.1]/',
    ];

    for (const url of badUrls) {
      const res = await validatePublicUrl(url, publicLookup);
      expect(res.ok, `Expected ${url} to be rejected`).toBe(false);
    }
  });

  it('rejects domains whose DNS resolves to a private IP (even if mixed with public)', async () => {
    const mixedLookup: LookupFn = async () => [
      { address: '93.184.216.34' },
      { address: '10.0.0.5' },
    ];
    const res = await validatePublicUrl('https://rebind.example.com/file.pdf', mixedLookup);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(403);
  });

  it('accepts valid public URLs', async () => {
    const res = await validatePublicUrl('https://example.com/data.csv', publicLookup);
    expect(res.ok).toBe(true);
  });
});

describe('fetchPublicUrlWithSafeRedirects', () => {
  it('never requests a redirect target that points to a private IP', async () => {
    const fetchSpy = vi.fn(async () => {
      return new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1:8080/internal-secret' },
      });
    });

    const result = await fetchPublicUrlWithSafeRedirects('https://example.com/start', {
      method: 'GET',
      timeoutMs: 5000,
      fetchFn: fetchSpy as unknown as typeof fetch,
      lookupFn: publicLookup,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
    }
  });

  it('stops after maxRedirects hops', async () => {
    const fetchSpy = vi.fn(async () => {
      return new Response(null, {
        status: 302,
        headers: { location: 'https://example.com/next' },
      });
    });

    const result = await fetchPublicUrlWithSafeRedirects('https://example.com/0', {
      method: 'GET',
      timeoutMs: 5000,
      maxRedirects: 2,
      fetchFn: fetchSpy as unknown as typeof fetch,
      lookupFn: publicLookup,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(502);
    }
  });
});
