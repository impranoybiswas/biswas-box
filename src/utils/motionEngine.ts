/**
 * 100% client-side Motion Graphics & Keyframe Engine:
 * - Keyframe interpolation & easing curves
 * - One-click In/Out animation presets for Text & Shapes
 * - High-DPI HTML5 Canvas frame renderer
 * - Frame-by-frame WebCodecs H.264 + mp4-muxer MP4 export with MediaRecorder WebM fallback
 */

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export type AspectRatioPreset = '9:16' | '16:9' | '1:1' | '4:5';

export const ASPECT_RATIOS: Record<
  AspectRatioPreset,
  { label: string; tag: string; w1080: number; h1080: number; w720: number; h720: number }
> = {
  '9:16': { label: '9:16', tag: 'Reels / Shorts', w1080: 1080, h1080: 1920, w720: 720, h720: 1280 },
  '16:9': { label: '16:9', tag: 'YouTube', w1080: 1920, h1080: 1080, w720: 1280, h720: 720 },
  '1:1': { label: '1:1', tag: 'Square', w1080: 1080, h1080: 1080, w720: 720, h720: 720 },
  '4:5': { label: '4:5', tag: 'Portrait', w1080: 1080, h1080: 1350, w720: 720, h720: 900 },
};

export type MotionFontFamily =
  | 'Noto Sans Bengali'
  | 'Hind Siliguri'
  | 'Inter'
  | 'Playfair Display'
  | 'Space Grotesk'
  | 'monospace';

export const MOTION_FONTS: Array<{ value: MotionFontFamily; label: string }> = [
  { value: 'Noto Sans Bengali', label: 'Noto Sans Bengali (বাংলা)' },
  { value: 'Hind Siliguri', label: 'Hind Siliguri (বাংলা)' },
  { value: 'Inter', label: 'Inter' },
  { value: 'Playfair Display', label: 'Playfair Display' },
  { value: 'Space Grotesk', label: 'Space Grotesk' },
  { value: 'monospace', label: 'Monospace' },
];

export type EasingType =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'bounce'
  | 'elastic';

export const EASING_OPTIONS: Array<{ value: EasingType; label: string }> = [
  { value: 'linear', label: 'Linear' },
  { value: 'ease-in', label: 'Ease In' },
  { value: 'ease-out', label: 'Ease Out' },
  { value: 'ease-in-out', label: 'Ease In-Out' },
  { value: 'bounce', label: 'Bounce' },
  { value: 'elastic', label: 'Elastic / Overshoot' },
];

export type AnimatableProperty = 'x' | 'y' | 'scale' | 'rotation' | 'opacity';

export type AnimatableStyleProperty =
  | 'fontSize'
  | 'letterSpacing'
  | 'width'
  | 'height'
  | 'cornerRadius'
  | 'strokeWidth';

export type AnimatableColorProperty = 'color' | 'fillColor' | 'strokeColor';

export interface Keyframe {
  id: string;
  time: number; // seconds
  value: number;
  easing: EasingType;
}

export interface ColorKeyframe {
  id: string;
  time: number; // seconds
  value: string; // #rrggbb
  easing: EasingType;
}

export type TextInPreset =
  | 'none'
  | 'fade-in'
  | 'typewriter'
  | 'slide-up'
  | 'slide-left'
  | 'pop-bounce'
  | 'zoom-in'
  | 'track-spread';

export type ShapeInPreset =
  | 'none'
  | 'fade'
  | 'scale-pop'
  | 'spin'
  | 'slide-in'
  | 'pulse';

export type ExitPreset = 'none' | 'fade-out' | 'slide-down' | 'zoom-out';

export const TEXT_IN_PRESETS: Array<{ value: TextInPreset; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade-in', label: 'Fade In' },
  { value: 'typewriter', label: 'Typewriter' },
  { value: 'slide-up', label: 'Slide Up' },
  { value: 'slide-left', label: 'Slide Left' },
  { value: 'pop-bounce', label: 'Pop / Bounce' },
  { value: 'zoom-in', label: 'Zoom In' },
  { value: 'track-spread', label: 'Track / Spread' },
];

