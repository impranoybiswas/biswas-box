import { beforeEach, describe, expect, it } from 'vitest';
import { checkRateLimit, resetRateLimitStore } from '@/lib/rateLimit';

describe('checkRateLimit', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it('allows requests up to the limit and blocks excess within the window', () => {
    const t0 = 1_000_000;
    expect(checkRateLimit('user-1:proxy', 2, 60_000, t0)).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    expect(checkRateLimit('user-1:proxy', 2, 60_000, t0 + 100)).toMatchObject({
      allowed: true,
      remaining: 0,
    });
    expect(checkRateLimit('user-1:proxy', 2, 60_000, t0 + 200)).toMatchObject({
      allowed: false,
      remaining: 0,
    });

    // Different user has separate quota
    expect(checkRateLimit('user-2:proxy', 2, 60_000, t0 + 200)).toMatchObject({
      allowed: true,
      remaining: 1,
    });

    // Resets after window expires
    expect(checkRateLimit('user-1:proxy', 2, 60_000, t0 + 60_001)).toMatchObject({
      allowed: true,
      remaining: 1,
    });
  });
});
