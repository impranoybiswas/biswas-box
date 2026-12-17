"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, KeyRound, RefreshCw, Regex, Shield } from "lucide-react";
import {
  evaluatePasswordStrength,
  evaluateRegex,
  generateSecurePasswords,
  type PasswordGeneratorOptions,
} from "@/utils/devTools";
import { useMounted } from "@/hooks/useClientStorage";

const REGEX_PRESETS = [
  {
    label: "Email",
    pattern: "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}",
    sample: "Contact tanvir.biswas@example.com or support@biswasbox.dev",
  },
  {
    label: "BD Phone",
    pattern: "(?:\\+8801|01)[3-9]\\d{8}",
    sample: "Call +8801712345678 or 01898765432 today.",
  },
  {
    label: "URL",
    pattern:
      "https?:\\/\\/[\\w.-]+(?:\\.[\\w.-]+)+[\\w\\-._~:/?#[\\]@!$&'()*+,;=]*",
    sample: "Visit https://biswasbox.vercel.app/tools/dev-toolkit?tab=json",
  },
  {
    label: "Hex Color",
    pattern: "#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b",
    sample: "Primary #10b981, dark #09090b, white #fff",
  },
  {
    label: "Date (YYYY-MM-DD)",
    pattern: "\\b(\\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])\\b",
    sample: "Created on 2026-12-15, deadline 2027-01-31",
  },
  {
    label: "IPv4",
    pattern:
      "\\b(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\b",
    sample: "Gateway 192.168.0.1 and DNS 8.8.8.8",
  },
] as const;

