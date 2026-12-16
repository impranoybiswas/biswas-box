'use client';

import React from 'react';

interface ToolPageContainerProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Standard unified container width and responsive padding shared across all Biswas Box tools.
 */
export function ToolPageContainer({
  children,
  className = '',
}: ToolPageContainerProps) {
  return (
    <div
      className={`mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

interface ToolPageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

/**
 * Clean, iconless, consistent header used across every tool page.
 */
export function ToolPageHeader({
  title,
  description,
  actions,
}: ToolPageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-50">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
}

interface ToolCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Standard elevated card surface used across Biswas Box tools.
 */
export function ToolCard({ children, className = '' }: ToolCardProps) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs transition-all duration-200 ${className}`.trim()}
    >
      {children}
    </section>
  );
}

export type ToolButtonVariant = 'primary' | 'secondary' | 'danger' | 'active';

interface ToolButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ToolButtonVariant;
}

const VARIANT_CLASSES: Record<ToolButtonVariant, string> = {
  primary:
    'border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs',
  secondary:
    'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 hover:bg-slate-50 dark:hover:bg-zinc-800/80',
  danger:
    'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/30 dark:hover:text-rose-400',
  active:
    'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

/**
 * Standardized smooth, uniform-height button shared across tool bars and action cards.
 */
export function ToolButton({
  variant = 'secondary',
  className = '',
  type = 'button',
  children,
  ...props
}: ToolButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
