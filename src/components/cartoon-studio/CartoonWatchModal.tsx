'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Sparkles, X } from 'lucide-react';
import type { StoryTemplate } from '@/types/cartoon';
import {
  getStoryDimensions,
  getTotalStoryDuration,
  renderStoryFrameAtTime,
} from '@/utils/cartoonEngine';

interface CartoonWatchModalProps {
  story: StoryTemplate | null;
  onClose: () => void;
  onUseStory: (story: StoryTemplate) => void;
}

export function CartoonWatchModal({
  story,
  onClose,
  onUseStory,
}: CartoonWatchModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);

  const totalDuration = story ? getTotalStoryDuration(story) : 1;

  useEffect(() => {
    if (!story || !isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        return next >= totalDuration ? 0 : next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [story, isPlaying, totalDuration]);

  useEffect(() => {
    if (!story) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dims = getStoryDimensions(story.format, '720p');
    const scale = Math.min(640 / dims.width, 480 / dims.height);
    const w = Math.round(dims.width * scale);
    const h = Math.round(dims.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderStoryFrameAtTime(
      ctx,
      w,
      h,
      story,
      currentTime,
      story.subtitleStyle ?? 'bubble',
      null
    );
  }, [story, currentTime]);

  if (!story) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 truncate">
              {story.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {story.language} · {story.genre} · {story.scenes.length} scenes ({totalDuration.toFixed(1)}s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-center rounded-xl bg-slate-950 p-3 max-h-96 overflow-hidden">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-88 w-auto h-auto rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
              {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
            </span>
          </div>

          <button
            type="button"
            onClick={() => onUseStory(story)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Use this story</span>
          </button>
        </div>
      </div>
    </div>
  );
}
