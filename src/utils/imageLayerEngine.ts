/**
 * Non-destructive HTML5 Canvas compositing engine for Biswas Box Image Tools:
 * - Text, Image/Logo, and Shape/Badge layers with blend modes, rotation & opacity
 * - Base image Shape Masks (Rounded Square, Circle, Squircle, Hexagon, Star)
 * - Soft Edge / Vignette & Top/Bottom Gradient Fade overlays
 * - Smart Single (9-point) & Tiled/Diagonal Watermarks (Text or Logo)
 */

import type { ImageOutputFormat } from './imageProcessor';

export type LayerFontFamily =
  | 'Noto Sans Bengali'
  | 'Hind Siliguri'
  | 'Inter'
  | 'Playfair Display'
  | 'Space Grotesk'
  | 'monospace';

export const LAYER_FONTS: Array<{ value: LayerFontFamily; label: string }> = [
  { value: 'Noto Sans Bengali', label: 'Noto Sans Bengali (বাংলা)' },
  { value: 'Hind Siliguri', label: 'Hind Siliguri (বাংলা)' },
  { value: 'Inter', label: 'Inter' },
  { value: 'Playfair Display', label: 'Playfair Display' },
  { value: 'Space Grotesk', label: 'Space Grotesk' },
  { value: 'monospace', label: 'Monospace' },
];

export type LayerBlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten';

export const BLEND_MODES: Array<{ value: LayerBlendMode; label: string }> = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
];

export interface BaseLayer {
  id: string;
  type: 'text' | 'image' | 'shape';
  name: string;
  visible: boolean;
  locked: boolean;
  /** Normalized center X (0..1) relative to canvas width */
  x: number;
  /** Normalized center Y (0..1) relative to canvas height */
  y: number;
  /** Normalized width (0..1) relative to canvas width */
  width: number;
  /** Normalized height (0..1) relative to canvas height */
  height: number;
  rotation: number; // -180..180
  opacity: number; // 0..100
  blendMode: LayerBlendMode;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: LayerFontFamily;
  fontSize: number; // px relative to 1000px reference width
  fontWeight: 'normal' | 'bold';
  color: string;
  align: 'left' | 'center' | 'right';
  hasBackground: boolean;
  backgroundColor: string;
  backgroundPadding: number;
  backgroundRadius: number;
  strokeWidth: number;
  strokeColor: string;
  hasShadow: boolean;
}

export interface ImageOverlayLayer extends BaseLayer {
  type: 'image';
  objectUrl: string;
  naturalWidth: number;
  naturalHeight: number;
}

export type ShapeKind = 'rect' | 'circle' | 'line' | 'pill';

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shape: ShapeKind;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
}

export type EditorLayer = TextLayer | ImageOverlayLayer | ShapeLayer;

export type MaskShapePreset =
  | 'none'
  | 'rounded'
  | 'circle'
  | 'squircle'
  | 'hexagon'
  | 'star';

export type GradientOverlayMode = 'none' | 'bottom' | 'top' | 'both';