export const SHAPE_IN_PRESETS: Array<{ value: ShapeInPreset; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade' },
  { value: 'scale-pop', label: 'Scale Pop' },
  { value: 'spin', label: 'Spin' },
  { value: 'slide-in', label: 'Slide In' },
  { value: 'pulse', label: 'Pulse' },
];

export const EXIT_PRESETS: Array<{ value: ExitPreset; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade-out', label: 'Fade Out' },
  { value: 'slide-down', label: 'Slide Down' },
  { value: 'zoom-out', label: 'Zoom Out' },
];

export interface MotionLayerBase {
  id: string;
  type: 'text' | 'shape' | 'image';
  name: string;
  visible: boolean;
  locked: boolean;
  startTime: number;
  endTime: number;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  scale: number; // 0.1..5
  rotation: number; // -360..360
  opacity: number; // 0..100
  keyframes: Record<AnimatableProperty, Keyframe[]>;
  styleKeyframes?: Partial<Record<AnimatableStyleProperty, Keyframe[]>>;
  colorKeyframes?: Partial<Record<AnimatableColorProperty, ColorKeyframe[]>>;
  inDuration: number; // 0.3..2.0
  outPreset: ExitPreset;
  outDuration: number; // 0.3..2.0
}

export interface TextMotionLayer extends MotionLayerBase {
  type: 'text';
  text: string;
  fontFamily: MotionFontFamily;
  fontSize: number; // px at 1080 reference width
  fontWeight: 'normal' | 'bold';
  color: string;
  strokeWidth: number;
  strokeColor: string;
  hasShadow: boolean;
  letterSpacing: number;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
  inPreset: TextInPreset;
}

export type MotionShapeKind =
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'line'
  | 'arrow';

export interface ShapeMotionLayer extends MotionLayerBase {
  type: 'shape';
  shape: MotionShapeKind;
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
  inPreset: ShapeInPreset;
}

export interface ImageMotionLayer extends MotionLayerBase {
  type: 'image';
  imageUrl: string;
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  inPreset: ShapeInPreset;
}

export type MotionLayer = TextMotionLayer | ShapeMotionLayer | ImageMotionLayer;

export interface GradientPreset {
  id: string;
  label: string;
  type: 'linear' | 'radial';
  stops: [string, string];
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  { id: 'emerald-night', label: 'Emerald Night', type: 'linear', stops: ['#064e3b', '#09090b'] },
  { id: 'midnight-sky', label: 'Midnight Sky', type: 'linear', stops: ['#0f172a', '#1e1b4b'] },
  { id: 'sunset-glow', label: 'Sunset Glow', type: 'linear', stops: ['#be123c', '#f59e0b'] },
  { id: 'ocean-pulse', label: 'Ocean Pulse', type: 'radial', stops: ['#0ea5e9', '#0f172a'] },
  { id: 'clean-paper', label: 'Clean Paper', type: 'linear', stops: ['#f8fafc', '#e2e8f0'] },
];

export interface BackgroundConfig {
  type: 'solid' | 'gradient' | 'image' | 'transparent';
  color: string;
  gradientId: string;
  imageUrl: string | null;
}

export interface MotionProject {
  id: string;
  name: string;
  aspectRatio: AspectRatioPreset;
  duration: number; // 3..30 seconds
  fps: 24 | 30 | 60;
  background: BackgroundConfig;
  layers: MotionLayer[];
}

export function createEmptyKeyframes(): Record<AnimatableProperty, Keyframe[]> {
  return {
    x: [],
    y: [],
    scale: [],
    rotation: [],
    opacity: [],
  };
}

export function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) {
        const y = x - 1.5 / d1;
        return n1 * y * y + 0.75;
      }
      if (x < 2.5 / d1) {
        const y = x - 2.25 / d1;
        return n1 * y * y + 0.9375;
      }
      const y = x - 2.625 / d1;
      return n1 * y * y + 0.984375;
    }
    case 'elastic': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'linear':
    default:
      return x;
  }
}

export function interpolateProperty(
  baseValue: number,
  keyframes: Keyframe[],
  time: number
): number {
  if (!keyframes || keyframes.length === 0) return baseValue;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return sorted[0].value;
  if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const k1 = sorted[i];
    const k2 = sorted[i + 1];
    if (time >= k1.time && time <= k2.time) {
      const span = Math.max(0.0001, k2.time - k1.time);
      const rawT = (time - k1.time) / span;
      const eased = applyEasing(rawT, k2.easing);
      return k1.value + (k2.value - k1.value) * eased;
    }
  }
  return baseValue;
}

