'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Pin, Settings2 } from 'lucide-react';
import { NAV_ITEMS } from '@/lib/navigation';
import { useUserPreferences } from '@/hooks/useUserPreferences';

export function PinnedToolsBar() {
  const { pinnedTools, togglePinnedTool, isLoading } = useUserPreferences();
  const [editingPins, setEditingPins] = useState(false);

  const availableTools = NAV_ITEMS.filter((item) => item.href !== '/');
  const pinnedItems = availableTools.filter((item) => pinnedTools.includes(item.id));

  if (isLoading) {
    return (
      <div className="h-14 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 animate-pulse" />
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 px-4 py-3.5 sm:px-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300">
          <Pin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Pinned Tools</span>
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">
            ({pinnedItems.length})
          </span>
        </div>

        <button
          type="button"
          onClick={() => setEditingPins((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 text-[11px] font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <Settings2 className="w-3 h-3" />
          <span>{editingPins ? 'Done' : 'Customize'}</span>
        </button>
      </div>

      {editingPins ? (
        <div className="flex flex-wrap gap-1.5">
          {availableTools.map((tool) => {
            const Icon = tool.icon;
            const pinned = pinnedTools.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => togglePinnedTool(tool.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  pinned
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-zinc-950/50 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>
      ) : pinnedItems.length === 0 ? (
        <p className="text-xs text-slate-400 dark:text-zinc-500">
          No pinned tools yet. Click <strong>Customize</strong> to pin your favorite utilities across devices.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {pinnedItems.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.id}
                href={tool.href}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500/40 hover:text-emerald-700 dark:hover:text-emerald-300 transition"
              >
                <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{tool.label}</span>
                <ArrowUpRight className="w-3 h-3 opacity-50" />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