export interface MaskAndOverlayConfig {
  maskShape: MaskShapePreset;
  maskRadius: number; // 0..50 (%)
  vignette: number; // 0..100
  gradientMode: GradientOverlayMode;
  gradientStrength: number; // 0..100
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface WatermarkConfig {
  enabled: boolean;
  sourceType: 'text' | 'image';
  mode: 'single' | 'tiled';
  text: string;
  fontFamily: LayerFontFamily;
  color: string;
  bold: boolean;
  hasShadow: boolean;
  strokeWidth: number;
  strokeColor: string;
  logoUrl: string | null;
  logoWidth: number;
  logoHeight: number;
  position: WatermarkPosition;
  marginX: number; // 0..100 px
  marginY: number; // 0..100 px
  angle: number; // -90..90 deg for tiled, -180..180 for single
  spacing: number; // 60..320 px
  size: number; // 12..120
  opacity: number; // 5..100
}

export interface LayerStudioState {
  layers: EditorLayer[];
  maskConfig: MaskAndOverlayConfig;
  watermark: WatermarkConfig;
}

export const DEFAULT_MASK_CONFIG: MaskAndOverlayConfig = {
  maskShape: 'none',
  maskRadius: 16,
  vignette: 0,
  gradientMode: 'none',
  gradientStrength: 65,
};

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  enabled: false,
  sourceType: 'text',
  mode: 'single',
  text: '© Biswas Box',
  fontFamily: 'Inter',
  color: '#ffffff',
  bold: true,
  hasShadow: true,
  strokeWidth: 0,
  strokeColor: '#000000',
  logoUrl: null,
  logoWidth: 100,
  logoHeight: 100,
  position: 'bottom-right',
  marginX: 24,
  marginY: 24,
  angle: -30,
  spacing: 160,
  size: 28,
  opacity: 55,
};

export const DEFAULT_LAYER_STUDIO_STATE: LayerStudioState = {
  layers: [],
  maskConfig: DEFAULT_MASK_CONFIG,
  watermark: DEFAULT_WATERMARK_CONFIG,
};

