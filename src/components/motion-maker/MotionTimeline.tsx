'use client';

import React, { useRef, useState } from 'react';
import {
  Pause,
  Play,
  Repeat,
  SkipBack,
} from 'lucide-react';
import type { AnimatableProperty, MotionLayer } from '@/utils/motionEngine';

interface MotionTimelineProps {
  layers: MotionLayer[];
  selectedLayerId: string | null;
  currentTime: number;
  duration: number;
  fps: 24 | 30 | 60;
  isPlaying: boolean;
  loop: boolean;
  onTogglePlay: () => void;
  onJumpToStart: () => void;
  onToggleLoop: () => void;
  onSeek: (time: number) => void;
  onChangeDuration: (duration: number) => void;
  onChangeFps: (fps: 24 | 30 | 60) => void;
  onSelectLayer: (id: string) => void;
  onUpdateLayerTiming: (id: string, startTime: number, endTime: number) => void;
}

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.floor((clamped - Math.floor(clamped)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function MotionTimeline({
  layers,
  selectedLayerId,
  currentTime,
  duration,
  fps,
  isPlaying,
  loop,
  onTogglePlay,
  onJumpToStart,
  onToggleLoop,
  onSeek,
  onChangeDuration,
  onChangeFps,
  onSelectLayer,
  onUpdateLayerTiming,
}: MotionTimelineProps) {
  const rulerRef = useRef<HTMLDivElement>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [trackDrag, setTrackDrag] = useState<{
    layerId: string;
    mode: 'move' | 'trim-start' | 'trim-end';
    startClientX: number;
    origStart: number;
    origEnd: number;
  } | null>(null);

  const seekFromClientX = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(Number((ratio * duration).toFixed(2)));
  };

  const handleTrackPointerMove = (e: React.PointerEvent) => {
    if (!trackDrag) return;
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;

    const dt = ((e.clientX - trackDrag.startClientX) / rect.width) * duration;
    const minSpan = 0.25;

    if (trackDrag.mode === 'move') {
      const span = trackDrag.origEnd - trackDrag.origStart;
      const nextStart = Math.max(0, Math.min(duration - span, trackDrag.origStart + dt));
      onUpdateLayerTiming(
        trackDrag.layerId,
        Number(nextStart.toFixed(2)),
        Number((nextStart + span).toFixed(2))
      );
    } else if (trackDrag.mode === 'trim-start') {
      const nextStart = Math.max(
        0,
        Math.min(trackDrag.origEnd - minSpan, trackDrag.origStart + dt)
      );
      onUpdateLayerTiming(
        trackDrag.layerId,
        Number(nextStart.toFixed(2)),
        trackDrag.origEnd
      );
    } else {
      const nextEnd = Math.min(
        duration,
        Math.max(trackDrag.origStart + minSpan, trackDrag.origEnd + dt)
      );
      onUpdateLayerTiming(
        trackDrag.layerId,
        trackDrag.origStart,
        Number(nextEnd.toFixed(2))
      );
    }
  };

  const playheadPercent = Math.max(0, Math.min(100, (currentTime / duration) * 100));

  const ticks = Array.from({ length: Math.min(duration + 1, 31) }, (_, i) => i);

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 shadow-xs overflow-hidden">
      {/* Transport Bar */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200/80 dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onJumpToStart}
            title="Jump to Start"
            aria-label="Jump to start"
            className="p-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            title="Loop playback"
            aria-label="Loop playback"
            className={`p-2 rounded-xl border transition cursor-pointer ${
              loop
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-500 dark:text-zinc-400'
            }`}
          >
            <Repeat className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="ml-1 font-mono text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-zinc-100 tabular-nums">
            {formatTimecode(currentTime)}{' '}
            <span className="text-slate-400 dark:text-zinc-500 font-normal hidden xs:inline">
              / {formatTimecode(duration)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5">
            <span className="text-slate-500 dark:text-zinc-400">Duration:</span>
            <select
              aria-label="Project duration"
              value={duration}
              onChange={(e) => onChangeDuration(Number(e.target.value))}
              className="bg-transparent font-mono font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none cursor-pointer"
            >
              {[3, 5, 8, 10, 15, 20, 30].map((s) => (
                <option key={s} value={s}>
                  {s}s
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5">
            <span className="text-slate-500 dark:text-zinc-400">FPS:</span>
            <select
              aria-label="Frame rate"
              value={fps}
              onChange={(e) => onChangeFps(Number(e.target.value) as 24 | 30 | 60)}
              className="bg-transparent font-mono font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none cursor-pointer"
            >
              <option value={24}>24</option>
              <option value={30}>30</option>
              <option value={60}>60</option>
            </select>
          </label>
        </div>
      </div>

      {/* Time Ruler & Tracks */}
      <div
        className="p-3 space-y-2 select-none"
        onPointerMove={handleTrackPointerMove}
        onPointerUp={() => setTrackDrag(null)}
        onPointerCancel={() => setTrackDrag(null)}
      >
        {/* Scrubbing Ruler */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-20 sm:w-32 shrink-0 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Timeline
          </div>
          <div
            ref={rulerRef}
            onPointerDown={(e) => {
              setScrubbing(true);
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              seekFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (scrubbing) seekFromClientX(e.clientX);
            }}
            onPointerUp={() => setScrubbing(false)}
            onPointerCancel={() => setScrubbing(false)}
            style={{ touchAction: 'none' }}
            className="relative flex-1 h-8 rounded-lg bg-slate-100 dark:bg-zinc-950/80 border border-slate-200/80 dark:border-zinc-800 cursor-ew-resize overflow-hidden"
          >
            {/* Tick marks */}
            {ticks.map((sec) => {
              const pct = (sec / duration) * 100;
              if (duration > 15 && sec % 2 !== 0) return null;
              return (
                <div
                  key={sec}
                  style={{ left: `${pct}%` }}
                  className="absolute top-0 bottom-0 border-l border-slate-300/70 dark:border-zinc-700/70 pointer-events-none"
                >
                  <span className="ml-1 text-[9px] font-mono text-slate-400 dark:text-zinc-500">
                    {sec}s
                  </span>
                </div>
              );
            })}

            {/* Playhead */}
            <div
              style={{ left: `${playheadPercent}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-emerald-500 pointer-events-none"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] bg-emerald-500 rotate-45 -mt-1 rounded-[1px]" />
            </div>
          </div>
        </div>

        {/* Layer Tracks */}
        <div className="max-h-44 overflow-y-auto space-y-1.5">
          {layers.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-400 dark:text-zinc-500">
              Add a Text, Shape, or Image layer to animate it on the timeline.
            </div>
          ) : (
            [...layers].reverse().map((layer) => {
              const isSelected = layer.id === selectedLayerId;
              const startPct = (layer.startTime / duration) * 100;
              const widthPct = Math.max(
                3,
                ((layer.endTime - layer.startTime) / duration) * 100
              );

              // Collect unique keyframe times across transform, style, and color properties
              const kfTimes = new Set<number>();
              (Object.keys(layer.keyframes) as AnimatableProperty[]).forEach((prop) => {
                layer.keyframes[prop].forEach((kf) => kfTimes.add(kf.time));
              });
              if (layer.styleKeyframes) {
                Object.values(layer.styleKeyframes).forEach((list) => {
                  list?.forEach((kf) => kfTimes.add(kf.time));
                });
              }
              if (layer.colorKeyframes) {
                Object.values(layer.colorKeyframes).forEach((list) => {
                  list?.forEach((kf) => kfTimes.add(kf.time));
                });
              }

              return (
                <div key={layer.id} className="flex items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectLayer(layer.id)}
                    className={`w-20 sm:w-32 shrink-0 text-left truncate rounded-lg px-2 py-1.5 text-[11px] sm:text-xs font-medium transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {layer.name}
                  </button>

                  <div className="relative flex-1 h-8 rounded-lg bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800/80 overflow-hidden">
                    {/* Layer Active Bar */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectLayer(layer.id);
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                        setTrackDrag({
                          layerId: layer.id,
                          mode: 'move',
                          startClientX: e.clientX,
                          origStart: layer.startTime,
                          origEnd: layer.endTime,
                        });
                      }}
                      style={{
                        left: `${startPct}%`,
                        width: `${widthPct}%`,
                        touchAction: 'none',
                      }}
                      className={`absolute top-1 bottom-1 rounded-md border flex items-center justify-between cursor-grab active:cursor-grabbing ${
                        isSelected
                          ? 'bg-emerald-500/25 border-emerald-500/70'
                          : 'bg-slate-300/50 dark:bg-zinc-700/60 border-slate-400/50 dark:border-zinc-600'
                      }`}
                    >
                      {/* Trim Left */}
                      <span
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectLayer(layer.id);
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                          setTrackDrag({
                            layerId: layer.id,
                            mode: 'trim-start',
                            startClientX: e.clientX,
                            origStart: layer.startTime,
                            origEnd: layer.endTime,
                          });
                        }}
                        className="w-2 h-full cursor-ew-resize hover:bg-emerald-500/60 rounded-l-md"
                      />

                      {/* Trim Right */}
                      <span
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectLayer(layer.id);
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                          setTrackDrag({
                            layerId: layer.id,
                            mode: 'trim-end',
                            startClientX: e.clientX,
                            origStart: layer.startTime,
                            origEnd: layer.endTime,
                          });
                        }}
                        className="w-2 h-full cursor-ew-resize hover:bg-emerald-500/60 rounded-r-md"
                      />
                    </div>

                    {/* Keyframe Diamonds */}
                    {Array.from(kfTimes).map((t) => {
                      const pct = Math.max(0, Math.min(100, (t / duration) * 100));
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectLayer(layer.id);
                            onSeek(t);
                          }}
                          title={`Keyframe at ${t.toFixed(2)}s`}
                          style={{ left: `${pct}%` }}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-amber-400 border border-slate-900 shadow-xs hover:scale-125 transition cursor-pointer z-10"
                        />
                      );
                    })}

                    {/* Playhead Line */}
                    <div
                      style={{ left: `${playheadPercent}%` }}
                      className="absolute top-0 bottom-0 w-px bg-emerald-500/70 pointer-events-none"
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
