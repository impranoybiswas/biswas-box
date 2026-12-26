import { describe, expect, it } from 'vitest';
import {
  isInlinePreviewAllowed,
  resolveTelegramFileResponsePolicy,
} from '@/app/api/telegram-share/file/[shareId]/route';

describe('Telegram share preview allowlist', () => {
  it('allows safe images, video, audio, pdf and plain text for inline preview', () => {
    const allowed = [
      'image/png',
      'image/jpeg',
      'image/webp',
      'video/mp4',
      'audio/mpeg',
      'application/pdf',
      'text/plain',
    ];
    for (const mime of allowed) {
      expect(isInlinePreviewAllowed(mime), `Expected ${mime} to be allowed`).toBe(true);
      const policy = resolveTelegramFileResponsePolicy(mime, 'preview', 'sample.dat');
      expect(policy.isInline).toBe(true);
      expect(policy.contentDisposition.startsWith('inline;')).toBe(true);
      expect(policy.csp).toContain("script-src 'none'");
    }
  });

  it('forces attachment download for HTML, SVG, XML and unknown types even in preview mode', () => {
    const blocked = [
      'text/html',
      'application/xhtml+xml',
      'image/svg+xml',
      'text/xml',
      'application/xml',
      'application/javascript',
      'application/octet-stream',
    ];
    for (const mime of blocked) {
      expect(isInlinePreviewAllowed(mime), `Expected ${mime} to be blocked`).toBe(false);
      const policy = resolveTelegramFileResponsePolicy(mime, 'preview', 'payload.xml');
      expect(policy.isInline).toBe(false);
      expect(policy.contentDisposition.startsWith('attachment;')).toBe(true);
      expect(policy.csp).toBe("sandbox; default-src 'none'");
    }
  });
});