function resolveFontCss(family: LayerFontFamily): string {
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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function traceMaskPath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  preset: MaskShapePreset,
  radiusPercent: number
) {
  const cx = width / 2;
  const cy = height / 2;
  const minDim = Math.min(width, height);

  if (preset === 'rounded') {
    const r = (minDim * radiusPercent) / 100;
    drawRoundedRectPath(ctx, 0, 0, width, height, r);
    return;
  }

  if (preset === 'circle') {
    ctx.beginPath();
    ctx.arc(cx, cy, minDim / 2, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }

  if (preset === 'squircle') {
    const w = width;
    const h = height;
    const r = minDim * 0.28;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.bezierCurveTo(w, 0, w, 0, w, r);
    ctx.lineTo(w, h - r);
    ctx.bezierCurveTo(w, h, w, h, w - r, h);
    ctx.lineTo(r, h);
    ctx.bezierCurveTo(0, h, 0, h, 0, h - r);
    ctx.lineTo(0, r);
    ctx.bezierCurveTo(0, 0, 0, 0, r, 0);
    ctx.closePath();
    return;
  }

  if (preset === 'hexagon') {
    const rad = minDim / 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + rad * Math.cos(angle);
      const py = cy + rad * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    return;
  }

  if (preset === 'star') {
    const outer = minDim / 2;
    const inner = outer * 0.42;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const rad = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const px = cx + rad * Math.cos(angle);
      const py = cy + rad * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}

/**
 * Draw a single TextLayer onto ctx centered at (0, 0) in local transformed space.
 */
function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  canvasWidth: number,
  canvasHeight: number
) {
  const scale = canvasWidth / 1000;
  const fontSizePx = Math.max(8, layer.fontSize * scale);
  const lines = (layer.text || ' ').split(/\r?\n/);
  const lineHeight = fontSizePx * 1.25;

  ctx.font = `${layer.fontWeight} ${fontSizePx}px ${resolveFontCss(layer.fontFamily)}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.align;

  const boxW = Math.max(40, layer.width * canvasWidth);
  const boxH = Math.max(lineHeight, lines.length * lineHeight);

  if (layer.hasBackground) {
    const pad = layer.backgroundPadding * scale;
    const maxLineW = Math.max(
      ...lines.map((l) => ctx.measureText(l).width),
      24
    );
    const bgW = Math.max(boxW, maxLineW + pad * 2);
    const bgH = boxH + pad * 1.6;
    ctx.save();
    ctx.fillStyle = layer.backgroundColor;
    drawRoundedRectPath(
      ctx,
      -bgW / 2,
      -bgH / 2,
      bgW,
      bgH,
      layer.backgroundRadius * scale
    );
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  if (layer.hasShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = Math.max(4, 10 * scale);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(1, 3 * scale);
  }

  const startY = -((lines.length - 1) * lineHeight) / 2;
  const anchorX =
    layer.align === 'left'
      ? -boxW / 2
      : layer.align === 'right'
        ? boxW / 2
        : 0;

  lines.forEach((line, idx) => {
    const ly = startY + idx * lineHeight;
    if (layer.strokeWidth > 0) {
      ctx.lineWidth = layer.strokeWidth * scale * 2;
      ctx.strokeStyle = layer.strokeColor;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, anchorX, ly);
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(line, anchorX, ly);
  });
  ctx.restore();

  void canvasHeight;
}

function drawShapeLayer(
  ctx: CanvasRenderingContext2D,
  layer: ShapeLayer,
  canvasWidth: number,
  canvasHeight: number
) {
  const w = Math.max(8, layer.width * canvasWidth);
  const h = Math.max(8, layer.height * canvasHeight);
  const scale = canvasWidth / 1000;

  if (layer.shape === 'line') {
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.strokeStyle = layer.fillColor;
    ctx.lineWidth = Math.max(2, layer.strokeWidth * scale * 2);
    ctx.lineCap = 'round';
    ctx.stroke();
    return;
  }

  if (layer.shape === 'circle') {
    const rx = w / 2;
    const ry = h / 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.closePath();
  } else {
    const r =
      layer.shape === 'pill'
        ? Math.min(w, h) / 2
        : layer.cornerRadius * scale;
    drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, r);
  }

  if (layer.fillColor && layer.fillColor !== 'transparent') {
    ctx.fillStyle = layer.fillColor;
    ctx.fill();
  }
  if (layer.strokeWidth > 0) {
    ctx.lineWidth = layer.strokeWidth * scale;
    ctx.strokeStyle = layer.strokeColor;
    ctx.stroke();
  }
}

function drawWatermarkStamp(
  ctx: CanvasRenderingContext2D,
  wm: WatermarkConfig,
  scale: number,
  loadedLogo: HTMLImageElement | null
) {
  if (wm.sourceType === 'image' && loadedLogo) {
    const targetW = Math.max(16, wm.size * 3.2 * scale);
    const ratio = loadedLogo.naturalHeight / Math.max(1, loadedLogo.naturalWidth);
    const targetH = targetW * ratio;
    ctx.drawImage(loadedLogo, -targetW / 2, -targetH / 2, targetW, targetH);
    return;
  }

  const fontPx = Math.max(10, wm.size * scale);
  ctx.font = `${wm.bold ? 'bold' : 'normal'} ${fontPx}px ${resolveFontCss(wm.fontFamily)}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (wm.hasShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = Math.max(3, 8 * scale);
    ctx.shadowOffsetY = Math.max(1, 2 * scale);
  }

  const text = wm.text || '© Biswas Box';
  if (wm.strokeWidth > 0) {
    ctx.lineWidth = wm.strokeWidth * scale * 2;
    ctx.strokeStyle = wm.strokeColor;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 0, 0);
  }
  ctx.fillStyle = wm.color;
  ctx.fillText(text, 0, 0);
}

/**
 * Composite base canvas + shape mask + vignette/gradient overlays + layers + watermark.
 */
