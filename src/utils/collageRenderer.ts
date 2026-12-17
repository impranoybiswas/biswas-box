/**
 * Client-side HTML5 Canvas Collage Maker engine:
 * layout definitions (normalized 0..1 slot rects), dynamic bento generator,
 * aspect ratio presets, cover-fit pan/zoom/rotate/flip math, and high-res export.
 */

import type { ImageOutputFormat } from '@/utils/imageProcessor';

export interface CollageSlotRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export interface CollageLayout {
  id: string;
  name: string;
  photoCount: number;
  isDynamic?: boolean;
  slots: CollageSlotRect[];
}

export interface CollageImageAsset {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  image: HTMLImageElement;
  objectUrl: string;
}

export interface CollageSlotState {
  imageId: string | null;
  zoom: number; // 1..3
  panX: number; // -1..1
  panY: number; // -1..1
  rotationDeg: number; // 0 | 90 | 180 | 270
  flipH: boolean;
}

export type CollageAspectId =
  | '1:1'
  | '4:5'
  | '9:16'
  | '16:9'
  | '4:3'
  | '3:2'
  | 'a4-portrait'
  | 'a4-landscape'
  | 'custom';

export interface CollageAspectPreset {
  id: CollageAspectId;
  label: string;
  subtitle: string;
  ratio: number; // width / height (fallback for custom)
  fileSlug: string;
}

export type CollageBackgroundMode = 'solid' | 'gradient' | 'transparent';

export interface CollageGradientPreset {
  id: string;
  label: string;
  from: string;
  to: string;
  angleDeg: number;
}

export interface CollageCaptionConfig {
  enabled: boolean;
  text: string;
  position: 'top' | 'bottom';
  fontSize: number; // px relative to 1080 base
  color: string;
}

export interface CollageStyleConfig {
  gap: number; // 0..40 (relative to 1080 base)
  padding: number; // 0..60 (relative to 1080 base)
  cornerRadius: number; // 0..48 (relative to 1080 base)
  shadow: boolean;
  backgroundMode: CollageBackgroundMode;
  backgroundColor: string;
  gradientId: string;
  caption: CollageCaptionConfig;
}

export type CollageResolutionPreset = 1080 | 2048 | 3000;

export const COLLAGE_ASPECT_PRESETS: CollageAspectPreset[] = [
  { id: '1:1', label: '1:1', subtitle: 'Square / IG', ratio: 1, fileSlug: '1x1' },
  { id: '4:5', label: '4:5', subtitle: 'Portrait Feed', ratio: 4 / 5, fileSlug: '4x5' },
  { id: '9:16', label: '9:16', subtitle: 'Story / Reel', ratio: 9 / 16, fileSlug: '9x16' },
  { id: '16:9', label: '16:9', subtitle: 'Landscape', ratio: 16 / 9, fileSlug: '16x9' },
  { id: '4:3', label: '4:3', subtitle: 'Classic', ratio: 4 / 3, fileSlug: '4x3' },
  { id: '3:2', label: '3:2', subtitle: 'DSLR Print', ratio: 3 / 2, fileSlug: '3x2' },
  {
    id: 'a4-portrait',
    label: 'A4 Portrait',
    subtitle: 'Print Vertical',
    ratio: 210 / 297,
    fileSlug: 'a4-portrait',
  },
  {
    id: 'a4-landscape',
    label: 'A4 Landscape',
    subtitle: 'Print Wide',
    ratio: 297 / 210,
    fileSlug: 'a4-landscape',
  },
  { id: 'custom', label: 'Custom', subtitle: 'Custom px', ratio: 1, fileSlug: 'custom' },
];

export const COLLAGE_SOLID_SWATCHES = [
  { label: 'Crisp White', color: '#ffffff' },
  { label: 'Pure Black', color: '#09090b' },
  { label: 'Light Gray', color: '#e2e8f0' },
  { label: 'Dark Slate', color: '#1e293b' },
  { label: 'Soft Mint', color: '#d1fae5' },
  { label: 'Warm Cream', color: '#fef3c7' },
  { label: 'Blush Rose', color: '#ffe4e6' },
  { label: 'Sky Pastel', color: '#e0f2fe' },
] as const;

