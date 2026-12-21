'use client';

import React, { useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import {
  exportMotionVideo,
  isWebCodecsSupported,
  type MotionProject,
  type VideoExportOptions,
} from '@/utils/motionEngine';

interface MotionExportModalProps {
  open: boolean;
  project: MotionProject;
  imageCache: Map<string, HTMLImageElement>;
  onClose: () => void;
}

export function MotionExportModal({
  open,
  project,
  imageCache,
  onClose,
}: MotionExportModalProps) {
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [fps, setFps] = useState<30 | 60>(30);
  const [quality, setQuality] = useState<VideoExportOptions['quality']>('high');
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ frame: number; total: number } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedDone, setExportedDone] = useState<string | null>(null);

  if (!open) return null;

  const webCodecsAvailable = isWebCodecsSupported();

  const handleStartExport = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportedDone(null);
    setProgress({ frame: 0, total: Math.round(project.duration * fps) });

    try {
      const result = await exportMotionVideo(
        project,
        { resolution, fps, quality },
        imageCache,
        (frame, total) => setProgress({ frame, total })
      );

      const safeName =
        project.name
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-|-$/g, '') || 'biswas-motion';
      const filename = `${safeName}-${resolution}.${result.ext}`;

      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportedDone(filename);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to export video.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.frame / progress.total) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="motion-export-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="motion-export-title"
                className="text-base font-bold text-slate-900 dark:text-zinc-100"
              >
                Export Video
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                100% offline frame-by-frame browser rendering
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            aria-label="Close export modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Codec / Format Indicator */}
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3.5 py-2.5 text-xs flex items-center justify-between">
          <span className="text-slate-500 dark:text-zinc-400">Output Format</span>
          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
            {project.background.type === 'transparent'
              ? 'WebM (VP9 · Transparent Alpha)'
              : webCodecsAvailable
                ? 'MP4 (H.264 · WebCodecs)'
                : 'WebM (MediaRecorder Fallback)'}
          </span>
        </div>

        {/* Resolution */}
        <div className="space-y-1.5 text-xs">
          <span className="font-semibold text-slate-600 dark:text-zinc-300">
            Resolution
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: '720p', label: '720p (Fast)' },
                { value: '1080p', label: '1080p (Full HD)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isExporting}
                onClick={() => setResolution(opt.value)}
                className={`rounded-xl border py-2 px-3 font-semibold transition cursor-pointer ${
                  resolution === opt.value
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/50 text-slate-700 dark:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Frame Rate & Quality */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-zinc-300">
              Frame Rate
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {([30, 60] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={isExporting}
                  onClick={() => setFps(r)}
                  className={`rounded-xl border py-2 font-semibold transition cursor-pointer ${
                    fps === r
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/50 text-slate-700 dark:text-zinc-200'
                  }`}
                >
                  {r} fps
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-zinc-300">
              Bitrate / Quality
            </span>
            <select
              value={quality}
              disabled={isExporting}
              onChange={(e) =>
                setQuality(e.target.value as VideoExportOptions['quality'])
              }
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/50 px-2.5 font-semibold text-slate-800 dark:text-zinc-100 cursor-pointer"
            >
              <option value="standard">Standard</option>
              <option value="high">High</option>
              <option value="ultra">Ultra</option>
            </select>
          </div>
        </div>

        {/* Progress Bar */}
        {progress && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono text-slate-600 dark:text-zinc-300">
              <span>
                {isExporting ? 'Rendering frames...' : 'Render complete'}
              </span>
              <span>
                Frame {progress.frame} / {progress.total} ({pct}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className="h-full bg-emerald-500 transition-all duration-150"
              />
            </div>
          </div>
        )}

        {exportError && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {exportError}
          </div>
        )}

        {exportedDone && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Downloaded {exportedDone}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="rounded-xl border border-slate-200 dark:border-zinc-800 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleStartExport()}
            disabled={isExporting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Render &amp; Download</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