export function interpolateColor(
  baseHex: string,
  keyframes: ColorKeyframe[] | undefined,
  time: number
): string {
  if (!keyframes || keyframes.length === 0) return baseHex;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return sorted[0].value;
  if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;

  const parseHex = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '').padEnd(6, '0');
    const num = parseInt(clean.slice(0, 6), 16);
    if (Number.isNaN(num)) return [255, 255, 255];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const k1 = sorted[i];
    const k2 = sorted[i + 1];
    if (time >= k1.time && time <= k2.time) {
      const span = Math.max(0.0001, k2.time - k1.time);
      const eased = applyEasing((time - k1.time) / span, k2.easing);
      const [r1, g1, b1] = parseHex(k1.value);
      const [r2, g2, b2] = parseHex(k2.value);
      const toH = (v: number) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, '0');
      return `#${toH(r1 + (r2 - r1) * eased)}${toH(g1 + (g2 - g1) * eased)}${toH(b1 + (b2 - b1) * eased)}`;
    }
  }
  return baseHex;
}

export interface EvaluatedLayerState {
  active: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  charProgress: number;
  letterSpacingBoost: number;
  fontSize: number;
  letterSpacing: number;
  width: number;
  height: number;
  cornerRadius: number;
  strokeWidth: number;
  color: string;
  fillColor: string;
  strokeColor: string;
}

