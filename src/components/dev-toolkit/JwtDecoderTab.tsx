'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { decodeJwtToken, encodeBase64Utf8 } from '@/utils/devTools';
import { useLiveClockMs } from '@/hooks/useClientStorage';

function createSampleJwt(): string {
  const header = encodeBase64Utf8(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    true
  );
  const payload = encodeBase64Utf8(
    JSON.stringify({
      sub: 'user_biswas_101',
      name: 'Tanvir Biswas',
      role: 'admin',
      iat: 1765770000,
      exp: 1893456000,
    }),
    true
  );
  return `${header}.${payload}.sample_signature_not_verified_locally`;
}

const SAMPLE_JWT = createSampleJwt();

export function JwtDecoderTab() {
  const clockMs = useLiveClockMs();
  const [token, setToken] = useState(SAMPLE_JWT);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const nowEpochSec = clockMs ? Math.floor(clockMs / 1000) : 1765800000;

  const decoded = useMemo(
    () => decodeJwtToken(token, nowEpochSec),
    [token, nowEpochSec]
  );

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Privacy Notice + Input */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>100% Client-Side — Tokens never leave your browser</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setToken(SAMPLE_JWT)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              Load Sample JWT
            </button>
            <button
              type="button"
              onClick={() => setToken('')}
              disabled={!token}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 transition cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        <textarea
          value={token}
          onChange={(e) => setToken(e.target.value)}
          rows={4}
          spellCheck={false}
          placeholder="Paste your JWT token (header.payload.signature)..."
          className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 font-mono text-xs sm:text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 break-all"
        />

        {!decoded.isValid && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
            {decoded.error}
          </div>
        )}
      </section>

      {/* Decoded Output Cards */}
      {decoded.isValid && decoded.header && decoded.payload && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Header & Signature */}
          <div className="lg:col-span-5 space-y-4">
            <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Header</span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                    {decoded.algorithm} · {decoded.tokenType}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleCopy(JSON.stringify(decoded.header, null, 2), 'jwt-header')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs cursor-pointer"
                >
                  {copiedKey === 'jwt-header' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>

              <pre className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 font-mono text-xs overflow-x-auto text-slate-800 dark:text-zinc-200">
                {JSON.stringify(decoded.header, null, 2)}
              </pre>
            </section>

            <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <KeyRound className="w-4 h-4 text-amber-500" />
                <span>Signature Segment</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                Algorithm: <strong className="font-mono text-slate-700 dark:text-zinc-200">{decoded.algorithm}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 font-mono text-[11px] break-all text-slate-600 dark:text-zinc-400">
                {decoded.signature}
              </div>
            </section>
          </div>

          {/* Payload & Timestamp Claims */}
          <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">Payload / Claims</span>
                {decoded.status === 'active' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Active</span>
                  </span>
                )}
                {decoded.status === 'expired' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/12 text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Expired</span>
                  </span>
                )}
                {decoded.status === 'not_yet_valid' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300">
                    <Clock className="w-3 h-3" />
                    <span>Not Yet Active (nbf)</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopy(JSON.stringify(decoded.payload, null, 2), 'jwt-payload')
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs cursor-pointer"
              >
                {copiedKey === 'jwt-payload' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy</span>
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 font-mono text-xs overflow-x-auto text-slate-800 dark:text-zinc-200">
              {JSON.stringify(decoded.payload, null, 2)}
            </pre>

            {decoded.timestamps.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Readable Timestamp Claims</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {decoded.timestamps.map((ts) => (
                    <div
                      key={ts.claim}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800"
                    >
                      <div className="text-[11px] text-slate-400">{ts.label}</div>
                      <div className="text-xs font-medium text-slate-800 dark:text-zinc-100 mt-0.5">
                        {clockMs ? ts.formattedLocal : `Unix: ${ts.unixSeconds}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