export function RegexPasswordTab() {
  const mounted = useMounted();

  // --- Regex Tester State ---
  const [pattern, setPattern] = useState("(?:\\+8801|01)[3-9]\\d{8}");
  const [flags, setFlags] = useState({ g: true, i: false, m: false, s: false });
  const [testText, setTestText] = useState(
    "Office: +8801712345678\nPersonal: 01898765432\nInvalid: 01200000000",
  );

  const flagStr = `${flags.g ? "g" : ""}${flags.i ? "i" : ""}${flags.m ? "m" : ""}${
    flags.s ? "s" : ""
  }`;

  const regexResult = useMemo(
    () => evaluateRegex(pattern, flagStr, testText),
    [pattern, flagStr, testText],
  );

  // --- Password Generator State ---
  const [pwdOptions, setPwdOptions] = useState<PasswordGeneratorOptions>({
    length: 16,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: false,
  });
  const [bulkCount, setBulkCount] = useState<1 | 5>(1);
  const [regenSeed, setRegenSeed] = useState(0);
  const [copiedPwdIdx, setCopiedPwdIdx] = useState<number | null>(null);

  const passwords = useMemo(() => {
    if (!mounted) return [];
    void regenSeed;
    return generateSecurePasswords(pwdOptions, bulkCount);
  }, [mounted, pwdOptions, bulkCount, regenSeed]);

  const primaryStrength = evaluatePasswordStrength(passwords[0] ?? "");

  const hasAnyCharset =
    pwdOptions.uppercase ||
    pwdOptions.lowercase ||
    pwdOptions.numbers ||
    pwdOptions.symbols;

  const updatePwdOption = (patch: Partial<PasswordGeneratorOptions>) => {
    setPwdOptions((prev) => {
      const next = { ...prev, ...patch };
      if (
        !next.uppercase &&
        !next.lowercase &&
        !next.numbers &&
        !next.symbols
      ) {
        return prev; // keep at least one charset active
      }
      return next;
    });
  };

  const handleCopyPassword = async (pwd: string, idx: number) => {
    if (!pwd) return;
    await navigator.clipboard.writeText(pwd);
    setCopiedPwdIdx(idx);
    setTimeout(() => setCopiedPwdIdx(null), 1600);
  };

  const strengthColor =
    primaryStrength.score === 4
      ? "bg-emerald-500 text-emerald-700 dark:text-emerald-300"
      : primaryStrength.score === 3
        ? "bg-teal-500 text-teal-700 dark:text-teal-300"
        : primaryStrength.score === 2
          ? "bg-amber-500 text-amber-700 dark:text-amber-300"
          : "bg-rose-500 text-rose-700 dark:text-rose-300";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Section A: Live Regex Tester */}
      <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Regex className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm sm:text-base font-semibold">
              Regular Expression Tester
            </h2>
          </div>

          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
              regexResult.isValid
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
            }`}
          >
            {regexResult.isValid
              ? `${regexResult.matches.length} ${regexResult.matches.length === 1 ? "match" : "matches"}`
              : "Invalid Pattern"}
          </span>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">
            Presets:
          </span>
          {REGEX_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setPattern(preset.pattern);
                setTestText(preset.sample);
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 hover:border-emerald-500/40 text-[11px] font-medium text-slate-700 dark:text-zinc-300 transition cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Pattern + Flags */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex items-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 px-3 h-10 focus-within:ring-2 focus-within:ring-emerald-500/25 focus-within:border-emerald-500">
            <span className="text-slate-400 font-mono text-sm">/</span>
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              aria-label="Regular Expression Pattern"
              className="flex-1 min-w-0 px-1.5 bg-transparent font-mono text-xs sm:text-sm focus:outline-none"
            />
            <span className="text-slate-400 font-mono text-sm">/{flagStr}</span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-xs">
            {(["g", "i", "m", "s"] as const).map((flag) => (
              <label
                key={flag}
                className="inline-flex items-center gap-1 cursor-pointer font-mono"
              >
                <input
                  type="checkbox"
                  checked={flags[flag]}
                  onChange={(e) =>
                    setFlags({ ...flags, [flag]: e.target.checked })
                  }
                  className="w-3.5 h-3.5 accent-emerald-600"
                />
                <span>{flag}</span>
              </label>
            ))}
          </div>
        </div>

        {!regexResult.isValid && (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-mono">
            {regexResult.error}
          </p>
        )}

        {/* Test String */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
            Test String
          </label>
          <textarea
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            rows={4}
            spellCheck={false}
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 font-mono text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
          />
        </div>

        {/* Highlighted Preview */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            Highlighted Matches
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/60 font-mono text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed min-h-[72px]">
            {regexResult.segments.length === 0 ? (
              <span className="text-slate-400">Enter test text above...</span>
            ) : (
              regexResult.segments.map((seg, i) =>
                seg.isMatch ? (
                  <mark
                    key={i}
                    className="rounded px-0.5 bg-emerald-400/35 dark:bg-emerald-500/35 text-slate-950 dark:text-emerald-100 ring-1 ring-emerald-500/40"
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <React.Fragment key={i}>{seg.text}</React.Fragment>
                ),
              )
            )}
          </div>
        </div>

        {/* Match List & Capture Groups */}
        {regexResult.matches.length > 0 && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {regexResult.matches.slice(0, 25).map((m, idx) => (
              <div
                key={`${m.index}-${idx}`}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="font-mono">
                  <span className="text-slate-400 mr-2">#{idx + 1}</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {m.text || "(empty)"}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                  index {m.index}–{m.end}
                  {m.groups.length > 0 && ` · groups: [${m.groups.join(", ")}]`}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section B: Cryptographic Password Generator */}
      <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm sm:text-base font-semibold">
              Password Generator
            </h2>
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
            <Shield className="w-2.5 h-2.5 text-emerald-500" />
            CSPRNG
          </span>
        </div>

        {/* Output List */}
        {!mounted ? (
          <div className="h-14 rounded-xl bg-slate-100 dark:bg-zinc-800 animate-pulse" />
        ) : (
          <div className="space-y-2">
            {passwords.map((pwd, idx) => (
              <div
                key={`${idx}-${pwd.slice(0, 6)}`}
                className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70"
              >
                <code className="flex-1 min-w-0 font-mono text-xs sm:text-sm text-slate-900 dark:text-zinc-100 break-all">
                  {pwd}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyPassword(pwd, idx)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium shrink-0 cursor-pointer"
                >
                  {copiedPwdIdx === idx ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Strength Meter */}
        {mounted && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">
                Strength
              </span>
              <span className="font-semibold">
                {primaryStrength.label} ({primaryStrength.entropyBits} bits)
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition ${
                    step <= primaryStrength.score
                      ? strengthColor.split(" ")[0]
                      : "bg-slate-200 dark:bg-zinc-800"
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Length Slider */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Length</span>
            <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
              {pwdOptions.length} chars
            </span>
          </div>
          <input
            type="range"
            min={8}
            max={64}
            value={pwdOptions.length}
            onChange={(e) =>
              updatePwdOption({ length: Number(e.target.value) })
            }
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>

        {/* Character Options */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          {(
            [
              { key: "uppercase", label: "Uppercase (A-Z)" },
              { key: "lowercase", label: "Lowercase (a-z)" },
              { key: "numbers", label: "Numbers (0-9)" },
              { key: "symbols", label: "Symbols (!@#$%)" },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2 p-2 rounded-xl border border-slate-200/70 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/40 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={pwdOptions[item.key]}
                onChange={(e) =>
                  updatePwdOption({ [item.key]: e.target.checked })
                }
                className="w-3.5 h-3.5 accent-emerald-600"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={pwdOptions.excludeAmbiguous}
            onChange={(e) =>
              updatePwdOption({ excludeAmbiguous: e.target.checked })
            }
            className="w-3.5 h-3.5 accent-emerald-600"
          />
          <span>Exclude Ambiguous Characters (0, O, l, 1, I)</span>
        </label>

        {/* Actions: Count + Regenerate */}
        <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-800 p-0.5 bg-slate-50 dark:bg-zinc-950/60 text-xs">
            {([1, 5] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setBulkCount(cnt)}
                className={`px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                  bulkCount === cnt
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
                    : "text-slate-500 dark:text-zinc-400"
                }`}
              >
                {cnt}×
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!hasAnyCharset}
            onClick={() => setRegenSeed((s) => s + 1)}
            className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Regenerate</span>
          </button>
        </div>
      </section>
    </div>
  );
}
