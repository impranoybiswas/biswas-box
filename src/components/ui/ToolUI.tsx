'use client';

import React, { useEffect, useState } from 'react';
import { Check, Info, Maximize2, Minimize2, X } from 'lucide-react';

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
      className={`mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export interface ToolGuideStep {
  title: string;
  body: string;
}

interface ToolPageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  guideSteps?: ToolGuideStep[];
}

/**
 * Clean, consistent tool header with title, Info tutorial modal, and Fullscreen toggle.
 */
export function ToolPageHeader({
  title,
  description,
  actions,
  guideSteps,
}: ToolPageHeaderProps) {
  const [showGuide, setShowGuide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      window.dispatchEvent(new CustomEvent('biswas-fullscreen-change', { detail: active }));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
        window.dispatchEvent(new CustomEvent('biswas-fullscreen-change', { detail: false }));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        window.dispatchEvent(new CustomEvent('biswas-fullscreen-change', { detail: true }));
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
        window.dispatchEvent(new CustomEvent('biswas-fullscreen-change', { detail: false }));
      }
    } catch {
      const next = !isFullscreen;
      setIsFullscreen(next);
      window.dispatchEvent(new CustomEvent('biswas-fullscreen-change', { detail: next }));
    }
  };

  return (
    <>
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <h1 className="min-w-0 flex-1 text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-50 truncate">
            {title}
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              title="Quick Guide & Info"
              aria-label="Quick Guide"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                isFullscreen
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </header>

      <ToolModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={`${title} — Quick Guide`}
        icon={<Info className="w-4 h-4" />}
      >
        <div className="space-y-2.5 text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
          {description && (
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
              <div className="font-semibold text-slate-900 dark:text-zinc-100 mb-0.5">
                Overview
              </div>
              <p>{description}</p>
            </div>
          )}

          {guideSteps && guideSteps.length > 0 ? (
            guideSteps.map((step) => (
              <div
                key={step.title}
                className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3"
              >
                <div className="font-semibold text-slate-900 dark:text-zinc-100 mb-0.5">
                  {step.title}
                </div>
                <p>{step.body}</p>
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
              <div className="font-semibold text-slate-900 dark:text-zinc-100 mb-0.5">
                Tips &amp; Privacy
              </div>
              <p>
                Runs locally in your browser. Use the <strong>Fullscreen</strong> button in the header for a distraction-free workspace, or press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-zinc-800 font-mono text-[10px]">Esc</kbd> to exit.
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </ToolModal>
    </>
  );
}

interface ToolModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  disableClose?: boolean;
  children: React.ReactNode;
}

/**
 * Shared accessible modal dialog used across Biswas Box tools.
 */
export function ToolModal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-lg',
  disableClose = false,
  children,
}: ToolModalProps) {
  useEffect(() => {
    if (!open || disableClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, disableClose, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => !disableClose && onClose()}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-2xl space-y-4`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={disableClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

/**
 * Shared floating toast notification used across Biswas Box tools.
 */
export function ToolToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-slate-900 dark:bg-zinc-800 text-white px-4 py-2.5 text-xs font-medium shadow-lg print:hidden"
    >
      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
      <span>{message}</span>
    </div>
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
      className={`rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/85 backdrop-blur-md p-4 sm:p-5 shadow-xs transition-all duration-200 ${className}`.trim()}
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
