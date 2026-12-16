'use client';

import { Moon, Sun } from 'lucide-react';
import { useDarkTheme, useMounted } from '@/hooks/useClientStorage';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const mounted = useMounted();
  const [isDark, toggleTheme] = useDarkTheme();

  if (!mounted) {
    return (
      <div
        className={`h-9 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/60 dark:bg-zinc-900/60 ${
          compact ? 'w-9' : 'w-full'
        }`}
        aria-hidden="true"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/80 shadow-2xs transition cursor-pointer ${
        compact ? 'h-9 w-9 justify-center p-0' : 'w-full justify-between px-3 py-2'
      }`}
    >
      <span className="flex items-center gap-2">
        {isDark ? (
          <Moon className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <Sun className="w-4 h-4 text-amber-500 shrink-0" />
        )}
        {!compact && <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>}
      </span>
      {!compact && (
        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
          {isDark ? 'On' : 'Off'}
        </span>
      )}
    </button>
  );
}