export function evaluateLayerAtTime(
  layer: MotionLayer,
  time: number
): EvaluatedLayerState {
  const sk = layer.styleKeyframes;
  const ck = layer.colorKeyframes;

  const baseFontSize = layer.type === 'text' ? layer.fontSize : 64;
  const baseLetterSpacing = layer.type === 'text' ? layer.letterSpacing : 0;
  const baseWidth = layer.type === 'text' ? 0.5 : layer.width;
  const baseHeight = layer.type === 'text' ? 0.2 : layer.height;
  const baseCornerRadius = layer.type === 'shape' ? layer.cornerRadius : 0;
  const baseStrokeWidth = layer.type === 'image' ? 0 : layer.strokeWidth;
  const baseColor = layer.type === 'text' ? layer.color : '#ffffff';
  const baseFillColor = layer.type === 'shape' ? layer.fillColor : '#10b981';
  const baseStrokeColor = layer.type === 'image' ? '#000000' : layer.strokeColor;

  if (!layer.visible || time < layer.startTime || time > layer.endTime) {
    return {
      active: false,
      x: layer.x,
      y: layer.y,
      scale: layer.scale,
      rotation: layer.rotation,
      opacity: 0,
      charProgress: 1,
      letterSpacingBoost: 0,
      fontSize: baseFontSize,
      letterSpacing: baseLetterSpacing,
      width: baseWidth,
      height: baseHeight,
      cornerRadius: baseCornerRadius,
      strokeWidth: baseStrokeWidth,
      color: baseColor,
      fillColor: baseFillColor,
      strokeColor: baseStrokeColor,
    };
  }

  let x = interpolateProperty(layer.x, layer.keyframes.x, time);
  let y = interpolateProperty(layer.y, layer.keyframes.y, time);
  let scale = interpolateProperty(layer.scale, layer.keyframes.scale, time);
  let rotation = interpolateProperty(layer.rotation, layer.keyframes.rotation, time);
  let opacity = interpolateProperty(layer.opacity, layer.keyframes.opacity, time);
  const fontSize = interpolateProperty(baseFontSize, sk?.fontSize ?? [], time);
  const letterSpacing = interpolateProperty(
    baseLetterSpacing,
    sk?.letterSpacing ?? [],
    time
  );
  const width = interpolateProperty(baseWidth, sk?.width ?? [], time);
  const height = interpolateProperty(baseHeight, sk?.height ?? [], time);
  const cornerRadius = interpolateProperty(
    baseCornerRadius,
    sk?.cornerRadius ?? [],
    time
  );
  const strokeWidth = interpolateProperty(baseStrokeWidth, sk?.strokeWidth ?? [], time);
  const color = interpolateColor(baseColor, ck?.color, time);
  const fillColor = interpolateColor(baseFillColor, ck?.fillColor, time);
  const strokeColor = interpolateColor(baseStrokeColor, ck?.strokeColor, time);
  let charProgress = 1;
  let letterSpacingBoost = 0;

  const elapsed = time - layer.startTime;
  const remaining = layer.endTime - time;

  // Apply In Preset
  if (layer.inPreset !== 'none' && elapsed < layer.inDuration) {
    const t = Math.max(0, Math.min(1, elapsed / Math.max(0.05, layer.inDuration)));
    if (layer.type === 'text') {
      switch (layer.inPreset) {
        case 'fade-in':
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'typewriter':
          charProgress = t;
          break;
        case 'slide-up':
          y += (1 - applyEasing(t, 'ease-out')) * 0.14;
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'slide-left':
          x += (1 - applyEasing(t, 'ease-out')) * 0.22;
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'pop-bounce':
          scale *= 0.2 + 0.8 * applyEasing(t, 'bounce');
          opacity *= Math.min(1, t * 2.5);
          break;
        case 'zoom-in':
          scale *= 0.4 + 0.6 * applyEasing(t, 'ease-out');
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'track-spread':
          letterSpacingBoost = (1 - applyEasing(t, 'ease-out')) * 26;
          opacity *= applyEasing(t, 'ease-out');
          break;
      }
    } else {
      switch (layer.inPreset) {
        case 'fade':
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'scale-pop':
          scale *= 0.15 + 0.85 * applyEasing(t, 'elastic');
          opacity *= Math.min(1, t * 3);
          break;
        case 'spin':
          rotation -= (1 - applyEasing(t, 'ease-out')) * 180;
          scale *= 0.4 + 0.6 * applyEasing(t, 'ease-out');
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'slide-in':
          x -= (1 - applyEasing(t, 'ease-out')) * 0.25;
          opacity *= applyEasing(t, 'ease-out');
          break;
        case 'pulse':
          scale *= 1 + Math.sin(t * Math.PI * 3) * 0.12 * (1 - t);
          break;
      }
    }
  }

  // Apply Out Preset
  if (layer.outPreset !== 'none' && remaining < layer.outDuration) {
    const t = Math.max(0, Math.min(1, remaining / Math.max(0.05, layer.outDuration)));
    const eased = applyEasing(t, 'ease-in');
    switch (layer.outPreset) {
      case 'fade-out':
        opacity *= eased;
        break;
      case 'slide-down':
        y += (1 - eased) * 0.14;
        opacity *= eased;
        break;
      case 'zoom-out':
        scale *= 0.4 + 0.6 * eased;
        opacity *= eased;
        break;
    }
  }

  return {
    active: true,
    x,
    y,
    scale: Math.max(0.01, scale),
    rotation,
    opacity: Math.max(0, Math.min(100, opacity)),
    charProgress,
    letterSpacingBoost,
    fontSize: Math.max(8, fontSize),
    letterSpacing,
    width: Math.max(0.02, width),
    height: Math.max(0.01, height),
    cornerRadius: Math.max(0, cornerRadius),
    strokeWidth: Math.max(0, strokeWidth),
    color,
    fillColor,
    strokeColor,
  };
}

