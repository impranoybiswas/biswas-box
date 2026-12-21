'use client';

import React, { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import type { StoryTemplate } from '@/types/cartoon';
import { renderCartoonSceneFrame } from '@/utils/cartoonEngine';

interface CartoonThumbnailProps {
  story: StoryTemplate;
  onWatch: () => void;
}

export function CartoonThumbnail({ story, onWatch }: CartoonThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || story.scenes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scene = story.scenes[0];
    renderCartoonSceneFrame(
      ctx,
      canvas.width,
      canvas.height,
      scene,
      0.8,
      story.subtitleStyle ?? 'bubble',
      null
    );
  }, [story]);

  return (
    <div
      className="relative aspect-video w-full overflow-hidden rounded-t-2xl border-b border-slate-200/80 dark:border-zinc-800 bg-slate-900 group"
      style={{ backgroundColor: story.thumbnailBg }}
    >
      <canvas
        ref={canvasRef}
        width={480}
        height={270}
        className="w-full h-full object-cover"
      />

      <button
        type="button"
        onClick={onWatch}
        aria-label={`Watch ${story.title}`}
        className="absolute inset-0 flex items-center justify-center bg-slate-950/25 opacity-90 group-hover:opacity-100 group-hover:bg-slate-950/40 transition cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 dark:bg-zinc-900/95 text-slate-900 dark:text-zinc-100 px-3.5 py-1.5 text-xs font-bold shadow-lg group-hover:scale-105 transition-transform">
          <Play className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
          <span>Watch</span>
        </span>
      </button>

      <span className="absolute top-2.5 right-2.5 rounded-lg bg-slate-950/75 text-white px-2 py-0.5 text-[10px] font-mono font-semibold backdrop-blur-xs">
        {story.format === 'Shorts' ? '9:16' : '16:9'}
      </span>
    </div>
  );
}
