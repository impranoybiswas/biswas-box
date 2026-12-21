'use client';

import React, { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ChemicalElement } from '@/types/periodic';

const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'] as const;

interface BohrModelProps {
  element: ChemicalElement;
}

export function BohrModel({ element }: BohrModelProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [angleOffset, setAngleOffset] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setAngleOffset((prev) => (prev + dt * speed * 0.9) % (Math.PI * 200));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed]);

  const protons = element.number;
  const neutrons = Math.max(0, Math.round(element.atomicMass) - protons);
  const shellCount = Math.max(1, element.shells.length);
  const center = 140;
  const innerRadius = 32;
  const maxRadius = 124;
  const step = shellCount > 1 ? (maxRadius - innerRadius) / (shellCount - 1) : 0;

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-950 text-white p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-emerald-400">
          Bohr Atom Model ({element.symbol})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Pause orbit' : 'Play orbit'}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold hover:border-emerald-500 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </div>
      </div>

      {/* Pure SVG Solar-System Orbit */}
      <div className="flex items-center justify-center">
        <svg
          viewBox="0 0 280 280"
          className="w-56 h-56 sm:w-64 sm:h-64 select-none"
          role="img"
          aria-label={`Bohr model of ${element.nameEn}`}
        >
          <defs>
            <radialGradient id="bohr-nucleus-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.95" />
              <stop offset="65%" stopColor="#059669" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#064e3b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Concentric Orbital Rings & Orbiting Electrons */}
          {element.shells.map((electronCount, shellIdx) => {
            const r = shellCount === 1 ? 76 : innerRadius + shellIdx * step;
            const shellSpeed = (1 / (shellIdx + 1)) * 1.4;
            const direction = shellIdx % 2 === 0 ? 1 : -1;

            return (
              <g key={`shell-${shellIdx}`}>
                <circle
                  cx={center}
                  cy={center}
                  r={r}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth="1.2"
                  strokeDasharray={shellIdx % 2 === 1 ? '3 3' : undefined}
                />

                {Array.from({ length: electronCount }, (_, eIdx) => {
                  const baseAngle = (eIdx / electronCount) * Math.PI * 2;
                  const theta = baseAngle + angleOffset * shellSpeed * direction;
                  const ex = center + r * Math.cos(theta);
                  const ey = center + r * Math.sin(theta);

                  return (
                    <circle
                      key={`e-${shellIdx}-${eIdx}`}
                      cx={ex}
                      cy={ey}
                      r={3.2}
                      fill="#38bdf8"
                      stroke="#e0f2fe"
                      strokeWidth="0.8"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Central Glowing Nucleus */}
          <circle cx={center} cy={center} r={24} fill="url(#bohr-nucleus-glow)" />
          <circle
            cx={center}
            cy={center}
            r={16}
            fill="#065f46"
            stroke="#34d399"
            strokeWidth="1.5"
          />
          <text
            x={center}
            y={center - 2}
            textAnchor="middle"
            fill="#ecfdf5"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="monospace"
          >
            {protons}P
          </text>
          <text
            x={center}
            y={center + 8}
            textAnchor="middle"
            fill="#a7f3d0"
            fontSize="8.5"
            fontWeight="600"
            fontFamily="monospace"
          >
            {neutrons}N
          </text>
        </svg>
      </div>

      {/* Orbit Speed Slider */}
      <label className="flex items-center justify-between gap-3 text-[11px] text-zinc-300">
        <span>Orbit Speed ({speed.toFixed(1)}×)</span>
        <input
          type="range"
          min={0.2}
          max={3.0}
          step={0.2}
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="w-36 accent-emerald-500 cursor-pointer"
        />
      </label>

      {/* Shell Breakdown Pills */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {element.shells.map((count, idx) => (
          <span
            key={SHELL_LETTERS[idx] ?? idx}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-sky-300"
          >
            {SHELL_LETTERS[idx] ?? `S${idx + 1}`}: {count}
          </span>
        ))}
      </div>
    </div>
  );
}
