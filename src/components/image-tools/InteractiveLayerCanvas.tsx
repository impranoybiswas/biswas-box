'use client';

import React, { useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import type { EditorLayer } from '@/utils/imageLayerEngine';

interface InteractiveLayerCanvasProps {
  previewUrl: string | null;
  layers: EditorLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, patch: Partial<EditorLayer>) => void;
  onCommitSnapshot: () => void;
}

type DragMode = 'move' | 'resize-se' | 'resize-nw' | 'resize-ne' | 'resize-sw' | 'rotate';

interface ActiveDragState {
  mode: DragMode;
  layerId: string;
  startX: number;
  startY: number;
  origLayer: EditorLayer;
  centerPxX: number;
  centerPxY: number;
}

export function InteractiveLayerCanvas({
  previewUrl,
  layers,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onCommitSnapshot,
}: InteractiveLayerCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);

  const handlePointerDown = (
    e: React.PointerEvent,
    layer: EditorLayer,
    mode: DragMode
  ) => {
    e.stopPropagation();
    onSelectLayer(layer.id);
    if (layer.locked) return;

    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    setDragState({
      mode,
      layerId: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      origLayer: { ...layer },
      centerPxX: rect.left + layer.x * rect.width,
      centerPxY: rect.top + layer.y * rect.height,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxNorm = (e.clientX - dragState.startX) / rect.width;
    const dyNorm = (e.clientY - dragState.startY) / rect.height;
    const orig = dragState.origLayer;

    if (dragState.mode === 'move') {
      onUpdateLayer(dragState.layerId, {
        x: Math.max(0.02, Math.min(0.98, orig.x + dxNorm)),
        y: Math.max(0.02, Math.min(0.98, orig.y + dyNorm)),
      });
      return;
    }

    if (dragState.mode === 'rotate') {
      const angleRad = Math.atan2(
        e.clientY - dragState.centerPxY,
        e.clientX - dragState.centerPxX
      );
      const deg = Math.round(((angleRad * 180) / Math.PI + 90) % 360);
      const normalized = deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg;
      onUpdateLayer(dragState.layerId, { rotation: normalized });
      return;
    }

    // Corner resize
    const signX = dragState.mode.includes('e') ? 1 : -1;
    const signY = dragState.mode.includes('s') ? 1 : -1;
    const deltaW = dxNorm * signX * 2;
    const deltaH = dyNorm * signY * 2;

    if (orig.type === 'image') {
      const scaleFactor = Math.max(
        0.15,
        1 + (Math.abs(deltaW) > Math.abs(deltaH) ? deltaW : deltaH) / Math.max(orig.width, 0.05)
      );
      onUpdateLayer(dragState.layerId, {
        width: Math.max(0.04, Math.min(1.5, orig.width * scaleFactor)),
        height: Math.max(0.04, Math.min(1.5, orig.height * scaleFactor)),
      });
    } else if (orig.type === 'text') {
      const nextWidth = Math.max(0.08, Math.min(1.2, orig.width + deltaW));
      const scaleFactor = nextWidth / Math.max(orig.width, 0.05);
      onUpdateLayer(dragState.layerId, {
        width: nextWidth,
        fontSize: Math.max(12, Math.min(220, Math.round(orig.fontSize * scaleFactor))),
      });
    } else {
      onUpdateLayer(dragState.layerId, {
        width: Math.max(0.04, Math.min(1.2, orig.width + deltaW)),
        height: Math.max(0.02, Math.min(1.2, orig.height + deltaH)),
      });
    }
  };

  const handlePointerUp = () => {
    if (!dragState) return;
    setDragState(null);
    onCommitSnapshot();
  };

  if (!previewUrl) {
    return <div className="text-xs text-slate-400">Rendering preview...</div>;
  }

  return (
    <div
      ref={containerRef}
      onPointerDown={() => onSelectLayer(null)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ touchAction: 'none' }}
      className="relative inline-block max-w-full max-h-105 select-none overflow-hidden rounded-lg shadow-xs"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={previewUrl}
        alt="Interactive layer canvas preview"
        draggable={false}
        className="max-w-full max-h-105 w-auto h-auto object-contain block pointer-events-none"
      />

      {/* Interactive Layer Hitboxes & Selection Handles */}
      {layers.map((layer) => {
        if (!layer.visible) return null;
        const isSelected = layer.id === selectedLayerId;
        const boxW = Math.max(8, layer.width * 100);
        const boxH = Math.max(6, layer.height * 100);

        return (
          <div
            key={layer.id}
            onPointerDown={(e) => handlePointerDown(e, layer, 'move')}
            style={{
              left: `${layer.x * 100}%`,
              top: `${layer.y * 100}%`,
              width: `${boxW}%`,
              height: `${boxH}%`,
              transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
              touchAction: 'none',
            }}
            className={`absolute ${
              layer.locked ? 'cursor-not-allowed' : 'cursor-move'
            } ${
              isSelected
                ? 'border-2 border-dashed border-emerald-400 bg-emerald-500/5 shadow-[0_0_0_1px_rgba(15,23,42,0.45)]'
                : 'border border-transparent hover:border-white/50'
            }`}
          >
            {isSelected && !layer.locked && (
              <>
                {/* Top Rotation Handle */}
                <button
                  type="button"
                  aria-label="Rotate layer"
                  onPointerDown={(e) => handlePointerDown(e, layer, 'rotate')}
                  className="absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-emerald-500 text-white shadow flex items-center justify-center cursor-grab active:cursor-grabbing"
                >
                  <RotateCw className="w-3 h-3" />
                </button>

                {/* 4 Corner Resize Handles */}
                {(
                  [
                    { mode: 'resize-nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                    { mode: 'resize-ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                    { mode: 'resize-sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                    { mode: 'resize-se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                  ] as const
                ).map((handle) => (
                  <span
                    key={handle.mode}
                    onPointerDown={(e) => handlePointerDown(e, layer, handle.mode)}
                    className={`absolute w-3 h-3 rounded-full bg-white border-2 border-emerald-500 shadow ${handle.cls}`}
                  />
                ))}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
