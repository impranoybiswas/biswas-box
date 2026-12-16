'use client';

import React, { useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Crosshair,
} from 'lucide-react';
import { computeAnchoredAspectCrop } from '@/utils/imageProcessor';

interface CropAnchorGridProps {
  anchorX: number;
  anchorY: number;
  onChange: (ax: number, ay: number) => void;
}

const ANCHOR_POINTS: Array<{
  label: string;
  ax: number;
  ay: number;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { label: 'Top Left', ax: 0, ay: 0, icon: ArrowUpLeft },
  { label: 'Top Center', ax: 0.5, ay: 0, icon: ArrowUp },
  { label: 'Top Right', ax: 1, ay: 0, icon: ArrowUpRight },
  { label: 'Middle Left', ax: 0, ay: 0.5, icon: ArrowLeft },
  { label: 'Center', ax: 0.5, ay: 0.5, icon: Crosshair },
  { label: 'Middle Right', ax: 1, ay: 0.5, icon: ArrowRight },
  { label: 'Bottom Left', ax: 0, ay: 1, icon: ArrowDownLeft },
  { label: 'Bottom Center', ax: 0.5, ay: 1, icon: ArrowDown },
  { label: 'Bottom Right', ax: 1, ay: 1, icon: ArrowDownRight },
];

export function describeCropAnchor(ax: number, ay: number): string {
  const match = ANCHOR_POINTS.find(
    (p) => Math.abs(p.ax - ax) < 0.08 && Math.abs(p.ay - ay) < 0.08
  );
  if (match) return match.label;
  return `X ${Math.round(ax * 100)}% · Y ${Math.round(ay * 100)}%`;
}

export function CropAnchorGrid({ anchorX, anchorY, onChange }: CropAnchorGridProps) {
  return (
    <div
      className="grid grid-cols-3 gap-1 p-1.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-950/70 w-fit"
      role="group"
      aria-label="Crop Anchor Direction"
    >
      {ANCHOR_POINTS.map((pt) => {
        const Icon = pt.icon;
        const active =
          Math.abs(anchorX - pt.ax) < 0.08 && Math.abs(anchorY - pt.ay) < 0.08;
        return (
          <button
            key={pt.label}
            type="button"
            title={pt.label}
            aria-label={`Anchor ${pt.label}`}
            aria-pressed={active}
            onClick={() => onChange(pt.ax, pt.ay)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer ${
              active
                ? 'bg-emerald-600 text-white shadow-xs scale-105'
                : 'bg-white dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
}

interface DirectionalCropPreviewProps {
  transformedCanvas: HTMLCanvasElement;
  aspectRatio: number;
  anchorX: number;
  anchorY: number;
  onAnchorChange: (ax: number, ay: number) => void;
}

export function DirectionalCropPreview({
  transformedCanvas,
  aspectRatio,
  anchorX,
  anchorY,
  onAnchorChange,
}: DirectionalCropPreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    startAx: number;
    startAy: number;
    normW: number;
    normH: number;
  } | null>(null);

  useEffect(() => {
    const target = canvasRef.current;
    if (!target || !transformedCanvas) return;
    target.width = transformedCanvas.width;
    target.height = transformedCanvas.height;
    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(transformedCanvas, 0, 0);
    }
  }, [transformedCanvas]);

  const cropRect = computeAnchoredAspectCrop(
    transformedCanvas.width,
    transformedCanvas.height,
    aspectRatio,
    anchorX,
    anchorY
  );

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;

      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      let nextAx = drag.startAx;
      let nextAy = drag.startAy;

      const slackX = 1 - drag.normW;
      const slackY = 1 - drag.normH;

      if (slackX > 0.005) {
        const dxNorm = (e.clientX - drag.startX) / rect.width;
        nextAx = Math.max(0, Math.min(1, drag.startAx + dxNorm / slackX));
      }
      if (slackY > 0.005) {
        const dyNorm = (e.clientY - drag.startY) / rect.height;
        nextAy = Math.max(0, Math.min(1, drag.startAy + dyNorm / slackY));
      }

      onAnchorChange(
        Math.round(nextAx * 100) / 100,
        Math.round(nextAy * 100) / 100
      );
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [onAnchorChange]);

  const cropPxW = Math.max(1, Math.round(cropRect.width * transformedCanvas.width));
  const cropPxH = Math.max(1, Math.round(cropRect.height * transformedCanvas.height));
  const isFullFrame = cropRect.width > 0.994 && cropRect.height > 0.994;

  return (
    <div className="flex flex-col items-center justify-center w-full select-none">
      <div
        ref={stageRef}
        className="relative inline-block max-w-full overflow-hidden rounded-xl border border-slate-300/70 dark:border-zinc-700/70 shadow-sm touch-none"
        style={{
          backgroundImage:
            'linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.16) 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        }}
      >
        <canvas
          ref={canvasRef}
          className="block max-w-full max-h-[260px] w-auto h-auto pointer-events-none"
        />

        <div
          onPointerDown={(e) => {
            if (isFullFrame) return;
            e.preventDefault();
            dragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              startAx: anchorX,
              startAy: anchorY,
              normW: cropRect.width,
              normH: cropRect.height,
            };
          }}
          style={{
            left: `${cropRect.x * 100}%`,
            top: `${cropRect.y * 100}%`,
            width: `${cropRect.width * 100}%`,
            height: `${cropRect.height * 100}%`,
            boxShadow: '0 0 0 9999px rgba(9, 9, 11, 0.58)',
          }}
          className={`absolute border-2 border-emerald-400 transition-[left,top,width,height] duration-75 ${
            isFullFrame ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-white/20" />
            <div className="border-r border-white/20" />
            <div />
          </div>

          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-zinc-950/75 text-[10px] font-mono text-white pointer-events-none">
            {cropPxW} × {cropPxH}
          </div>
        </div>
      </div>

      <p className="mt-2 text-[11px] text-slate-500 dark:text-zinc-400 text-center">
        {isFullFrame
          ? 'This image already matches the selected aspect ratio.'
          : 'Drag the highlighted crop box or use the 9-point anchor buttons to choose where to crop.'}
      </p>
    </div>
  );
}