function resolveFontCss(family: MotionFontFamily): string {
  switch (family) {
    case 'Noto Sans Bengali':
      return '"Noto Sans Bengali", sans-serif';
    case 'Hind Siliguri':
      return '"Hind Siliguri", "Noto Sans Bengali", sans-serif';
    case 'Inter':
      return 'Inter, system-ui, sans-serif';
    case 'Playfair Display':
      return '"Playfair Display", Georgia, serif';
    case 'Space Grotesk':
      return '"Space Grotesk", system-ui, sans-serif';
    case 'monospace':
      return 'ui-monospace, SFMono-Regular, Menlo, monospace';
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function renderMotionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: MotionProject,
  time: number,
  imageCache: Map<string, HTMLImageElement>,
  selectedLayerId?: string | null
) {
  // 1. Background
  const bg = project.background;
  if (bg.type === 'transparent') {
    ctx.clearRect(0, 0, width, height);
  } else if (bg.type === 'gradient') {
    const preset =
      GRADIENT_PRESETS.find((g) => g.id === bg.gradientId) ?? GRADIENT_PRESETS[0];
    const grad =
      preset.type === 'radial'
        ? ctx.createRadialGradient(
            width / 2,
            height / 2,
            width * 0.05,
            width / 2,
            height / 2,
            Math.hypot(width, height) * 0.55
          )
        : ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, preset.stops[0]);
    grad.addColorStop(1, preset.stops[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bg.type === 'image' && bg.imageUrl && imageCache.has(bg.imageUrl)) {
    const img = imageCache.get(bg.imageUrl)!;
    const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const canvasAspect = width / height;
    let dw = width;
    let dh = height;
    let dx = 0;
    let dy = 0;
    if (imgAspect > canvasAspect) {
      dw = height * imgAspect;
      dx = (width - dw) / 2;
    } else {
      dh = width / imgAspect;
      dy = (height - dh) / 2;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = bg.color || '#09090b';
    ctx.fillRect(0, 0, width, height);
  }

  const refScale = Math.min(width, height) / 1080;
  const baseDim = Math.min(width, height);

  // 2. Layers
  for (const layer of project.layers) {
    const state = evaluateLayerAtTime(layer, time);
    const isSelected = Boolean(selectedLayerId && layer.id === selectedLayerId);
    if (!state.active && !isSelected) continue;

    ctx.save();
    ctx.globalAlpha = state.active ? state.opacity / 100 : 0.25;
    ctx.translate(state.x * width, state.y * height);
    ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.scale(state.scale, state.scale);

    let boundsW = 120 * refScale;
    let boundsH = 60 * refScale;

    if (layer.type === 'text') {
      const fullText = layer.text || '';
      const segments =
        typeof Intl !== 'undefined' && 'Segmenter' in Intl
          ? Array.from(
              new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(fullText),
              (s) => s.segment
            )
          : Array.from(fullText);
      const visibleChars =
        state.charProgress < 1
          ? segments
              .slice(0, Math.max(0, Math.floor(segments.length * state.charProgress)))
              .join('')
          : fullText;
      const lines = (visibleChars || ' ').split(/\r?\n/);
      const fontPx = Math.max(10, state.fontSize * refScale);
      const lineH = fontPx * layer.lineHeight;
      const spacing = (state.letterSpacing + state.letterSpacingBoost) * refScale;

      ctx.font = `${layer.fontWeight} ${fontPx}px ${resolveFontCss(layer.fontFamily)}`;
      ctx.textAlign = layer.align;
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          `${spacing}px`;
      }

      if (layer.hasShadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 12 * refScale;
        ctx.shadowOffsetY = 4 * refScale;
      }

      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 60 * refScale);
      boundsW = maxLineW + 24 * refScale;
      boundsH = lines.length * lineH + 16 * refScale;

      const startY = -((lines.length - 1) * lineH) / 2;
      lines.forEach((line, idx) => {
        const ly = startY + idx * lineH;
        if (state.strokeWidth > 0) {
          ctx.lineWidth = state.strokeWidth * refScale * 2;
          ctx.strokeStyle = state.strokeColor;
          ctx.lineJoin = 'round';
          ctx.strokeText(line, 0, ly);
        }
        ctx.fillStyle = state.color;
        ctx.fillText(line, 0, ly);
      });
    } else if (layer.type === 'shape') {
      const w = state.width * baseDim;
      const h = state.height * baseDim;
      boundsW = w;
      boundsH = Math.max(h, 20 * refScale);

      if (layer.shape === 'line') {
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        ctx.lineTo(w / 2, 0);
        ctx.strokeStyle = state.fillColor;
        ctx.lineWidth = Math.max(3 * refScale, state.strokeWidth * refScale * 2);
        ctx.lineCap = 'round';
        ctx.stroke();
      } else if (layer.shape === 'arrow') {
        const head = Math.min(w * 0.25, 28 * refScale);
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        ctx.lineTo(w / 2 - head * 0.4, 0);
        ctx.strokeStyle = state.fillColor;
        ctx.lineWidth = Math.max(4 * refScale, state.strokeWidth * refScale * 2);
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2 - head, -head * 0.65);
        ctx.lineTo(w / 2 - head, head * 0.65);
        ctx.closePath();
        ctx.fillStyle = state.fillColor;
        ctx.fill();
      } else {
        if (layer.shape === 'circle') {
          ctx.beginPath();
          ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.closePath();
        } else if (layer.shape === 'triangle') {
          ctx.beginPath();
          ctx.moveTo(0, -h / 2);
          ctx.lineTo(w / 2, h / 2);
          ctx.lineTo(-w / 2, h / 2);
          ctx.closePath();
        } else if (layer.shape === 'star') {
          const outer = Math.min(w, h) / 2;
          const inner = outer * 0.42;
          ctx.beginPath();
          for (let i = 0; i < 10; i += 1) {
            const rad = i % 2 === 0 ? outer : inner;
            const ang = (Math.PI / 5) * i - Math.PI / 2;
            const px = rad * Math.cos(ang);
            const py = rad * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else {
          drawRoundedRect(ctx, -w / 2, -h / 2, w, h, state.cornerRadius * refScale);
        }

        ctx.fillStyle = state.fillColor;
        ctx.fill();
        if (state.strokeWidth > 0) {
          ctx.lineWidth = state.strokeWidth * refScale;
          ctx.strokeStyle = state.strokeColor;
          ctx.stroke();
        }
      }
    } else if (layer.type === 'image') {
      const w = state.width * baseDim;
      const h = state.height * baseDim;
      boundsW = w;
      boundsH = h;
      const img = imageCache.get(layer.imageUrl);
      if (img) {
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
    }

    // Selection bounding box (preview only)
    if (isSelected) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5 * refScale;
      ctx.setLineDash([8 * refScale, 6 * refScale]);
      const bx = -boundsW / 2 - 8 * refScale;
      const by = -boundsH / 2 - 8 * refScale;
      const bw = boundsW + 16 * refScale;
      const bh = boundsH + 16 * refScale;
      ctx.strokeRect(bx, by, bw, bh);

      // Corner indicator dots
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2 * refScale;
      const corners: Array<[number, number]> = [
        [bx, by],
        [bx + bw, by],
        [bx, by + bh],
        [bx + bw, by + bh],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 5 * refScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}

export function hitTestLayer(
  project: MotionProject,
  time: number,
  normX: number,
  normY: number
): MotionLayer | null {
  const ratio = ASPECT_RATIOS[project.aspectRatio];
  const cw = ratio.w1080;
  const ch = ratio.h1080;
  const baseDim = Math.min(cw, ch);

  for (let i = project.layers.length - 1; i >= 0; i -= 1) {
    const layer = project.layers[i];
    const st = evaluateLayerAtTime(layer, time);
    if (!st.active) continue;
    const halfW =
      layer.type === 'text'
        ? 0.25 * st.scale
        : ((st.width * st.scale * baseDim) / cw) / 2 + 0.03;
    const halfH =
      layer.type === 'text'
        ? 0.1 * st.scale
        : ((st.height * st.scale * baseDim) / ch) / 2 + 0.03;

    if (Math.abs(normX - st.x) <= halfW && Math.abs(normY - st.y) <= halfH) {
      return layer;
    }
  }
  return null;
}

export function isWebCodecsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof VideoEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined'
  );
}

export interface VideoExportOptions {
  resolution: '720p' | '1080p';
  fps: 30 | 60;
  quality: 'standard' | 'high' | 'ultra';
}

const BITRATE_MAP: Record<VideoExportOptions['quality'], number> = {
  standard: 4_000_000,
  high: 8_000_000,
  ultra: 14_000_000,
};

async function findSupportedAvcCodec(
  width: number,
  height: number,
  bitrate: number,
  fps: number
): Promise<string | null> {
  if (!isWebCodecsSupported()) return null;
  const candidates = ['avc1.4d002a', 'avc1.640028', 'avc1.42001f', 'avc1.42E01E'];
  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (support.supported) return codec;
    } catch {
      // Try next profile
    }
  }
  return null;
}

/**
 * Offline frame-by-frame video export using WebCodecs + mp4-muxer,
 * with automatic MediaRecorder (.webm) fallback.
 */
export async function exportMotionVideo(
  project: MotionProject,
  options: VideoExportOptions,
  imageCache: Map<string, HTMLImageElement>,
  onProgress: (frame: number, totalFrames: number) => void
): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mimeType: string }> {
  const ratio = ASPECT_RATIOS[project.aspectRatio];
  const width = options.resolution === '1080p' ? ratio.w1080 : ratio.w720;
  const height = options.resolution === '1080p' ? ratio.h1080 : ratio.h720;
  const fps = options.fps;
  const totalFrames = Math.max(1, Math.round(project.duration * fps));
  const bitrate = BITRATE_MAP[options.quality];

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize offscreen 2D canvas.');
  }

  const avcCodec =
    project.background.type === 'transparent'
      ? null
      : await findSupportedAvcCodec(width, height, bitrate, fps);

  if (avcCodec) {
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
        frameRate: fps,
      },
      fastStart: 'in-memory',
    });

    let encoderError: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        muxer.addVideoChunk(chunk, meta);
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({
      codec: avcCodec,
      width,
      height,
      bitrate,
      framerate: fps,
    });

    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i += 1) {
      if (encoderError) throw encoderError;
      const time = i / fps;
      renderMotionFrame(ctx, width, height, project, time, imageCache, null);

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();

      onProgress(i + 1, totalFrames);
      if (i % 4 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();

    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      ext: 'mp4',
      mimeType: 'video/mp4',
    };
  }

  // Fallback: MediaRecorder WebM
  const stream = canvas.captureStream(fps);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();
  const intervalMs = 1000 / fps;
  for (let i = 0; i < totalFrames; i += 1) {
    renderMotionFrame(ctx, width, height, project, i / fps, imageCache, null);
    onProgress(i + 1, totalFrames);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  recorder.stop();
  const blob = await donePromise;
  return { blob, ext: 'webm', mimeType };
}

