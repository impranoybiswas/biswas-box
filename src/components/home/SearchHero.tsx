"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  Globe,
  PlaySquare,
  Pin,
  Sparkles,
  Bot,
  ExternalLink,
  X,
} from "lucide-react";
import { useLocalStorageState } from "@/hooks/useClientStorage";
import { useUserPreferences } from "@/hooks/useUserPreferences";

interface SearchEngine {
  id: string;
  name: string;
  baseUrl: string;
  placeholder: string;
  accentClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SEARCH_ENGINES: SearchEngine[] = [
  {
    id: "google",
    name: "Google",
    baseUrl: "https://www.google.com/search?q=",
    placeholder: "Search Google or type a query...",
    accentClass: "text-blue-600 dark:text-blue-400",
    icon: Globe,
  },
  {
    id: "youtube",
    name: "YouTube",
    baseUrl: "https://www.youtube.com/results?search_query=",
    placeholder: "Search YouTube videos, music, tutorials...",
    accentClass: "text-red-600 dark:text-red-400",
    icon: PlaySquare,
  },
  {
    id: "pinterest",
    name: "Pinterest",
    baseUrl: "https://www.pinterest.com/search/pins/?q=",
    placeholder: "Search Pinterest ideas & visual inspiration...",
    accentClass: "text-rose-600 dark:text-rose-400",
    icon: Pin,
  },
  {
    id: "gemini",
    name: "Gemini",
    baseUrl: "https://gemini.google.com/app?q=",
    placeholder: "Ask Gemini anything...",
    accentClass: "text-indigo-600 dark:text-indigo-400",
    icon: Sparkles,
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    baseUrl: "https://chatgpt.com/?q=",
    placeholder: "Ask ChatGPT a prompt...",
    accentClass: "text-emerald-600 dark:text-emerald-400",
    icon: Bot,
  },
];

const NEWTAB_STORAGE_KEY = "biswas-box-search-newtab";

export function SearchHero() {
  const [query, setQuery] = useState("");
  const { defaultSearchEngine, setDefaultSearchEngine, isSynced } =
    useUserPreferences();
  const [openInNewTab, setOpenInNewTab] = useLocalStorageState<boolean>(
    NEWTAB_STORAGE_KEY,
    false,
  );
  const inputRef = useRef<HTMLInputElement>(null);

  const activeEngine =
    SEARCH_ENGINES.find((e) => e.id === defaultSearchEngine) ??
    SEARCH_ENGINES[0];
  const ActiveEngineIcon = activeEngine.icon;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isCtrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
      const target = e.target as HTMLElement | null;
      const isTypingInField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if (
        isCtrlK ||
        (e.key === "/" &&
          !isTypingInField &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  const handleEngineChange = (engineId: string) => {
    setDefaultSearchEngine(engineId);
    inputRef.current?.focus();
  };

  const handleToggleNewTab = () => {
    setOpenInNewTab((prev) => !prev);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }

    const url = `${activeEngine.baseUrl}${encodeURIComponent(trimmed)}`;
    if (openInNewTab) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.open(url, "_self");
    }
  };

  return (
    <section className="py-1 space-y-4">
      {/* Engine Selector Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Search Engines"
        >
          {SEARCH_ENGINES.map((engine) => {
            const Icon = engine.icon;
            const isSelected = engine.id === activeEngine.id;
            return (
              <button
                key={engine.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleEngineChange(engine.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? "bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm scale-[1.02]"
                    : "bg-white/75 dark:bg-zinc-900/70 text-slate-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isSelected ? "text-current" : engine.accentClass
                  }`}
                />
                <span>{engine.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {isSynced && (
            <span className="hidden sm:inline-block text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
              Synced default
            </span>
          )}
          <label className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-zinc-400 cursor-pointer select-none hover:text-slate-800 dark:hover:text-zinc-200 transition">
            <input
              type="checkbox"
              checked={openInNewTab}
              onChange={handleToggleNewTab}
              className="w-3.5 h-3.5 rounded accent-emerald-600 cursor-pointer"
            />
            <span className="inline-flex items-center gap-1">
              New tab
              <ExternalLink className="w-3 h-3" />
            </span>
          </label>
        </div>
      </div>

      {/* Floating Borderless Search Pill */}
      <form
        onSubmit={handleSearch}
        className="group relative flex items-center rounded-full bg-white/95 dark:bg-zinc-900/95 p-1.5 shadow-lg shadow-slate-200/60 dark:shadow-black/35 ring-1 ring-slate-200/70 dark:ring-zinc-800/80 focus-within:ring-2 focus-within:ring-emerald-500/50 focus-within:shadow-emerald-500/10 transition-all duration-200"
      >
        <div className="pl-3.5 pr-2.5 flex items-center justify-center pointer-events-none">
          <ActiveEngineIcon className={`w-5 h-5 ${activeEngine.accentClass}`} />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={activeEngine.placeholder}
          aria-label={`Search using ${activeEngine.name}`}
          autoFocus
          className="flex-1 min-w-0 h-12 bg-transparent text-sm sm:text-base text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
        />

        <div className="flex items-center gap-1">
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="submit"
            aria-label={`Search ${activeEngine.name}`}
            title={`Search ${activeEngine.name}`}
            className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all duration-200 cursor-pointer shrink-0"
          >
            <Search className="w-5 h-5" />
          </button>
        </div>
      </form>
    </section>
  );
}