export const COLLAGE_GRADIENT_PRESETS: CollageGradientPreset[] = [
  { id: 'emerald-teal', label: 'Emerald', from: '#059669', to: '#0f766e', angleDeg: 135 },
  { id: 'sunset-peach', label: 'Sunset', from: '#fb7185', to: '#fbbf24', angleDeg: 135 },
  { id: 'ocean-indigo', label: 'Ocean', from: '#38bdf8', to: '#6366f1', angleDeg: 135 },
  { id: 'lavender-mist', label: 'Pastel Sky', from: '#e0e7ff', to: '#fce7f3', angleDeg: 120 },
  { id: 'midnight-zinc', label: 'Midnight', from: '#0f172a', to: '#334155', angleDeg: 145 },
  { id: 'sage-sand', label: 'Warm Sage', from: '#ecfdf5', to: '#fef3c7', angleDeg: 135 },
];

export const CAPTION_COLOR_SWATCHES = [
  '#0f172a',
  '#ffffff',
  '#047857',
  '#e11d48',
  '#1d4ed8',
  '#f59e0b',
] as const;

/**
 * Dynamically generates a balanced bento grid for any count >= 1.
 */
export function buildDynamicBentoSlots(rawCount: number): CollageSlotRect[] {
  const count = Math.max(1, Math.min(16, Math.round(rawCount)));
  if (count === 1) return [{ x: 0, y: 0, width: 1, height: 1 }];
  if (count === 2) {
    return [
      { x: 0, y: 0, width: 0.5, height: 1 },
      { x: 0.5, y: 0, width: 0.5, height: 1 },
    ];
  }

  const rows = Math.ceil(Math.sqrt(count * 0.85));
  const basePerRow = Math.floor(count / rows);
  const extra = count % rows;
  const slots: CollageSlotRect[] = [];

  for (let r = 0; r < rows; r++) {
    // Put remainder in later or earlier rows cleanly
    const cols = basePerRow + (r >= rows - extra ? 1 : 0);
    const rowY = r / rows;
    const rowH = 1 / rows;
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: c / cols,
        y: rowY,
        width: 1 / cols,
        height: rowH,
      });
    }
  }
  return slots;
}

