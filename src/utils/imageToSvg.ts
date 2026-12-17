import ImageTracer, { type ImageTracerOptions } from 'imagetracerjs';

export type VectorPresetId =
  | 'logo'
  | 'signature'
  | 'poster'
  | 'detailed'
  | 'sketch';

export interface VectorTracingConfig {
  presetId: VectorPresetId | 'custom';
  numberOfColors: number; // 2..64
  ltres: number; // 0.1..5.0
  qtres: number; // 0.1..5.0
  pathomit: number; // 0..64
  blurradius: number; // 0..5
  strokewidth: number; // 0, 0.5, 1, 1.5
  grayscaleThreshold: boolean;
  thresholdLevel: number; // 30..225
  invertColors: boolean;
  excludeWhiteBg: boolean;
  whiteTolerance: number; // 210..254
  maxDimension: number; // max width/height in px before tracing
}

export interface VectorPresetDefinition {
  id: VectorPresetId;
  label: string;
  description: string;
  config: Omit<VectorTracingConfig, 'presetId' | 'maxDimension'>;
}

export interface VectorTraceResult {
  svgString: string;
  svgByteSize: number;
  originalByteSize: number;
  width: number;
  height: number;
  pathCount: number;
  colorCount: number;
  durationMs: number;
  downscaled: boolean;
}

export const VECTOR_PRESETS: VectorPresetDefinition[] = [
  {
    id: 'logo',
    label: 'Logo / Flat Icon',
    description: 'Sharp corners, clean curves & compact palette',
    config: {
      numberOfColors: 6,
      ltres: 0.7,
      qtres: 0.7,
      pathomit: 10,
      blurradius: 0,
      strokewidth: 0,
      grayscaleThreshold: false,
      thresholdLevel: 128,
      invertColors: false,
      excludeWhiteBg: true,
      whiteTolerance: 242,
    },
  },
  {
    id: 'signature',
    label: 'B&W / Signature',
    description: 'High-contrast 2-tone threshold for signatures & stamps',
    config: {
      numberOfColors: 2,
      ltres: 0.4,
      qtres: 0.5,
      pathomit: 6,
      blurradius: 0,
      strokewidth: 0,
      grayscaleThreshold: true,
      thresholdLevel: 138,
      invertColors: false,
      excludeWhiteBg: true,
      whiteTolerance: 240,
    },
  },
  {
    id: 'poster',
    label: 'Poster / Illustration',
    description: 'Balanced 16-color smooth vector illustration',
    config: {
      numberOfColors: 16,
      ltres: 1.0,
      qtres: 1.2,
      pathomit: 8,
      blurradius: 1,
      strokewidth: 0.5,
      grayscaleThreshold: false,
      thresholdLevel: 128,
      invertColors: false,
      excludeWhiteBg: false,
      whiteTolerance: 242,
    },
  },
  {
    id: 'detailed',
    label: 'Detailed Photo',
    description: 'Higher color fidelity and fine geometric detail',
    config: {
      numberOfColors: 32,
      ltres: 0.8,
      qtres: 0.8,
      pathomit: 4,
      blurradius: 1,
      strokewidth: 0.5,
      grayscaleThreshold: false,
      thresholdLevel: 128,
      invertColors: false,
      excludeWhiteBg: false,
      whiteTolerance: 242,
    },
  },
  {
    id: 'sketch',
    label: 'Sketch / Line Art',
    description: 'Simplified ink paths for hand drawings & diagrams',
    config: {
      numberOfColors: 4,
      ltres: 1.4,
      qtres: 1.8,
      pathomit: 12,
      blurradius: 1,
      strokewidth: 0,
      grayscaleThreshold: true,
      thresholdLevel: 145,
      invertColors: false,
      excludeWhiteBg: true,
      whiteTolerance: 240,
    },
  },
];

export const DEFAULT_VECTOR_CONFIG: VectorTracingConfig = {
  presetId: 'logo',
  ...VECTOR_PRESETS[0].config,
  maxDimension: 1200,
};

export function getVectorPresetConfig(
  presetId: VectorPresetId,
  maxDimension = 1200
): VectorTracingConfig {
  const found =
    VECTOR_PRESETS.find((p) => p.id === presetId) ?? VECTOR_PRESETS[0];
  return {
    presetId: found.id,
    ...found.config,
    maxDimension,
  };
}

/**
 * Draws the raster image onto an offscreen canvas (downscaling if larger than maxDimension)
 * and applies grayscale threshold / invert preprocessing to ImageData.
 */
export function prepareImageDataForTracing(
  image: HTMLImageElement,
  config: VectorTracingConfig
): { imageData: ImageData; width: number; height: number; downscaled: boolean } {
  const srcW = Math.max(1, image.naturalWidth || image.width);
  const srcH = Math.max(1, image.naturalHeight || image.height);
  const maxDim = Math.max(320, config.maxDimension || 1200);

  const longest = Math.max(srcW, srcH);
  const downscaled = longest > maxDim;
  const scale = downscaled ? maxDim / longest : 1;

  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize HTML5 Canvas 2D context.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  if (config.grayscaleThreshold || config.invertColors) {
    const threshold = Math.max(10, Math.min(245, config.thresholdLevel));

    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha < 16) continue;

      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (config.grayscaleThreshold) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const bw = lum >= threshold ? 255 : 0;
        r = bw;
        g = bw;
        b = bw;
      }

      if (config.invertColors) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }

  return { imageData, width, height, downscaled };
}

