'use client';

import React, { useEffect, useRef } from 'react';
import type { NormalizedCropRect } from '@/utils/imageProcessor';

type DragHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

interface InteractiveCropperProps {
  transformedCanvas: HTMLCanvasElement | null;
  crop: NormalizedCropRect;
  aspectRatio: number | null; // null = free
  onChange: (nextCrop: NormalizedCropRect) => void;
}

const MIN_SIZE = 0.05;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function InteractiveCropper({
  transformedCanvas,
  crop,
  aspectRatio,
  onChange,
}: InteractiveCropperProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasDisplayRef = useRef<HTMLCanvasElement>(null);

  const dragStateRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    startCrop: NormalizedCropRect;
  } | null>(null);

  const imgW = transformedCanvas?.width ?? 1;
  const imgH = transformedCanvas?.height ?? 1;

  // Draw the transformedCanvas onto the visible canvas inside the cropper
  useEffect(() => {
    const target = canvasDisplayRef.current;
    if (!target || !transformedCanvas) return;
    target.width = transformedCanvas.width;
    target.height = transformedCanvas.height;
    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(transformedCanvas, 0, 0);
    }
  }, [transformedCanvas]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;

      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dx = (e.clientX - drag.startX) / rect.width;
      const dy = (e.clientY - drag.startY) / rect.height;
      const s = drag.startCrop;

      if (drag.handle === 'move') {
        const nextX = clamp(s.x + dx, 0, 1 - s.width);
        const nextY = clamp(s.y + dy, 0, 1 - s.height);
        onChange({ ...s, x: nextX, y: nextY });
        return;
      }

      const normRatio = aspectRatio ? (aspectRatio * imgH) / imgW : null;

      let left = s.x;
      let right = s.x + s.width;
      let top = s.y;
      let bottom = s.y + s.height;

      if (!normRatio) {
        // Free crop
        if (drag.handle.includes('w')) left = clamp(s.x + dx, 0, right - MIN_SIZE);
        if (drag.handle.includes('e')) right = clamp(s.x + s.width + dx, left + MIN_SIZE, 1);
        if (drag.handle.includes('n')) top = clamp(s.y + dy, 0, bottom - MIN_SIZE);
        if (drag.handle.includes('s')) bottom = clamp(s.y + s.height + dy, top + MIN_SIZE, 1);

        onChange({
          x: left,
          y: top,
          width: right - left,
          height: bottom - top,
        });
        return;
      }

      // Aspect-locked resize: h_norm = w_norm / normRatio
      const minW = Math.max(MIN_SIZE, MIN_SIZE * normRatio);

      if (drag.handle === 'se' || drag.handle === 'e' || drag.handle === 's') {
        const maxW = Math.min(1 - left, (1 - top) * normRatio);
        const desiredW =
          drag.handle === 's' ? (s.height + dy) * normRatio : s.width + dx;
        const w = clamp(desiredW, Math.min(minW, maxW), maxW);
        const h = w / normRatio;
        onChange({ x: left, y: top, width: w, height: h });
        return;
      }

      if (drag.handle === 'nw' || drag.handle === 'n' || drag.handle === 'w') {
        const maxW = Math.min(right, bottom * normRatio);
        const desiredW =
          drag.handle === 'n' ? (s.height - dy) * normRatio : s.width - dx;
        const w = clamp(desiredW, Math.min(minW, maxW), maxW);
        const h = w / normRatio;
        onChange({ x: right - w, y: bottom - h, width: w, height: h });
        return;
      }

      if (drag.handle === 'ne') {
        const maxW = Math.min(1 - left, bottom * normRatio);
        const desiredW = s.width + dx;
        const w = clamp(desiredW, Math.min(minW, maxW), maxW);
        const h = w / normRatio;
        onChange({ x: left, y: bottom - h, width: w, height: h });
        return;
      }

      if (drag.handle === 'sw') {
        const maxW = Math.min(right, (1 - top) * normRatio);
        const desiredW = s.width - dx;
        const w = clamp(desiredW, Math.min(minW, maxW), maxW);
        const h = w / normRatio;
        onChange({ x: right - w, y: top, width: w, height: h });
      }
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [aspectRatio, imgH, imgW, onChange]);

  const startDrag = (handle: DragHandle, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragStateRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const cropPxW = Math.max(1, Math.round(crop.width * imgW));
  const cropPxH = Math.max(1, Math.round(crop.height * imgH));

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
          ref={canvasDisplayRef}
          className="block max-w-full max-h-[420px] w-auto h-auto pointer-events-none"
        />

        {/* Interactive Crop Overlay Box */}
        <div
          onPointerDown={(e) => startDrag('move', e)}
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.width * 100}%`,
            height: `${crop.height * 100}%`,
            boxShadow: '0 0 0 9999px rgba(9, 9, 11, 0.55)',
          }}
          className="absolute border-2 border-emerald-400 cursor-move"
        >
          {/* Rule-of-thirds guides */}
          <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-r border-white/25" />
            <div className="border-r border-white/25" />
            <div />
          </div>

          {/* Crop Dimension Pill */}
          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-zinc-950/75 text-[10px] font-mono text-white pointer-events-none">
            {cropPxW} × {cropPxH}
          </div>

          {/* Corner Handles */}
          <button
            type="button"
            aria-label="Resize top-left crop corner"
            onPointerDown={(e) => startDrag('nw', e)}
            className="absolute -top-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-emerald-500 shadow cursor-nwse-resize"
          />
          <button
            type="button"
            aria-label="Resize top-right crop corner"
            onPointerDown={(e) => startDrag('ne', e)}
            className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-emerald-500 shadow cursor-nesw-resize"
          />
          <button
            type="button"
            aria-label="Resize bottom-left crop corner"
            onPointerDown={(e) => startDrag('sw', e)}
            className="absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-emerald-500 shadow cursor-nesw-resize"
          />
          <button
            type="button"
            aria-label="Resize bottom-right crop corner"
            onPointerDown={(e) => startDrag('se', e)}
            className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-emerald-500 shadow cursor-nwse-resize"
          />

          {/* Edge Handles */}
          <button
            type="button"
            aria-label="Resize top crop edge"
            onPointerDown={(e) => startDrag('n', e)}
            className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-6 h-3 rounded-full bg-white border border-emerald-500 shadow cursor-ns-resize"
          />
          <button
            type="button"
            aria-label="Resize bottom crop edge"
            onPointerDown={(e) => startDrag('s', e)}
            className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-6 h-3 rounded-full bg-white border border-emerald-500 shadow cursor-ns-resize"
          />
          <button
            type="button"
            aria-label="Resize left crop edge"
            onPointerDown={(e) => startDrag('w', e)}
            className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-6 rounded-full bg-white border border-emerald-500 shadow cursor-ew-resize"
          />
          <button
            type="button"
            aria-label="Resize right crop edge"
            onPointerDown={(e) => startDrag('e', e)}
            className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-6 rounded-full bg-white border border-emerald-500 shadow cursor-ew-resize"
          />
        </div>
      </div>
    </div>
  );
}
