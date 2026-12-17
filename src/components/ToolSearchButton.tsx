'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, Search, X } from 'lucide-react';
import { TOOL_SEARCH_ITEMS } from '@/lib/navigation';

interface ToolSearchButtonProps {
  compact?: boolean;
}

export function ToolSearchButton({ compact = false }: ToolSearchButtonProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOL_SEARCH_ITEMS;

    return TOOL_SEARCH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q) ||
        (item.parentLabel?.toLowerCase().includes(q) ?? false) ||
        (item.keywords?.toLowerCase().includes(q) ?? false)
    );
  }, [query]);

  const safeSelectedIndex =
    filteredTools.length === 0
      ? 0
      : Math.min(selectedIndex, filteredTools.length - 1);

  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const openModal = () => {
    setQuery('');
    setSelectedIndex(0);
    setOpen(true);
  };

  const navigateToTool = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredTools.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredTools.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + filteredTools.length) % filteredTools.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredTools[safeSelectedIndex];
      if (target) {
        navigateToTool(target.href);
      }
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        title="Search tools & tabs"
        aria-label="Search tools"
        className={`inline-flex h-9 items-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:border-emerald-400/60 hover:bg-slate-50 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-100 shadow-2xs transition cursor-pointer ${
          compact ? 'w-9 justify-center p-0' : 'gap-2 px-3'
        }`}
      >
        <Search className="w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0" />
        {!compact && <span className="whitespace-nowrap">Search tools</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-xs px-4 pt-16 sm:pt-24"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Navigate to tools and tabs"
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-2.5 border-b border-slate-200/80 dark:border-zinc-800 px-4 py-3">
              <Search className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search tools or tabs (e.g. Image to SVG, Bijoy, Barcode Scan, EMI)..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear tool search"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="rounded-lg border border-slate-200 dark:border-zinc-700 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Esc
              </button>
            </div>

            {/* Filtered Tool & Tab List */}
            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
              {filteredTools.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
                  No tools matching &ldquo;{query}&rdquo;
                </div>
              ) : (
                filteredTools.map((item, idx) => {
                  const Icon = item.icon;
                  const isHighlighted = idx === safeSelectedIndex;
                  const basePath = item.href.split('?')[0];
                  const isCurrent =
                    item.kind === 'tool' &&
                    (basePath === '/'
                      ? pathname === '/'
                      : pathname === basePath || pathname.startsWith(`${basePath}/`));

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => navigateToTool(item.href)}
                      className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                        isHighlighted
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                            isHighlighted
                              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-500 dark:text-zinc-400'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold truncate">
                              {item.label}
                            </span>
                            {item.kind === 'tab' && item.parentLabel && (
                              <span className="rounded-md bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-zinc-400 shrink-0">
                                {item.parentLabel}
                              </span>
                            )}
                            {isCurrent && (
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <ArrowRight
                        className={`h-4 w-4 shrink-0 transition ${
                          isHighlighted
                            ? 'opacity-100 text-emerald-600 dark:text-emerald-400 translate-x-0.5'
                            : 'opacity-0'
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