export function compositeImageLayers(
  baseCanvas: HTMLCanvasElement,
  state: LayerStudioState,
  imageCache: Map<string, HTMLImageElement>,
  format: ImageOutputFormat,
  backgroundColor: string
): HTMLCanvasElement {
  const width = baseCanvas.width;
  const height = baseCanvas.height;

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return baseCanvas;

  // Fill background for opaque formats like JPEG
  if (format === 'image/jpeg') {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }

  // 1. Base Image + Shape Mask
  ctx.save();
  if (state.maskConfig.maskShape !== 'none') {
    traceMaskPath(
      ctx,
      width,
      height,
      state.maskConfig.maskShape,
      state.maskConfig.maskRadius
    );
    ctx.clip();
  }
  ctx.drawImage(baseCanvas, 0, 0, width, height);

  // 2. Vignette Overlay
  if (state.maskConfig.vignette > 0) {
    const strength = state.maskConfig.vignette / 100;
    const cx = width / 2;
    const cy = height / 2;
    const outerRadius = Math.hypot(cx, cy);
    const innerRadius = outerRadius * (0.45 - strength * 0.18);
    const radGrad = ctx.createRadialGradient(cx, cy, innerRadius, cx, cy, outerRadius);
    radGrad.addColorStop(0, 'rgba(0,0,0,0)');
    radGrad.addColorStop(1, `rgba(0,0,0,${(strength * 0.82).toFixed(3)})`);
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Top / Bottom Gradient Fade Scrim
  if (state.maskConfig.gradientMode !== 'none') {
    const alpha = (state.maskConfig.gradientStrength / 100) * 0.85;
    if (
      state.maskConfig.gradientMode === 'bottom' ||
      state.maskConfig.gradientMode === 'both'
    ) {
      const grad = ctx.createLinearGradient(0, height * 0.45, 0, height);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
    if (
      state.maskConfig.gradientMode === 'top' ||
      state.maskConfig.gradientMode === 'both'
    ) {
      const grad = ctx.createLinearGradient(0, 0, 0, height * 0.55);
      grad.addColorStop(0, `rgba(0,0,0,${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();

  // 4. Non-Destructive Layers (bottom to top)
  for (const layer of state.layers) {
    if (!layer.visible) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity / 100));
    ctx.globalCompositeOperation = layer.blendMode;
    ctx.translate(layer.x * width, layer.y * height);
    ctx.rotate((layer.rotation * Math.PI) / 180);

    if (layer.type === 'text') {
      drawTextLayer(ctx, layer, width, height);
    } else if (layer.type === 'shape') {
      drawShapeLayer(ctx, layer, width, height);
    } else if (layer.type === 'image') {
      const img = imageCache.get(layer.objectUrl);
      if (img) {
        const w = Math.max(8, layer.width * width);
        const h = Math.max(8, layer.height * height);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
    }

    ctx.restore();
  }

  // 5. Smart Watermark
  const wm = state.watermark;
  if (wm.enabled) {
    const scale = width / 1000;
    const loadedLogo = wm.logoUrl ? imageCache.get(wm.logoUrl) ?? null : null;

    ctx.save();
    ctx.globalAlpha = Math.max(0.05, Math.min(1, wm.opacity / 100));

    if (wm.mode === 'tiled') {
      const step = Math.max(60, wm.spacing * scale);
      const rad = (wm.angle * Math.PI) / 180;
      const diag = Math.hypot(width, height);

      ctx.translate(width / 2, height / 2);
      ctx.rotate(rad);

      for (let y = -diag; y <= diag; y += step) {
        for (let x = -diag; x <= diag; x += step * 1.45) {
          ctx.save();
          ctx.translate(x, y);
          drawWatermarkStamp(ctx, wm, scale, loadedLogo);
          ctx.restore();
        }
      }
    } else {
      const mx = wm.marginX * scale;
      const my = wm.marginY * scale;
      const padEstimate = Math.max(24, wm.size * 1.5 * scale);

      let px = width / 2;
      let py = height / 2;

      if (wm.position.includes('left')) px = mx + padEstimate;
      else if (wm.position.includes('right')) px = width - mx - padEstimate;

      if (wm.position.startsWith('top')) py = my + padEstimate * 0.6;
      else if (wm.position.startsWith('bottom')) py = height - my - padEstimate * 0.6;

      ctx.translate(px, py);
      ctx.rotate((wm.angle * Math.PI) / 180);
      drawWatermarkStamp(ctx, wm, scale, loadedLogo);
    }

    ctx.restore();
  }

  return out;
}

export function loadOverlayImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load overlay image'));
    img.src = url;
  });
}
