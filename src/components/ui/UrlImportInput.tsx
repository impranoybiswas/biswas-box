'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { ClipboardPaste, Globe, Loader2, LogIn } from 'lucide-react';
import { signIn, useSession } from '@/lib/auth-client';

export interface UrlImportResult {
  file: File;
  blob: Blob;
  url: string;
  contentType: string;
}

interface UrlImportInputProps {
  onImport: (result: UrlImportResult) => void | Promise<void>;
  placeholder?: string;
  buttonLabel?: string;
  acceptHint?: string;
  defaultFilename?: string;
  disabled?: boolean;
  className?: string;
}

function guessExtensionFromMime(mime: string): string {
  const clean = mime.split(';')[0]?.trim().toLowerCase() ?? '';
  const map: Record<string, string> = {
    'application/pdf': '.pdf',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'image/gif': '.gif',
    'text/csv': '.csv',
    'text/tab-separated-values': '.tsv',
    'application/json': '.json',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'application/vnd.ms-excel': '.xls',
  };
  return map[clean] ?? '';
}

function deriveFilename(
  rawUrl: string,
  headerFilename: string | null,
  contentType: string,
  fallbackName: string,
): string {
  if (headerFilename) {
    try {
      const decoded = decodeURIComponent(headerFilename).trim();
      if (decoded) return decoded;
    } catch {
      if (headerFilename.trim()) return headerFilename.trim();
    }
  }

  try {
    const parsed = new URL(rawUrl);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    if (segment && segment.includes('.')) {
      return decodeURIComponent(segment);
    }
  } catch {
    // ignore
  }

  const ext = guessExtensionFromMime(contentType);
  return fallbackName.includes('.') ? fallbackName : `${fallbackName}${ext}`;
}

export function UrlImportInput({
  onImport,
  placeholder = 'https://example.com/file...',
  buttonLabel = 'Fetch',
  acceptHint,
  defaultFilename = 'imported-file',
  disabled = false,
  className = '',
}: UrlImportInputProps) {
  const pathname = usePathname();
  const { data: session, isPending: sessionPending } = useSession();
  const isSignedIn = Boolean(session?.user);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signIn.social({
        provider: 'google',
        callbackURL: pathname || '/',
      });
    } catch {
      setSigningIn(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrl(text.trim());
        setError(null);
      }
    } catch {
      setError('Clipboard read permission denied. Paste manually with Ctrl+V.');
    }
  };

  const handleFetch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Please enter a valid http:// or https:// URL.');
      return;
    }

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('Only http:// and https:// URLs are supported.');
        return;
      }
    } catch {
      setError('Invalid URL format. Include https:// at the start.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/proxy-url?url=${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        let message = `Failed to fetch URL (HTTP ${res.status}).`;
        try {
          const data = (await res.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          // ignore
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const contentType = res.headers.get('content-type') || blob.type || 'application/octet-stream';
      const headerFilename = res.headers.get('x-proxied-filename');
      const filename = deriveFilename(trimmed, headerFilename, contentType, defaultFilename);
      const file = new File([blob], filename, { type: contentType });

      await onImport({
        file,
        blob,
        url: trimmed,
        contentType,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch file from URL.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`space-y-2 ${className}`.trim()}>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Globe className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleFetch();
              }
            }}
            disabled={disabled || loading}
            placeholder={placeholder}
            aria-label="Import file from URL"
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pl-9 pr-10 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/35 focus:border-emerald-500 transition"
          />
          <button
            type="button"
            onClick={() => void handlePaste()}
            disabled={disabled || loading}
            title="Paste URL from clipboard"
            aria-label="Paste URL from clipboard"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleFetch()}
          disabled={disabled || loading || !url.trim() || (!sessionPending && !isSignedIn)}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-white px-4 text-xs font-semibold shadow-xs transition cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Fetching...
            </>
          ) : (
            buttonLabel
          )}
        </button>
      </div>

      {!sessionPending && !isSignedIn && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          <span>Sign in required to fetch remote URLs via proxy.</span>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleSignIn()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <LogIn className="w-3 h-3" />
            <span>{signingIn ? 'Redirecting...' : 'Sign in'}</span>
          </button>
        </div>
      )}

      {acceptHint && !error && (
        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
          {acceptHint}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2"
        >
          {error}
        </p>
      )}
    </div>
  );
}
