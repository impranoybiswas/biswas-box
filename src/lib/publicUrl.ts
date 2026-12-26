import { lookup } from 'node:dns/promises';
import net from 'node:net';

export type LookupFn = (hostname: string) => Promise<Array<{ address: string }>>;

export type PublicUrlValidationResult =
  | { ok: true; url: URL }
  | { ok: false; status: 400 | 403; message: string };

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.localdomain'];

function isPrivateIpv4Octets(a: number, b: number, c: number, d: number): boolean {
  if ([a, b, c, d].some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  if (a === 0) return true; // 0.0.0.0/8 (current network)
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 88 && c === 99) return true; // 192.88.99.0/24 (6to4)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast
  return false;
}

/**
 * Expands an IPv6 string into eight 16-bit groups (0..0xffff), or returns null if invalid.
 */
function parseIpv6Groups(rawIp: string): number[] | null {
  let ip = rawIp.toLowerCase();
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) ip = ip.slice(0, zoneIdx);

  // Handle embedded IPv4 tail (e.g. ::ffff:127.0.0.1)
  const lastColon = ip.lastIndexOf(':');
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes('.')) {
    const ipv4Part = ip.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split('.').map((n) => Number.parseInt(n, 10));
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    ip = `${ip.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const parts = ip.split('::');
  if (parts.length > 2) return null;

  const left = parts[0] ? parts[0].split(':').filter((x) => x.length > 0) : [];
  const right = parts[1] ? parts[1].split(':').filter((x) => x.length > 0) : [];

  if (parts.length === 1 && left.length !== 8) return null;
  if (parts.length === 2 && left.length + right.length >= 8) return null;

  const missing = parts.length === 2 ? 8 - (left.length + right.length) : 0;
  const fullHex = [...left, ...Array<string>(missing).fill('0'), ...right];
  if (fullHex.length !== 8) return null;

  const groups: number[] = [];
  for (const hex of fullHex) {
    if (!/^[0-9a-f]{1,4}$/.test(hex)) return null;
    groups.push(Number.parseInt(hex, 16));
  }
  return groups;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^\[|\]$/g, '').toLowerCase();
  const zoneIdx = ip.indexOf('%');
  const cleanIp = zoneIdx !== -1 ? ip.slice(0, zoneIdx) : ip;

  if (net.isIPv4(cleanIp)) {
    const [a, b, c, d] = cleanIp.split('.').map((n) => Number.parseInt(n, 10));
    return isPrivateIpv4Octets(a, b, c, d);
  }

  if (net.isIPv6(cleanIp)) {
    const groups = parseIpv6Groups(cleanIp);
    if (!groups) return true;

    const allZeroExceptLast = groups.slice(0, 7).every((g) => g === 0);
    // :: (unspecified) and ::1 (loopback)
    if (allZeroExceptLast && (groups[7] === 0 || groups[7] === 1)) return true;

    // ::ffff:0:0/96 (IPv4-mapped IPv6) or ::0:0/96 (IPv4-compatible)
    const isIpv4Mapped =
      groups[0] === 0 &&
      groups[1] === 0 &&
      groups[2] === 0 &&
      groups[3] === 0 &&
      groups[4] === 0 &&
      (groups[5] === 0xffff || groups[5] === 0);
    if (isIpv4Mapped) {
      const a = (groups[6] >> 8) & 0xff;
      const b = groups[6] & 0xff;
      const c = (groups[7] >> 8) & 0xff;
      const d = groups[7] & 0xff;
      return isPrivateIpv4Octets(a, b, c, d);
    }

    // 64:ff9b::/96 and 64:ff9b:1::/48 (NAT64)
    if (groups[0] === 0x0064 && groups[1] === 0xff9b) return true;

    // 100::/64 (discard-only)
    if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) {
      return true;
    }

    // 2001:db8::/32 (documentation)
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true;

    // fc00::/7 (unique local IPv6: fc00..fdff)
    if ((groups[0] & 0xfe00) === 0xfc00) return true;

    // fe80::/10 (link-local)
    if ((groups[0] & 0xffc0) === 0xfe80) return true;

    // ff00::/8 (multicast)
    if ((groups[0] & 0xff00) === 0xff00) return true;

    return false;
  }

  return true;
}

const defaultLookup: LookupFn = async (hostname: string) => {
  const records = await lookup(hostname, { all: true });
  return records.map((r) => ({ address: r.address }));
};

/**
 * Validates that a URL is a public http/https URL whose host and all resolved
 * DNS records are non-private, non-loopback, non-reserved addresses.
 */
export async function validatePublicUrl(
  rawUrl: string,
  lookupFn: LookupFn = defaultLookup
): Promise<PublicUrlValidationResult> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      ok: false,
      status: 400,
      message: 'Invalid URL format. Please enter a valid http:// or https:// URL.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      status: 400,
      message: 'Only http:// and https:// URLs are supported.',
    };
  }

  const rawHost = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const unbracketedHost = rawHost.replace(/^\[|\]$/g, '');

  if (
    !unbracketedHost ||
    BLOCKED_HOSTNAMES.has(unbracketedHost) ||
    BLOCKED_SUFFIXES.some((suffix) => unbracketedHost.endsWith(suffix))
  ) {
    return {
      ok: false,
      status: 403,
      message: 'Local and private network addresses are not allowed.',
    };
  }

  if (net.isIP(unbracketedHost) !== 0) {
    if (isPrivateOrReservedIp(unbracketedHost)) {
      return {
        ok: false,
        status: 403,
        message: 'Private or reserved IP addresses are not allowed.',
      };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await lookupFn(unbracketedHost);
    if (records.length === 0 || records.some((r) => isPrivateOrReservedIp(r.address))) {
      return {
        ok: false,
        status: 403,
        message: 'Target host resolves to a restricted IP address.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 400,
      message: 'Could not resolve target hostname.',
    };
  }

  return { ok: true, url: parsed };
}

export interface RedirectFetchOptions {
  method: 'GET' | 'HEAD';
  timeoutMs: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
  fetchFn?: typeof fetch;
  lookupFn?: LookupFn;
}

/**
 * Fetches a validated public URL using manual redirect handling, validating
 * every redirect hop BEFORE issuing the next request.
 */
export async function fetchPublicUrlWithSafeRedirects(
  rawUrl: string,
  options: RedirectFetchOptions
): Promise<{ ok: true; response: Response; finalUrl: URL } | { ok: false; status: number; message: string }> {
  const maxRedirects = options.maxRedirects ?? 5;
  const doFetch = options.fetchFn ?? fetch;
  let currentRawUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await validatePublicUrl(currentRawUrl, options.lookupFn);
    if (!check.ok) {
      return { ok: false, status: check.status, message: check.message };
    }

    const res = await doFetch(check.url.toString(), {
      method: options.method,
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeoutMs),
      headers: options.headers,
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      // Drain body to avoid leaking connections
      await res.body?.cancel().catch(() => {});
      if (!location) {
        return { ok: false, status: 502, message: 'Upstream returned a redirect without a location.' };
      }
      if (hop === maxRedirects) {
        return { ok: false, status: 502, message: 'Too many redirects while fetching the URL.' };
      }
      try {
        currentRawUrl = new URL(location, check.url).toString();
      } catch {
        return { ok: false, status: 400, message: 'Upstream returned an invalid redirect URL.' };
      }
      continue;
    }

    return { ok: true, response: res, finalUrl: check.url };
  }

  return { ok: false, status: 502, message: 'Too many redirects while fetching the URL.' };
}
