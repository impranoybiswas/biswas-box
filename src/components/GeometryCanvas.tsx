"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Camera,
  Eye,
  Grid,
  Move3d,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  buildScene2D,
  buildScene3D,
  type Face3D,
  type GeometryShapeDefinition,
  type Vec3,
} from "@/utils/geometryShapes";

type CameraPreset = "isometric" | "front" | "top" | "side";

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; yaw: number; pitch: number }
> = {
  isometric: { label: "Isometric (তির্যক)", yaw: 0.65, pitch: 0.42 },
  front: { label: "Front (সামনে)", yaw: 0, pitch: 0.04 },
  top: { label: "Top (উপর)", yaw: 0, pitch: 1.48 },
  side: { label: "Side (পাশ)", yaw: Math.PI / 2, pitch: 0.04 },
};

interface GeometryCanvasProps {
  shape: GeometryShapeDefinition;
  params: Record<string, number>;
  formatNum: (n: number) => string;
  isValid: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [16, 185, 129];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function rotatePoint3D(p: Vec3, yaw: number, pitch: number): Vec3 {
  // Rotate around Y (yaw)
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = p.x * cosY + p.z * sinY;
  const z1 = -p.x * sinY + p.z * cosY;

  // Rotate around X (pitch)
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = p.y * cosP - z1 * sinP;
  const z2 = p.y * sinP + z1 * cosP;

  return { x: x1, y: y2, z: z2 };
}

function computeNormal3D(pts: Vec3[]): Vec3 {
  if (pts.length < 3) return { x: 0, y: 0, z: 1 };
  const u = {
    x: pts[1].x - pts[0].x,
    y: pts[1].y - pts[0].y,
    z: pts[1].z - pts[0].z,
  };
  const v = {
    x: pts[2].x - pts[0].x,
    y: pts[2].y - pts[0].y,
    z: pts[2].z - pts[0].z,
  };
  const nx = u.y * v.z - u.z * v.y;
  const ny = u.z * v.x - u.x * v.z;
  const nz = u.x * v.y - u.y * v.x;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

function drawPillLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  isDark: boolean,
) {
  ctx.save();
  ctx.font =
    '600 11px "Noto Sans Bengali", Poppins, ui-sans-serif, system-ui, -apple-system, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 7;
  const w = metrics.width + padX * 2;
  const h = 20;
  const rx = x - w / 2;
  const ry = y - h / 2;

  ctx.fillStyle = isDark ? "rgba(9, 9, 11, 0.86)" : "rgba(255, 255, 255, 0.92)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;

  ctx.beginPath();
  ctx.roundRect(rx, ry, w, h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isDark ? "#f4f4f5" : "#0f172a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

export function GeometryCanvas({
  shape,
  params,
  formatNum,
  isValid,
}: GeometryCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [zoom, setZoom] = useState(1.0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showDimensions, setShowDimensions] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset | null>(
    "isometric",
  );

  const cameraRef = useRef({
    yaw: CAMERA_PRESETS.isometric.yaw,
    pitch: CAMERA_PRESETS.isometric.pitch,
  });
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({ active: false, pointerId: null, lastX: 0, lastY: 0 });
  const sizeRef = useRef({ width: 560, height: 420 });

  const scene3d = useMemo(
    () =>
      shape.category === "3d"
        ? buildScene3D(shape.id, params, formatNum)
        : null,
    [shape.category, shape.id, params, formatNum],
  );

  const scene2d = useMemo(
    () =>
      shape.category === "2d"
        ? buildScene2D(shape.id, params, formatNum)
        : null,
    [shape.category, shape.id, params, formatNum],
  );

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    cameraRef.current.yaw = CAMERA_PRESETS[preset].yaw;
    cameraRef.current.pitch = CAMERA_PRESETS[preset].pitch;
    setActivePreset(preset);
    setAutoRotate(preset === "isometric");
  }, []);

  const handleResetView = () => {
    setZoom(1.0);
    applyCameraPreset("isometric");
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `biswas-box-${shape.id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  // ResizeObserver for crisp high-DPI canvas sizing
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(320, Math.min(460, Math.floor(width * 0.72)));
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      sizeRef.current = { width, height };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Main 60fps render loop
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { width, height } = sizeRef.current;
      const dpr = canvas.width / Math.max(1, width);
      const isDark = document.documentElement.classList.contains("dark");

      if (shape.category === "3d" && autoRotate && !dragRef.current.active) {
        cameraRef.current.yaw += 0.0055;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background + subtle blueprint grid
      ctx.fillStyle = isDark ? "#09090b" : "#f8fafc";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = isDark
        ? "rgba(255,255,255,0.045)"
        : "rgba(15,23,42,0.05)";
      ctx.lineWidth = 1;
      const gridStep = 28;
      for (let gx = (width / 2) % gridStep; gx < width; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = (height / 2) % gridStep; gy < height; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      const cx = width / 2;
      const cy = height / 2;

      if (shape.category === "3d" && scene3d) {
        const radius = Math.max(1, scene3d.boundingRadius);
        const baseScale = (Math.min(width, height) * 0.34) / radius;
        const scale = baseScale * zoom;
        const focal = 680;
        const { yaw, pitch } = cameraRef.current;

        const project = (p: Vec3) => {
          const rot = rotatePoint3D(p, yaw, pitch);
          const camDist = radius * 4.2 + 12;
          const depth = Math.max(1, camDist - rot.z);
          const persp = focal / (focal + depth * 12);
          return {
            sx: cx + rot.x * scale * (0.92 + persp * 0.14),
            sy: cy - rot.y * scale * (0.92 + persp * 0.14),
            z: rot.z,
          };
        };

        // Light direction vector (normalized)
        const light = { x: 0.42, y: 0.72, z: 0.55 };

        const sortedFaces: Array<{
          face: Face3D;
          avgZ: number;
          projected: Array<{ sx: number; sy: number; z: number }>;
          normal: Vec3;
        }> = scene3d.faces
          .map((face) => {
            const rotPts = face.points.map((pt) =>
              rotatePoint3D(pt, yaw, pitch),
            );
            const avgZ =
              rotPts.reduce((sum, pt) => sum + pt.z, 0) /
              Math.max(1, rotPts.length);
            const normal = computeNormal3D(rotPts);
            const projected = face.points.map(project);
            return { face, avgZ, projected, normal };
          })
          .sort((a, b) => a.avgZ - b.avgZ);

        // Draw faces
        for (const item of sortedFaces) {
          const { projected, normal, face } = item;
          if (projected.length < 3) continue;

          ctx.beginPath();
          ctx.moveTo(projected[0].sx, projected[0].sy);
          for (let i = 1; i < projected.length; i++) {
            ctx.lineTo(projected[i].sx, projected[i].sy);
          }
          ctx.closePath();

          if (!wireframe) {
            const [r, g, b] = hexToRgb(face.color);
            const dot = Math.abs(
              normal.x * light.x + normal.y * light.y + normal.z * light.z,
            );
            const shade = 0.45 + 0.52 * dot;
            ctx.fillStyle = `rgba(${Math.round(r * shade)}, ${Math.round(
              g * shade,
            )}, ${Math.round(b * shade)}, ${face.opacity ?? 0.86})`;
            ctx.fill();
            ctx.strokeStyle = isDark
              ? "rgba(255,255,255,0.22)"
              : "rgba(15,23,42,0.22)";
            ctx.lineWidth = face.strokeEdge ? 1.35 : 0.45;
            ctx.stroke();
          } else {
            ctx.strokeStyle = face.color;
            ctx.lineWidth = face.strokeEdge ? 1.5 : 0.7;
            ctx.stroke();
          }
        }

        // Draw color-coded dimension guides & dashed internal lines
        for (const guide of scene3d.guides) {
          const p1 = project(guide.from);
          const p2 = project(guide.to);

          ctx.save();
          ctx.beginPath();
          if (guide.dashed) ctx.setLineDash([5, 4]);
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.strokeStyle = guide.color;
          ctx.lineWidth = guide.width ?? 2.2;
          ctx.stroke();
          ctx.restore();

          if (showDimensions && guide.label) {
            const mx = (p1.sx + p2.sx) / 2;
            const my = (p1.sy + p2.sy) / 2;
            drawPillLabel(ctx, mx, my, guide.label, guide.color, isDark);
          }
        }

        // Draw vertex labels (O, A, B, C)
        if (showDimensions) {
          for (const v of scene3d.vertices) {
            const p = project(v.pos);
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? "#ffffff" : "#0f172a";
            ctx.fill();

            ctx.font =
              '700 12px "Noto Sans Bengali", Poppins, ui-sans-serif, system-ui, sans-serif';
            ctx.fillStyle = isDark ? "#e4e4e7" : "#1e293b";
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillText(v.text, p.sx + 9, p.sy - 6);
            ctx.restore();
          }
        }
      } else if (shape.category === "2d" && scene2d) {
        const { bounds } = scene2d;
        const spanX = Math.max(1, bounds.maxX - bounds.minX);
        const spanY = Math.max(1, bounds.maxY - bounds.minY);
        const midX = (bounds.minX + bounds.maxX) / 2;
        const midY = (bounds.minY + bounds.maxY) / 2;

        const baseScale = Math.min(
          (width * 0.62) / spanX,
          (height * 0.6) / spanY,
        );
        const scale = baseScale * zoom;

        const map2D = (pt: { x: number; y: number }) => ({
          sx: cx + (pt.x - midX) * scale,
          sy: cy - (pt.y - midY) * scale,
        });

        // Draw filled 2D shape
        if (scene2d.circle) {
          const center = map2D(scene2d.circle.center);
          const rad = scene2d.circle.radius * scale;
          ctx.beginPath();
          ctx.arc(center.sx, center.sy, rad, 0, Math.PI * 2);
          if (!wireframe) {
            ctx.fillStyle = scene2d.fillColor;
            ctx.fill();
          }
          ctx.strokeStyle = scene2d.strokeColor;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else if (scene2d.polygon && scene2d.polygon.length >= 3) {
          const pts = scene2d.polygon.map(map2D);
          ctx.beginPath();
          ctx.moveTo(pts[0].sx, pts[0].sy);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].sx, pts[i].sy);
          }
          ctx.closePath();
          if (!wireframe) {
            ctx.fillStyle = scene2d.fillColor;
            ctx.fill();
          }
          ctx.strokeStyle = scene2d.strokeColor;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }

        // Draw angle arcs
        if (showDimensions) {
          for (const arc of scene2d.angles) {
            const vp = map2D(arc.vertex);
            const rPx = Math.max(14, Math.min(36, arc.radius * scale));
            ctx.save();
            ctx.beginPath();
            ctx.arc(vp.sx, vp.sy, rPx, -arc.endAngle, -arc.startAngle, false);
            ctx.strokeStyle = arc.color;
            ctx.lineWidth = 1.8;
            ctx.stroke();

            const midAng = (arc.startAngle + arc.endAngle) / 2;
            ctx.font =
              '600 11px "Noto Sans Bengali", Poppins, ui-sans-serif, system-ui, sans-serif';
            ctx.fillStyle = arc.color;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
              arc.label,
              vp.sx + Math.cos(midAng) * (rPx + 14),
              vp.sy - Math.sin(midAng) * (rPx + 14),
            );
            ctx.restore();
          }
        }

        // Draw dimension guide lines
        for (const guide of scene2d.guides) {
          const p1 = map2D(guide.from);
          const p2 = map2D(guide.to);

          ctx.save();
          ctx.beginPath();
          if (guide.dashed) ctx.setLineDash([6, 4]);
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.strokeStyle = guide.color;
          ctx.lineWidth = guide.width ?? 2.2;
          ctx.stroke();
          ctx.restore();

          if (showDimensions && guide.label) {
            const mx = (p1.sx + p2.sx) / 2;
            const my = (p1.sy + p2.sy) / 2;
            drawPillLabel(ctx, mx, my, guide.label, guide.color, isDark);
          }
        }

        // Draw 2D vertex dots & labels
        if (showDimensions) {
          for (const v of scene2d.vertices) {
            const p = map2D(v.pos);
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, 4, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? "#ffffff" : "#0f172a";
            ctx.fill();

            ctx.font =
              '700 12px "Noto Sans Bengali", Poppins, ui-sans-serif, system-ui, sans-serif';
            ctx.fillStyle = isDark ? "#e4e4e7" : "#0f172a";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
              v.text,
              p.sx + (v.offsetX ?? 0),
              p.sy + (v.offsetY ?? 0),
            );
            ctx.restore();
          }
        }
      }

      // Invalid Geometry Watermark Banner
      if (!isValid) {
        drawPillLabel(
          ctx,
          cx,
          28,
          "Invalid Dimensions (অবৈধ মাপ) — Preview Normalized",
          "#f43f5e",
          isDark,
        );
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    shape.category,
    scene3d,
    scene2d,
    zoom,
    autoRotate,
    showDimensions,
    wireframe,
    isValid,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (shape.category !== "3d") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
    };
    setActivePreset(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || shape.category !== "3d") return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;

    cameraRef.current.yaw += dx * 0.01;
    cameraRef.current.pitch = Math.max(
      -1.52,
      Math.min(1.52, cameraRef.current.pitch + dy * 0.01),
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((prev) =>
      Number(Math.max(0.5, Math.min(2.0, prev + delta)).toFixed(2)),
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs space-y-3.5">
      {/* Canvas Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300">
          <Move3d className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>
            {shape.category === "3d"
              ? "Drag to Rotate · Scroll to Zoom (ঘোরাতে ড্র্যাগ করুন)"
              : "Interactive 2D Diagram (দ্বিমাত্রিক চিত্র)"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {shape.category === "3d" && (
            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                autoRotate
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              }`}
            >
              {autoRotate ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>Auto-Rotate (ঘূর্ণন)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowDimensions((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 cursor-pointer ${
              showDimensions
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Labels (মাপের চিহ্ন)</span>
          </button>

          <button
            type="button"
            onClick={() => setWireframe((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 cursor-pointer ${
              wireframe
                ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>{wireframe ? "Wireframe (তারজালি)" : "Solid (নিরেট)"}</span>
          </button>
        </div>
      </div>

      {/* High-DPI Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`block w-full touch-none ${
            shape.category === "3d"
              ? "cursor-grab active:cursor-grabbing"
              : "cursor-default"
          }`}
        />
      </div>

      {/* Bottom Camera Presets, Zoom & PNG Export */}
      <div className="flex flex-col gap-2.5 pt-0.5">
        {shape.category === "3d" ? (
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
            {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map(
              (presetKey) => {
                const active = activePreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => applyCameraPreset(presetKey)}
                    className={`inline-flex h-9 items-center justify-center rounded-xl border px-2.5 text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                      active
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                        : "border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-600 dark:text-zinc-300 hover:border-emerald-400"
                    }`}
                  >
                    {CAMERA_PRESETS[presetKey].label}
                  </button>
                );
              },
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-3 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Zoom (রিসেট জুম)
          </button>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {/* Zoom Controls */}
          <div className="flex h-9 items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 px-3 sm:justify-start">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Number(Math.max(0.5, z - 0.1).toFixed(2)))
              }
              aria-label="Zoom out"
              className="text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={zoom}
              aria-label="Zoom slider"
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 sm:w-28 accent-emerald-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Number(Math.min(2.0, z + 0.1).toFixed(2)))
              }
              aria-label="Zoom in"
              className="text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-9.5 text-right text-[11px] font-semibold tabular-nums text-slate-600 dark:text-zinc-300">
              {zoom.toFixed(1)}×
            </span>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-all duration-200 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Download Diagram (PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
