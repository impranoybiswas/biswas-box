"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  Cloud,
  Copy,
  Eraser,
  Loader2,
  RefreshCw,
  StickyNote,
} from "lucide-react";

type SyncStatus = "idle" | "saving" | "saved" | "refreshed" | "error";

function formatSyncTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function QuickScratchpad() {
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef(false);

  const fetchScratchpadFromServer = useCallback(async () => {
    const res = await fetch("/api/scratchpad", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load scratchpad.");
    return (await res.json()) as {
      content?: string;
      updatedAt?: string | null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchScratchpadFromServer()
      .then((data) => {
        if (!cancelled) {
          setNote(typeof data.content === "string" ? data.content : "");
          setLastUpdatedAt(data.updatedAt ?? null);
          hasLoadedRef.current = true;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSyncStatus("error");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, [fetchScratchpadFromServer]);

  const scheduleStatusReset = () => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => {
      setSyncStatus((prev) =>
        prev === "saved" || prev === "refreshed" ? "idle" : prev,
      );
    }, 2500);
  };

  const persistNote = async (content: string) => {
    setSyncStatus("saving");
    try {
      const res = await fetch("/api/scratchpad", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error("Save failed");
      const data = (await res.json()) as { updatedAt?: string | null };
      setLastUpdatedAt(data.updatedAt ?? new Date().toISOString());
      setSyncStatus("saved");
      scheduleStatusReset();
    } catch {
      setSyncStatus("error");
    }
  };

  const handleRefresh = async () => {
    if (isRefreshing || isLoading) return;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    setIsRefreshing(true);
    try {
      const data = await fetchScratchpadFromServer();
      setNote(typeof data.content === "string" ? data.content : "");
      setLastUpdatedAt(data.updatedAt ?? null);
      hasLoadedRef.current = true;
      setSyncStatus("refreshed");
      scheduleStatusReset();
    } catch {
      setSyncStatus("error");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleChange = (value: string) => {
    setNote(value);
    if (!hasLoadedRef.current) return;

    setSyncStatus("saving");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void persistNote(value);
    }, 1000);
  };

  const handleCopy = async () => {
    if (!note) return;
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleClear = () => {
    handleChange("");
  };

  const stats = useMemo(() => {
    const trimmed = note.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return { chars: note.length, words };
  }, [note]);

  const syncedTimeLabel = useMemo(
    () => formatSyncTime(lastUpdatedAt),
    [lastUpdatedAt],
  );

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col transition-all duration-200">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <StickyNote className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 leading-tight">
              Quick Scratchpad
            </h2>

            <div className="flex items-center gap-2 tabular-nums text-xs text-slate-500 dark:text-zinc-400">
              {isLoading ? (
                <span>Loading note...</span>
              ) : (
                <>
                  <span>{stats.chars} chars</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.words} words</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {syncStatus === "saving" && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Saving...</span>
            </span>
          )}
          {(syncStatus === "saved" || syncStatus === "refreshed") && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
              <Cloud className="w-3 h-3" />
              <span>{syncStatus === "refreshed" ? "Refreshed" : "Saved"}</span>
            </span>
          )}
          {syncStatus === "error" && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-lg">
              Sync error
            </span>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading || isRefreshing}
            title="Refresh note from Google Sheet"
            aria-label="Refresh note from Google Sheet"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-700 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300 disabled:opacity-45 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-emerald-600 dark:text-emerald-400" : ""}`}
            />
            <span className="hidden sm:inline">
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!note || isLoading}
            title="Copy note"
            aria-label="Copy note"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400">
                  Copied
                </span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={!note || isLoading}
            title="Clear note"
            aria-label="Clear note"
            className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 disabled:opacity-40 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Note Area */}
      {isLoading ? (
        <div className="h-48 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
      ) : (
        <div className="relative">
          <textarea
            value={note}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Jot down quick thoughts, links, numbers, or Bangla/English reminders..."
            className="min-h-47.5 w-full p-4 rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 text-sm text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all duration-200 resize-y leading-relaxed"
          />
        </div>
      )}

      {/* Footer Meta Bar */}
      <div className="mt-2.5 hidden flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
        <div className="flex items-center gap-2 tabular-nums">
          {isLoading ? (
            <span>Loading note...</span>
          ) : (
            <>
              <span>{stats.chars} chars</span>
              <span aria-hidden="true">·</span>
              <span>{stats.words} words</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {syncedTimeLabel && (
            <>
              <span>Updated {syncedTimeLabel}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
            <Cloud className="w-3 h-3" />
            Google Sheets
          </span>
        </div>
      </div>
    </section>
  );
}
