"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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

export function QuickScratchpad() {
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [copied, setCopied] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef(false);

  const fetchScratchpadFromServer = useCallback(async () => {
    const res = await fetch("/api/scratchpad", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load scratchpad.");
    return (await res.json()) as {
      content?: string;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchScratchpadFromServer()
      .then((data) => {
        if (!cancelled) {
          setNote(typeof data.content === "string" ? data.content : "");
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
    }, 2200);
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

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-900/85 p-3.5 sm:p-4 shadow-xs backdrop-blur-xs">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <StickyNote className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h2 className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
            Quick Scratchpad
          </h2>

          {syncStatus === "saving" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
              <span>Saving</span>
            </span>
          )}
          {(syncStatus === "saved" || syncStatus === "refreshed") && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              <Cloud className="w-2.5 h-2.5" />
              <span>{syncStatus === "refreshed" ? "Synced" : "Saved"}</span>
            </span>
          )}
          {syncStatus === "error" && (
            <span className="inline-flex items-center text-[10px] font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full">
              Sync error
            </span>
          )}
        </div>

        {/* Minimal Icon Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading || isRefreshing}
            title="Refresh note"
            aria-label="Refresh note"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-emerald-600 dark:text-emerald-400" : ""}`}
            />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!note || isLoading}
            title="Copy note"
            aria-label="Copy note"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={!note || isLoading}
            title="Clear note"
            aria-label="Clear note"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Note Input */}
      {isLoading ? (
        <div className="h-28 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
      ) : (
        <textarea
          value={note}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Jot down quick thoughts, links, or reminders..."
          className="min-h-28 sm:min-h-32 w-full p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/50 text-xs sm:text-sm text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-950 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/70 transition-all duration-200 resize-y leading-relaxed"
        />
      )}
    </section>
  );
}