/**
 * Strips fully transparent paths and optional near-white background paths,
 * normalizes SVG width/height/viewBox attributes, and counts paths + colors.
 */
export function postProcessSvgMarkup(
  rawSvg: string,
  width: number,
  height: number,
  config: VectorTracingConfig
): { svgString: string; pathCount: number; colorCount: number } {
  const pathRegex = /<path\b[^>]*>/gi;
  const uniqueColors = new Set<string>();
  const keptPaths: string[] = [];

  const whiteCut = Math.max(200, Math.min(254, config.whiteTolerance));

  let match: RegExpExecArray | null;
  while ((match = pathRegex.exec(rawSvg)) !== null) {
    let tag = match[0];

    // Check opacity attribute emitted by imagetracerjs
    const opMatch = /\bopacity="([^"]+)"/i.exec(tag);
    if (opMatch) {
      const opacityVal = Number.parseFloat(opMatch[1]);
      if (Number.isFinite(opacityVal) && opacityVal <= 0.05) {
        continue;
      }
      if (Number.isFinite(opacityVal) && opacityVal >= 0.999) {
        tag = tag.replace(/\s*opacity="[^"]+"/i, '');
      }
    }

    // Check fill="rgb(r,g,b)"
    const fillMatch = /\bfill="rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)"/i.exec(
      tag
    );
    if (fillMatch) {
      const r = Number.parseInt(fillMatch[1], 10);
      const g = Number.parseInt(fillMatch[2], 10);
      const b = Number.parseInt(fillMatch[3], 10);

      if (
        config.excludeWhiteBg &&
        r >= whiteCut &&
        g >= whiteCut &&
        b >= whiteCut
      ) {
        continue;
      }

      uniqueColors.add(`rgb(${r},${g},${b})`);
    }

    // Remove redundant zero-width strokes for cleaner markup
    if (config.strokewidth <= 0) {
      tag = tag
        .replace(/\s*stroke="[^"]*"/gi, '')
        .replace(/\s*stroke-width="[^"]*"/gi, '');
    }

    keptPaths.push(tag);
  }

  const svgHeader = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  const svgString =
    keptPaths.length > 0
      ? `${svgHeader}\n  ${keptPaths.join('\n  ')}\n</svg>`
      : `${svgHeader}</svg>`;

  return {
    svgString,
    pathCount: keptPaths.length,
    colorCount: uniqueColors.size,
  };
}

/**
 * Traces a loaded HTMLImageElement into pure vector <svg> markup entirely client-side.
 */
export function traceImageToSvg(
  image: HTMLImageElement,
  originalByteSize: number,
  config: VectorTracingConfig
): VectorTraceResult {
  const start = performance.now();

  const { imageData, width, height, downscaled } = prepareImageDataForTracing(
    image,
    config
  );

  const tracerOptions: ImageTracerOptions = {
    ltres: Math.max(0.1, config.ltres),
    qtres: Math.max(0.1, config.qtres),
    pathomit: Math.max(0, Math.round(config.pathomit)),
    rightangleenhance: config.presetId === 'logo' || config.presetId === 'signature',
    colorsampling: 2,
    numberofcolors: Math.max(2, Math.min(64, Math.round(config.numberOfColors))),
    colorquantcycles: 3,
    layering: 0,
    strokewidth: Math.max(0, config.strokewidth),
    linefilter: config.presetId === 'sketch',
    scale: 1,
    roundcoords: 1,
    viewbox: true,
    desc: false,
    blurradius: Math.max(0, Math.min(5, Math.round(config.blurradius))),
    blurdelta: 20,
  };

  // Use deterministic pure B&W palette when 2-color threshold mode is active
  if (config.grayscaleThreshold && tracerOptions.numberofcolors === 2) {
    tracerOptions.pal = [
      { r: 0, g: 0, b: 0, a: 255 },
      { r: 255, g: 255, b: 255, a: 255 },
    ];
  }

  const rawSvg = ImageTracer.imagedataToSVG(imageData, tracerOptions);
  const { svgString, pathCount, colorCount } = postProcessSvgMarkup(
    rawSvg,
    width,
    height,
    config
  );

  const durationMs = Math.max(1, Math.round(performance.now() - start));
  const svgByteSize = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  }).size;

  return {
    svgString,
    svgByteSize,
    originalByteSize,
    width,
    height,
    pathCount,
    colorCount,
    durationMs,
    downscaled,
  };
}

export function buildSvgFilename(originalName: string): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = (dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName)
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'image'}-vector.svg`;
}

export function formatSvgBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