export const STATIC_COLLAGE_LAYOUTS: CollageLayout[] = [
  // 2 Photos
  {
    id: '2-side-by-side',
    name: '2 Columns (50/50)',
    photoCount: 2,
    slots: [
      { x: 0, y: 0, width: 0.5, height: 1 },
      { x: 0.5, y: 0, width: 0.5, height: 1 },
    ],
  },
  {
    id: '2-top-bottom',
    name: '2 Rows (50/50)',
    photoCount: 2,
    slots: [
      { x: 0, y: 0, width: 1, height: 0.5 },
      { x: 0, y: 0.5, width: 1, height: 0.5 },
    ],
  },
  {
    id: '2-asymmetric-h',
    name: 'Asymmetric Split (65/35)',
    photoCount: 2,
    slots: [
      { x: 0, y: 0, width: 0.65, height: 1 },
      { x: 0.65, y: 0, width: 0.35, height: 1 },
    ],
  },
  {
    id: '2-asymmetric-v',
    name: 'Hero Top + Strip (65/35)',
    photoCount: 2,
    slots: [
      { x: 0, y: 0, width: 1, height: 0.65 },
      { x: 0, y: 0.65, width: 1, height: 0.35 },
    ],
  },

  // 3 Photos
  {
    id: '3-columns',
    name: '3 Columns',
    photoCount: 3,
    slots: [
      { x: 0, y: 0, width: 1 / 3, height: 1 },
      { x: 1 / 3, y: 0, width: 1 / 3, height: 1 },
      { x: 2 / 3, y: 0, width: 1 / 3, height: 1 },
    ],
  },
  {
    id: '3-rows',
    name: '3 Rows',
    photoCount: 3,
    slots: [
      { x: 0, y: 0, width: 1, height: 1 / 3 },
      { x: 0, y: 1 / 3, width: 1, height: 1 / 3 },
      { x: 0, y: 2 / 3, width: 1, height: 1 / 3 },
    ],
  },
  {
    id: '3-left-hero',
    name: '1 Large Left + 2 Right',
    photoCount: 3,
    slots: [
      { x: 0, y: 0, width: 0.58, height: 1 },
      { x: 0.58, y: 0, width: 0.42, height: 0.5 },
      { x: 0.58, y: 0.5, width: 0.42, height: 0.5 },
    ],
  },
  {
    id: '3-top-hero',
    name: '1 Large Top + 2 Bottom',
    photoCount: 3,
    slots: [
      { x: 0, y: 0, width: 1, height: 0.58 },
      { x: 0, y: 0.58, width: 0.5, height: 0.42 },
      { x: 0.5, y: 0.58, width: 0.5, height: 0.42 },
    ],
  },

  // 4 Photos
  {
    id: '4-grid-2x2',
    name: '2×2 Classic Grid',
    photoCount: 4,
    slots: [
      { x: 0, y: 0, width: 0.5, height: 0.5 },
      { x: 0.5, y: 0, width: 0.5, height: 0.5 },
      { x: 0, y: 0.5, width: 0.5, height: 0.5 },
      { x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
    ],
  },
  {
    id: '4-left-hero',
    name: '1 Large Left + 3 Right',
    photoCount: 4,
    slots: [
      { x: 0, y: 0, width: 0.6, height: 1 },
      { x: 0.6, y: 0, width: 0.4, height: 1 / 3 },
      { x: 0.6, y: 1 / 3, width: 0.4, height: 1 / 3 },
      { x: 0.6, y: 2 / 3, width: 0.4, height: 1 / 3 },
    ],
  },
  {
    id: '4-top-hero',
    name: '1 Large Top + 3 Bottom',
    photoCount: 4,
    slots: [
      { x: 0, y: 0, width: 1, height: 0.6 },
      { x: 0, y: 0.6, width: 1 / 3, height: 0.4 },
      { x: 1 / 3, y: 0.6, width: 1 / 3, height: 0.4 },
      { x: 2 / 3, y: 0.6, width: 1 / 3, height: 0.4 },
    ],
  },
  {
    id: '4-columns',
    name: '4 Columns',
    photoCount: 4,
    slots: [
      { x: 0, y: 0, width: 0.25, height: 1 },
      { x: 0.25, y: 0, width: 0.25, height: 1 },
      { x: 0.5, y: 0, width: 0.25, height: 1 },
      { x: 0.75, y: 0, width: 0.25, height: 1 },
    ],
  },
  {
    id: '4-bento-stagger',
    name: 'Bento Stagger 4',
    photoCount: 4,
    slots: [
      { x: 0, y: 0, width: 0.62, height: 0.54 },
      { x: 0.62, y: 0, width: 0.38, height: 0.54 },
      { x: 0, y: 0.54, width: 0.38, height: 0.46 },
      { x: 0.38, y: 0.54, width: 0.62, height: 0.46 },
    ],
  },

  // 5 Photos
  {
    id: '5-two-top-three-bottom',
    name: '2 Top + 3 Bottom',
    photoCount: 5,
    slots: [
      { x: 0, y: 0, width: 0.5, height: 0.52 },
      { x: 0.5, y: 0, width: 0.5, height: 0.52 },
      { x: 0, y: 0.52, width: 1 / 3, height: 0.48 },
      { x: 1 / 3, y: 0.52, width: 1 / 3, height: 0.48 },
      { x: 2 / 3, y: 0.52, width: 1 / 3, height: 0.48 },
    ],
  },
  {
    id: '5-hero-left-quad',
    name: 'Hero Left + 4 Bento',
    photoCount: 5,
    slots: [
      { x: 0, y: 0, width: 0.5, height: 1 },
      { x: 0.5, y: 0, width: 0.25, height: 0.5 },
      { x: 0.75, y: 0, width: 0.25, height: 0.5 },
      { x: 0.5, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.75, y: 0.5, width: 0.25, height: 0.5 },
    ],
  },
  {
    id: '5-masonry-center',
    name: 'Center Spotlight 5',
    photoCount: 5,
    slots: [
      { x: 0, y: 0, width: 0.3, height: 0.5 },
      { x: 0, y: 0.5, width: 0.3, height: 0.5 },
      { x: 0.3, y: 0, width: 0.4, height: 1 },
      { x: 0.7, y: 0, width: 0.3, height: 0.5 },
      { x: 0.7, y: 0.5, width: 0.3, height: 0.5 },
    ],
  },

  // 6 Photos
  {
    id: '6-grid-3x2',
    name: '3×2 Grid',
    photoCount: 6,
    slots: [
      { x: 0, y: 0, width: 1 / 3, height: 0.5 },
      { x: 1 / 3, y: 0, width: 1 / 3, height: 0.5 },
      { x: 2 / 3, y: 0, width: 1 / 3, height: 0.5 },
      { x: 0, y: 0.5, width: 1 / 3, height: 0.5 },
      { x: 1 / 3, y: 0.5, width: 1 / 3, height: 0.5 },
      { x: 2 / 3, y: 0.5, width: 1 / 3, height: 0.5 },
    ],
  },
  {
    id: '6-grid-2x3',
    name: '2×3 Grid',
    photoCount: 6,
    slots: [
      { x: 0, y: 0, width: 0.5, height: 1 / 3 },
      { x: 0.5, y: 0, width: 0.5, height: 1 / 3 },
      { x: 0, y: 1 / 3, width: 0.5, height: 1 / 3 },
      { x: 0.5, y: 1 / 3, width: 0.5, height: 1 / 3 },
      { x: 0, y: 2 / 3, width: 0.5, height: 1 / 3 },
      { x: 0.5, y: 2 / 3, width: 0.5, height: 1 / 3 },
    ],
  },
  {
    id: '6-bento-hero',
    name: 'Hero + 5 Bento',
    photoCount: 6,
    slots: [
      { x: 0, y: 0, width: 2 / 3, height: 2 / 3 },
      { x: 2 / 3, y: 0, width: 1 / 3, height: 1 / 3 },
      { x: 2 / 3, y: 1 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 0, y: 2 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 1 / 3, y: 2 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 2 / 3, y: 2 / 3, width: 1 / 3, height: 1 / 3 },
    ],
  },

  // 7 Photos
  {
    id: '7-bento-split',
    name: '3 Top + 4 Bottom',
    photoCount: 7,
    slots: [
      { x: 0, y: 0, width: 1 / 3, height: 0.5 },
      { x: 1 / 3, y: 0, width: 1 / 3, height: 0.5 },
      { x: 2 / 3, y: 0, width: 1 / 3, height: 0.5 },
      { x: 0, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.25, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.5, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.75, y: 0.5, width: 0.25, height: 0.5 },
    ],
  },

  // 8 Photos
  {
    id: '8-grid-4x2',
    name: '4×2 Wide Grid',
    photoCount: 8,
    slots: [
      { x: 0, y: 0, width: 0.25, height: 0.5 },
      { x: 0.25, y: 0, width: 0.25, height: 0.5 },
      { x: 0.5, y: 0, width: 0.25, height: 0.5 },
      { x: 0.75, y: 0, width: 0.25, height: 0.5 },
      { x: 0, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.25, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.5, y: 0.5, width: 0.25, height: 0.5 },
      { x: 0.75, y: 0.5, width: 0.25, height: 0.5 },
    ],
  },

  // 9 Photos
  {
    id: '9-grid-3x3',
    name: '3×3 Square Grid',
    photoCount: 9,
    slots: [
      { x: 0, y: 0, width: 1 / 3, height: 1 / 3 },
      { x: 1 / 3, y: 0, width: 1 / 3, height: 1 / 3 },
      { x: 2 / 3, y: 0, width: 1 / 3, height: 1 / 3 },
      { x: 0, y: 1 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 1 / 3, y: 1 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 2 / 3, y: 1 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 0, y: 2 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 1 / 3, y: 2 / 3, width: 1 / 3, height: 1 / 3 },
      { x: 2 / 3, y: 2 / 3, width: 1 / 3, height: 1 / 3 },
    ],
  },
];

export function resolveCollageLayout(layoutId: string, uploadedCount: number): CollageLayout {
  if (layoutId === 'auto-bento') {
    const count = Math.max(2, Math.min(16, uploadedCount || 4));
    return {
      id: 'auto-bento',
      name: `Auto Bento (${count})`,
      photoCount: count,
      isDynamic: true,
      slots: buildDynamicBentoSlots(count),
    };
  }

  return (
    STATIC_COLLAGE_LAYOUTS.find((l) => l.id === layoutId) ??
    STATIC_COLLAGE_LAYOUTS.find((l) => l.id === '4-grid-2x2') ??
    STATIC_COLLAGE_LAYOUTS[0]
  );
}

export function pickDefaultLayoutIdForCount(count: number): string {
  if (count <= 2) return '2-side-by-side';
  if (count === 3) return '3-left-hero';
  if (count === 4) return '4-grid-2x2';
  if (count === 5) return '5-two-top-three-bottom';
  if (count === 6) return '6-grid-3x2';
  if (count === 7) return '7-bento-split';
  if (count === 8) return '8-grid-4x2';
  if (count === 9) return '9-grid-3x3';
  return 'auto-bento';
}

export function computeCollageOutputDimensions(
  aspectId: CollageAspectId,
  resolutionPreset: CollageResolutionPreset,
  customWidth: number,
  customHeight: number
): { width: number; height: number } {
  if (aspectId === 'custom') {
    return {
      width: Math.max(100, Math.min(6000, Math.round(customWidth || 1080))),
      height: Math.max(100, Math.min(6000, Math.round(customHeight || 1080))),
    };
  }

  const preset =
    COLLAGE_ASPECT_PRESETS.find((p) => p.id === aspectId) ?? COLLAGE_ASPECT_PRESETS[0];
  const ratio = preset.ratio;

  if (ratio >= 1) {
    const width = resolutionPreset;
    const height = Math.max(100, Math.round(resolutionPreset / ratio));
    return { width, height };
  }
  const height = resolutionPreset;
  const width = Math.max(100, Math.round(resolutionPreset * ratio));
  return { width, height };
}

export interface ComputedSlotBox {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CollageGeometry {
  contentRect: { x: number; y: number; width: number; height: number };
  captionBox: { x: number; y: number; width: number; height: number } | null;
  slotBoxes: ComputedSlotBox[];
  scaleFactor: number;
  gapPx: number;
  paddingPx: number;
  radiusPx: number;
  captionFontPx: number;
}

/**
 * Computes exact pixel slot rectangles inside a target canvas dimension,
 * maintaining uniform interior gaps across arbitrary fractional layouts.
 */
export function computeCollageGeometry(
  canvasWidth: number,
  canvasHeight: number,
  slots: CollageSlotRect[],
  style: CollageStyleConfig
): CollageGeometry {
  const scaleFactor = Math.min(canvasWidth, canvasHeight) / 1080;
  const paddingPx = Math.max(0, style.padding * scaleFactor);
  const gapPx = Math.max(0, style.gap * scaleFactor);
  const radiusPx = Math.max(0, style.cornerRadius * scaleFactor);
  const captionFontPx = Math.max(12, Math.round(style.caption.fontSize * scaleFactor));

  const showCaption = style.caption.enabled && style.caption.text.trim().length > 0;
  const captionBandHeight = showCaption ? Math.round(captionFontPx * 1.9 + gapPx * 0.5) : 0;

  const innerX = paddingPx;
  const innerW = Math.max(20, canvasWidth - paddingPx * 2);
  const innerY = paddingPx;
  const innerH = Math.max(20, canvasHeight - paddingPx * 2);

  let contentY = innerY;
  let contentH = innerH;
  let captionBox: CollageGeometry['captionBox'] = null;

  if (showCaption && innerH > captionBandHeight + 24) {
    if (style.caption.position === 'top') {
      captionBox = { x: innerX, y: innerY, width: innerW, height: captionBandHeight };
      contentY = innerY + captionBandHeight;
      contentH = innerH - captionBandHeight;
    } else {
      contentH = innerH - captionBandHeight;
      captionBox = {
        x: innerX,
        y: innerY + contentH,
        width: innerW,
        height: captionBandHeight,
      };
    }
  }

  const slotBoxes: ComputedSlotBox[] = slots.map((slot, index) => {
    const left = innerX + slot.x * (innerW + gapPx);
    const right = innerX + (slot.x + slot.width) * (innerW + gapPx) - gapPx;
    const top = contentY + slot.y * (contentH + gapPx);
    const bottom = contentY + (slot.y + slot.height) * (contentH + gapPx) - gapPx;

    const width = Math.max(4, right - left);
    const height = Math.max(4, bottom - top);

    return { index, x: left, y: top, width, height };
  });

  return {
    contentRect: { x: innerX, y: contentY, width: innerW, height: contentH },
    captionBox,
    slotBoxes,
    scaleFactor,
    gapPx,
    paddingPx,
    radiusPx,
    captionFontPx,
  };
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  if (r === 0) {
    ctx.rect(x, y, width, height);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Computes cover-fit metrics and available pan slack for a slot and image.
 */
export function computeSlotCoverMetrics(
  slotW: number,
  slotH: number,
  imgW: number,
  imgH: number,
  rotationDeg: number,
  zoom: number
) {
  const normalizedRot = ((rotationDeg % 360) + 360) % 360;
  const rotated90 = normalizedRot === 90 || normalizedRot === 270;
  const effW = rotated90 ? imgH : imgW;
  const effH = rotated90 ? imgW : imgH;

  const baseCoverScale = Math.max(slotW / Math.max(1, effW), slotH / Math.max(1, effH));
  const clampedZoom = Math.max(1, Math.min(3, zoom));
  const drawScale = baseCoverScale * clampedZoom;

  const drawnW = effW * drawScale;
  const drawnH = effH * drawScale;

  const maxOffsetX = Math.max(0, (drawnW - slotW) / 2);
  const maxOffsetY = Math.max(0, (drawnH - slotH) / 2);

  return {
    effW,
    effH,
    drawScale,
    maxOffsetX,
    maxOffsetY,
  };
}

export interface RenderCollageOptions {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  pixelRatio?: number;
  layout: CollageLayout;
  slotStates: CollageSlotState[];
  assetsById: Map<string, CollageImageAsset>;
  style: CollageStyleConfig;
  selectedSlotIndex?: number | null;
  showSlotHints?: boolean;
  outputFormatHint?: ImageOutputFormat;
}

/**
 * Renders the full collage composition onto any HTMLCanvasElement (preview or high-res export).
 */
export function renderCollageToCanvas({
  canvas,
  width,
  height,
  pixelRatio = 1,
  layout,
  slotStates,
  assetsById,
  style,
  selectedSlotIndex = null,
  showSlotHints = false,
  outputFormatHint,
}: RenderCollageOptions): CollageGeometry {
  canvas.width = Math.max(1, Math.round(width * pixelRatio));
  canvas.height = Math.max(1, Math.round(height * pixelRatio));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return computeCollageGeometry(width, height, layout.slots, style);
  }

  ctx.save();
  ctx.scale(pixelRatio, pixelRatio);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, width, height);

  // 1. Background
  const effectiveBgMode =
    outputFormatHint === 'image/jpeg' && style.backgroundMode === 'transparent'
      ? 'solid'
      : style.backgroundMode;

  if (effectiveBgMode === 'solid') {
    ctx.fillStyle =
      style.backgroundMode === 'transparent' && outputFormatHint === 'image/jpeg'
        ? '#ffffff'
        : style.backgroundColor;
    ctx.fillRect(0, 0, width, height);
  } else if (effectiveBgMode === 'gradient') {
    const gradPreset =
      COLLAGE_GRADIENT_PRESETS.find((g) => g.id === style.gradientId) ??
      COLLAGE_GRADIENT_PRESETS[0];
    const rad = (gradPreset.angleDeg * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const len = Math.sqrt(width * width + height * height) / 2;
    const dx = Math.cos(rad) * len;
    const dy = Math.sin(rad) * len;
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    grad.addColorStop(0, gradPreset.from);
    grad.addColorStop(1, gradPreset.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  const geometry = computeCollageGeometry(width, height, layout.slots, style);

  // 2. Render each slot
  for (const box of geometry.slotBoxes) {
    const slotState = slotStates[box.index] ?? {
      imageId: null,
      zoom: 1,
      panX: 0,
      panY: 0,
      rotationDeg: 0,
      flipH: false,
    };
    const asset = slotState.imageId ? assetsById.get(slotState.imageId) : undefined;

    // Optional drop shadow behind filled rounded tile
    if (style.shadow && asset) {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
      ctx.shadowBlur = Math.max(4, 18 * geometry.scaleFactor);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(2, 6 * geometry.scaleFactor);
      ctx.fillStyle = effectiveBgMode === 'transparent' ? '#ffffff' : 'rgba(255,255,255,0.95)';
      traceRoundedRect(ctx, box.x, box.y, box.width, box.height, geometry.radiusPx);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    traceRoundedRect(ctx, box.x, box.y, box.width, box.height, geometry.radiusPx);
    ctx.clip();

    if (asset) {
      const { drawScale, maxOffsetX, maxOffsetY } = computeSlotCoverMetrics(
        box.width,
        box.height,
        asset.width,
        asset.height,
        slotState.rotationDeg,
        slotState.zoom
      );

      const centerX = box.x + box.width / 2 + slotState.panX * maxOffsetX;
      const centerY = box.y + box.height / 2 + slotState.panY * maxOffsetY;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate((slotState.rotationDeg * Math.PI) / 180);
      if (slotState.flipH) {
        ctx.scale(-1, 1);
      }
      ctx.scale(drawScale, drawScale);
      ctx.drawImage(
        asset.image,
        -asset.width / 2,
        -asset.height / 2,
        asset.width,
        asset.height
      );
      ctx.restore();
    } else if (showSlotHints) {
      // Preview placeholder tile
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fillRect(box.x, box.y, box.width, box.height);

      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      traceRoundedRect(
        ctx,
        box.x + 2,
        box.y + 2,
        Math.max(4, box.width - 4),
        Math.max(4, box.height - 4),
        Math.max(0, geometry.radiusPx - 2)
      );
      ctx.stroke();
      ctx.restore();

      const fontSize = Math.max(11, Math.min(18, Math.round(Math.min(box.width, box.height) * 0.16)));
      ctx.fillStyle = 'rgba(100, 116, 139, 0.9)';
      ctx.font = `600 ${fontSize}px Poppins, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${box.index + 1}`, box.x + box.width / 2, box.y + box.height / 2);
    }

    ctx.restore();

    // Active slot highlight outline in interactive preview mode only
    if (showSlotHints && selectedSlotIndex === box.index) {
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5;
      traceRoundedRect(
        ctx,
        box.x + 1.25,
        box.y + 1.25,
        Math.max(2, box.width - 2.5),
        Math.max(2, box.height - 2.5),
        Math.max(0, geometry.radiusPx - 1)
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Optional top / bottom text caption
  if (geometry.captionBox && style.caption.enabled && style.caption.text.trim()) {
    ctx.save();
    ctx.fillStyle = style.caption.color;
    ctx.font = `600 ${geometry.captionFontPx}px Poppins, "Noto Sans Bengali", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textY = geometry.captionBox.y + geometry.captionBox.height / 2;
    ctx.fillText(
      style.caption.text.trim(),
      geometry.captionBox.x + geometry.captionBox.width / 2,
      textY,
      Math.max(40, geometry.captionBox.width - 12)
    );
    ctx.restore();
  }

  ctx.restore();
  return geometry;
}

/**
 * Generates an offscreen high-resolution collage Blob ready for download or clipboard copy.
 */
export async function exportCollageBlob(options: {
  width: number;
  height: number;
  layout: CollageLayout;
  slotStates: CollageSlotState[];
  assetsById: Map<string, CollageImageAsset>;
  style: CollageStyleConfig;
  format: ImageOutputFormat;
  qualityPercent: number;
}): Promise<Blob> {
  const offscreen = document.createElement('canvas');
  renderCollageToCanvas({
    canvas: offscreen,
    width: options.width,
    height: options.height,
    pixelRatio: 1,
    layout: options.layout,
    slotStates: options.slotStates,
    assetsById: options.assetsById,
    style: options.style,
    selectedSlotIndex: null,
    showSlotHints: false,
    outputFormatHint: options.format,
  });

  const q =
    options.format === 'image/png'
      ? undefined
      : Math.max(0.1, Math.min(1, options.qualityPercent / 100));

  return new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to export collage canvas.'));
          return;
        }
        resolve(blob);
      },
      options.format,
      q
    );
  });
}