/**
 * Starter Templates
 */
export function createStarterTemplate(
  kind: 'title-intro' | 'bangla-quote' | 'promo-badge'
): MotionProject {
  if (kind === 'bangla-quote') {
    return {
      id: `proj-${Date.now()}`,
      name: 'Bangla Quote Card',
      aspectRatio: '9:16',
      duration: 5,
      fps: 30,
      background: {
        type: 'gradient',
        color: '#064e3b',
        gradientId: 'emerald-night',
        imageUrl: null,
      },
      layers: [
        {
          id: 'shape-accent',
          type: 'shape',
          name: 'Accent Line',
          visible: true,
          locked: false,
          startTime: 0,
          endTime: 5,
          x: 0.5,
          y: 0.38,
          scale: 1,
          rotation: 0,
          opacity: 90,
          keyframes: createEmptyKeyframes(),
          inDuration: 0.7,
          outPreset: 'fade-out',
          outDuration: 0.5,
          shape: 'line',
          width: 0.35,
          height: 0.02,
          fillColor: '#34d399',
          strokeColor: '#34d399',
          strokeWidth: 4,
          cornerRadius: 0,
          inPreset: 'scale-pop',
        },
        {
          id: 'text-bangla',
          type: 'text',
          name: 'Bangla Quote',
          visible: true,
          locked: false,
          startTime: 0.2,
          endTime: 5,
          x: 0.5,
          y: 0.5,
          scale: 1,
          rotation: 0,
          opacity: 100,
          keyframes: createEmptyKeyframes(),
          inDuration: 0.9,
          outPreset: 'fade-out',
          outDuration: 0.6,
          text: 'প্রতিটি নতুন দিন\nএকটি নতুন সুযোগ',
          fontFamily: 'Noto Sans Bengali',
          fontSize: 64,
          fontWeight: 'bold',
          color: '#ffffff',
          strokeWidth: 0,
          strokeColor: '#000000',
          hasShadow: true,
          letterSpacing: 0,
          lineHeight: 1.35,
          align: 'center',
          inPreset: 'slide-up',
        },
      ],
    };
  }

  if (kind === 'promo-badge') {
    return {
      id: `proj-${Date.now()}`,
      name: 'Promo Sale Badge',
      aspectRatio: '1:1',
      duration: 5,
      fps: 30,
      background: {
        type: 'gradient',
        color: '#be123c',
        gradientId: 'sunset-glow',
        imageUrl: null,
      },
      layers: [
        {
          id: 'shape-badge',
          type: 'shape',
          name: 'Circle Badge',
          visible: true,
          locked: false,
          startTime: 0,
          endTime: 5,
          x: 0.5,
          y: 0.45,
          scale: 1,
          rotation: 0,
          opacity: 100,
          keyframes: createEmptyKeyframes(),
          inDuration: 0.8,
          outPreset: 'zoom-out',
          outDuration: 0.5,
          shape: 'circle',
          width: 0.48,
          height: 0.48,
          fillColor: '#ffffff',
          strokeColor: '#0f172a',
          strokeWidth: 0,
          cornerRadius: 0,
          inPreset: 'scale-pop',
        },
        {
          id: 'text-promo',
          type: 'text',
          name: '50% OFF',
          visible: true,
          locked: false,
          startTime: 0.25,
          endTime: 5,
          x: 0.5,
          y: 0.45,
          scale: 1,
          rotation: -6,
          opacity: 100,
          keyframes: createEmptyKeyframes(),
          inDuration: 0.7,
          outPreset: 'fade-out',
          outDuration: 0.5,
          text: '50% OFF\nFLASH SALE',
          fontFamily: 'Space Grotesk',
          fontSize: 64,
          fontWeight: 'bold',
          color: '#be123c',
          strokeWidth: 0,
          strokeColor: '#000000',
          hasShadow: false,
          letterSpacing: 1,
          lineHeight: 1.2,
          align: 'center',
          inPreset: 'pop-bounce',
        },
      ],
    };
  }

  // Default: Minimal Title Intro
  return {
    id: `proj-${Date.now()}`,
    name: 'Minimal Title Intro',
    aspectRatio: '16:9',
    duration: 5,
    fps: 30,
    background: {
      type: 'gradient',
      color: '#00B140',
      gradientId: 'midnight-sky',
      imageUrl: null,
    },
    layers: [
      {
        id: 'text-heading',
        type: 'text',
        name: 'Main Title',
        visible: true,
        locked: false,
        startTime: 0,
        endTime: 5,
        x: 0.5,
        y: 0.45,
        scale: 1,
        rotation: 0,
        opacity: 100,
        keyframes: createEmptyKeyframes(),
        inDuration: 0.8,
        outPreset: 'fade-out',
        outDuration: 0.5,
        text: 'BISWAS BOX',
        fontFamily: 'Space Grotesk',
        fontSize: 96,
        fontWeight: 'bold',
        color: '#ffffff',
        strokeWidth: 0,
        strokeColor: '#000000',
        hasShadow: true,
        letterSpacing: 4,
        lineHeight: 1.2,
        align: 'center',
        inPreset: 'track-spread',
      },
      {
        id: 'shape-divider',
        type: 'shape',
        name: 'Accent Bar',
        visible: true,
        locked: false,
        startTime: 0.3,
        endTime: 5,
        x: 0.5,
        y: 0.56,
        scale: 1,
        rotation: 0,
        opacity: 100,
        keyframes: createEmptyKeyframes(),
        inDuration: 0.6,
        outPreset: 'fade-out',
        outDuration: 0.5,
        shape: 'line',
        width: 0.22,
        height: 0.01,
        fillColor: '#10b981',
        strokeColor: '#10b981',
        strokeWidth: 4,
        cornerRadius: 0,
        inPreset: 'scale-pop',
      },
      {
        id: 'text-sub',
        type: 'text',
        name: 'Subtitle',
        visible: true,
        locked: false,
        startTime: 0.5,
        endTime: 5,
        x: 0.5,
        y: 0.64,
        scale: 1,
        rotation: 0,
        opacity: 90,
        keyframes: createEmptyKeyframes(),
        inDuration: 0.7,
        outPreset: 'fade-out',
        outDuration: 0.5,
        text: 'Motion Graphics Studio',
        fontFamily: 'Inter',
        fontSize: 38,
        fontWeight: 'normal',
        color: '#cbd5e1',
        strokeWidth: 0,
        strokeColor: '#000000',
        hasShadow: false,
        letterSpacing: 2,
        lineHeight: 1.2,
        align: 'center',
        inPreset: 'slide-up',
      },
    ],
  };
}
