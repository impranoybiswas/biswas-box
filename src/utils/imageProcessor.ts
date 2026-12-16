/**
 * Pure client-side HTML5 Canvas image processing helpers:
 * resize, rotate/flip, crop, format conversion, and binary-search KB compression.
 */

export type ImageOutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export interface NormalizedCropRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export interface TransformOptions {
  rotationDeg: number; // -180..180
  flipH: boolean;
  flipV: boolean;
  fillBg?: string;
}

export interface OutputRenderOptions {
  crop: NormalizedCropRect;
  targetWidth: number;
  targetHeight: number;
  format: ImageOutputFormat;
  backgroundColor: string;
}

export interface TargetCompressionResult {
  blob: Blob;
  quality: number; // 0.01..1
  targetReached: boolean;
}

export const FULL_CROP_RECT: NormalizedCropRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export const FORMAT_META: Record<
  ImageOutputFormat,
  { label: string; ext: string; supportsQuality: boolean }
> = {
  'image/jpeg': { label: 'JPG / JPEG', ext: 'jpg', supportsQuality: true },
  'image/png': { label: 'PNG', ext: 'png', supportsQuality: false },
  'image/webp': { label: 'WebP', ext: 'webp', supportsQuality: true },
};

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 1 : 2)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function inferOutputFormat(mimeType: string): ImageOutputFormat {
  if (mimeType === 'image/png') return 'image/png';
  if (mimeType === 'image/webp') return 'image/webp';
  return 'image/jpeg';
}

export function loadImageFromFile(file: File): Promise<{
  image: HTMLImageElement;
  objectUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        image: img,
        objectUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Computes the bounding box dimensions of a WxH image rotated by rotationDeg.
 */
export function getRotatedDimensions(
  width: number,
  height: number,
  rotationDeg: number
): { width: number; height: number } {
  const normalized = ((rotationDeg % 360) + 360) % 360;
  if (normalized === 0 || normalized === 180) {
    return { width, height };
  }
  if (normalized === 90 || normalized === 270) {
    return { width: height, height: width };
  }
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: Math.max(1, Math.round(width * cos + height * sin)),
    height: Math.max(1, Math.round(width * sin + height * cos)),
  };
}

/**
 * Stage 1: Renders rotation & flip onto an intermediate HTMLCanvasElement.
 */
export function renderTransformedCanvas(
  image: HTMLImageElement,
  options: TransformOptions
): HTMLCanvasElement {
  const srcW = Math.max(1, image.naturalWidth || image.width);
  const srcH = Math.max(1, image.naturalHeight || image.height);
  const { width: outW, height: outH } = getRotatedDimensions(
    srcW,
    srcH,
    options.rotationDeg
  );

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (options.fillBg) {
    ctx.fillStyle = options.fillBg;
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((options.rotationDeg * Math.PI) / 180);
  ctx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  return canvas;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0, Math.min(1, value));
}

export function clampNormalizedCrop(crop: NormalizedCropRect): NormalizedCropRect {
  const x = clampUnit(crop.x);
  const y = clampUnit(crop.y);
  const width = Math.max(0.02, Math.min(1 - x, crop.width));
  const height = Math.max(0.02, Math.min(1 - y, crop.height));
  return { x, y, width, height };
}

/**
 * Computes an anchored crop box that matches targetAspect (width / height) inside an image.
 * anchorX: 0 = left, 0.5 = center, 1 = right
 * anchorY: 0 = top, 0.5 = middle, 1 = bottom
 */
export function computeAnchoredAspectCrop(
  imageWidth: number,
  imageHeight: number,
  targetAspect: number,
  anchorX = 0.5,
  anchorY = 0.5
): NormalizedCropRect {
  if (imageWidth <= 0 || imageHeight <= 0 || targetAspect <= 0) {
    return { ...FULL_CROP_RECT };
  }
  const currentAspect = imageWidth / imageHeight;
  if (Math.abs(currentAspect - targetAspect) < 0.005) {
    return { ...FULL_CROP_RECT };
  }

  const ax = clampUnit(anchorX);
  const ay = clampUnit(anchorY);

  if (currentAspect > targetAspect) {
    // Source is wider than target -> narrow width, position horizontally via anchorX
    const normW = (imageHeight * targetAspect) / imageWidth;
    return {
      x: (1 - normW) * ax,
      y: 0,
      width: normW,
      height: 1,
    };
  }

  // Source is taller than target -> shorten height, position vertically via anchorY
  const normH = imageWidth / (imageHeight * targetAspect);
  return {
    x: 0,
    y: (1 - normH) * ay,
    width: 1,
    height: normH,
  };
}

/**
 * Computes a centered crop box that matches targetAspect (width / height) inside an image.
 */
export function computeCenteredAspectCrop(
  imageWidth: number,
  imageHeight: number,
  targetAspect: number
): NormalizedCropRect {
  return computeAnchoredAspectCrop(imageWidth, imageHeight, targetAspect, 0.5, 0.5);
}

/**
 * Stage 2: Crops from transformedCanvas, applies high-quality multi-step resize,
 * and fills transparent background when exporting to JPEG.
 */
export function renderOutputCanvas(
  transformedCanvas: HTMLCanvasElement,
  options: OutputRenderOptions
): HTMLCanvasElement {
  const tw = Math.max(1, transformedCanvas.width);
  const th = Math.max(1, transformedCanvas.height);

  const sx = Math.max(0, Math.min(tw - 1, Math.round(options.crop.x * tw)));
  const sy = Math.max(0, Math.min(th - 1, Math.round(options.crop.y * th)));
  const sw = Math.max(1, Math.min(tw - sx, Math.round(options.crop.width * tw)));
  const sh = Math.max(1, Math.min(th - sy, Math.round(options.crop.height * th)));

  const dstW = Math.max(1, Math.round(options.targetWidth));
  const dstH = Math.max(1, Math.round(options.targetHeight));

  // Extract cropped region first if downscaling > 2x for progressive crispness
  let workingCanvas = document.createElement('canvas');
  workingCanvas.width = sw;
  workingCanvas.height = sh;
  const wCtx = workingCanvas.getContext('2d');
  if (wCtx) {
    wCtx.drawImage(transformedCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }

  let curW = sw;
  let curH = sh;
  while (curW * 0.5 > dstW && curH * 0.5 > dstH) {
    const nextW = Math.max(dstW, Math.round(curW * 0.5));
    const nextH = Math.max(dstH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(workingCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
    workingCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return outCanvas;

  if (options.format === 'image/jpeg') {
    outCtx.fillStyle = options.backgroundColor || '#ffffff';
    outCtx.fillRect(0, 0, dstW, dstH);
  }

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workingCanvas, 0, 0, curW, curH, 0, 0, dstW, dstH);

  return outCanvas;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ImageOutputFormat,
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Browser failed to encode the image.'));
          return;
        }
        resolve(blob);
      },
      format,
      FORMAT_META[format].supportsQuality ? quality : undefined
    );
  });
}

/**
 * Binary-search algorithm using canvas.toBlob() to find the highest JPEG/WebP
 * quality whose output stays strictly at or below targetKb * 1024 bytes.
 */
export async function compressCanvasToTargetKb(
  canvas: HTMLCanvasElement,
  format: 'image/jpeg' | 'image/webp',
  targetKb: number
): Promise<TargetCompressionResult> {
  const targetBytes = Math.max(1024, Math.floor(targetKb * 1024));

  const maxBlob = await canvasToBlob(canvas, format, 1.0);
  if (maxBlob.size <= targetBytes) {
    return { blob: maxBlob, quality: 1.0, targetReached: true };
  }

  const minBlob = await canvasToBlob(canvas, format, 0.01);
  if (minBlob.size > targetBytes) {
    return { blob: minBlob, quality: 0.01, targetReached: false };
  }

  let low = 0.01;
  let high = 1.0;
  let bestBlob = minBlob;
  let bestQuality = 0.01;

  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToBlob(canvas, format, mid);
    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  return {
    blob: bestBlob,
    quality: Math.max(0.01, Math.round(bestQuality * 100) / 100),
    targetReached: true,
  };
}

export function buildDownloadFilename(
  originalName: string,
  width: number,
  height: number,
  format: ImageOutputFormat,
  customSuffix?: string
): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = (dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName)
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const safeBase = base || 'image';
  const ext = FORMAT_META[format].ext;
  const trimmedSuffix = customSuffix?.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
  if (trimmedSuffix) {
    return `${safeBase}-${trimmedSuffix}.${ext}`;
  }
  return `${safeBase}-${Math.round(width)}x${Math.round(height)}.${ext}`;
}

export type BatchCropMode = 'none' | 'aspect-anchor' | 'custom-rect';

export type BatchResizeMode =
  | 'original'
  | 'percentage'
  | 'fit-width'
  | 'fit-height'
  | 'max-bounds'
  | 'exact-crop';

export type BatchFormatOption = 'keep-original' | ImageOutputFormat;

export type BatchCompressionMode = 'quality' | 'target-kb';

export interface BatchEditSettings {
  resizeMode: BatchResizeMode;
  scalePercent: number;
  targetWidth: number;
  targetHeight: number;
  preventUpscale: boolean;
  cropMode: BatchCropMode;
  cropAspectRatio: number; // used when cropMode === 'aspect-anchor' outside exact-crop
  cropAnchorX: number; // 0 (left) .. 0.5 (center) .. 1 (right)
  cropAnchorY: number; // 0 (top) .. 0.5 (middle) .. 1 (bottom)
  customCrop: NormalizedCropRect;
  rotationDeg: number; // 0, 90, 180, -90
  flipH: boolean;
  flipV: boolean;
  format: BatchFormatOption;
  backgroundColor: string;
  compressionMode: BatchCompressionMode;
  quality: number; // 1..100
  targetKb: number;
  convertPngToJpgForTargetKb: boolean;
  filenameSuffix: string;
}

export interface BatchProcessResult {
  blob: Blob;
  width: number;
  height: number;
  format: ImageOutputFormat;
  outputName: string;
  qualityUsed: number; // 1..100
  targetReached: boolean;
}

export function resolveBatchOutputFormat(
  sourceMimeType: string,
  setting: BatchFormatOption
): ImageOutputFormat {
  if (setting === 'keep-original') {
    return inferOutputFormat(sourceMimeType);
  }
  return setting;
}

export function computeBatchTargetGeometry(
  transformedW: number,
  transformedH: number,
  settings: BatchEditSettings
): { crop: NormalizedCropRect; width: number; height: number } {
  const safeW = Math.max(1, transformedW);
  const safeH = Math.max(1, transformedH);

  // Exact crop resize mode outputs fixed W x H using either anchored aspect crop or user's custom crop frame
  if (settings.resizeMode === 'exact-crop') {
    const reqW = Math.max(1, Math.round(settings.targetWidth || safeW));
    const reqH = Math.max(1, Math.round(settings.targetHeight || safeH));
    const crop =
      settings.cropMode === 'custom-rect'
        ? clampNormalizedCrop(settings.customCrop)
        : computeAnchoredAspectCrop(
            safeW,
            safeH,
            reqW / reqH,
            settings.cropAnchorX,
            settings.cropAnchorY
          );
    return {
      crop,
      width: reqW,
      height: reqH,
    };
  }

  let crop: NormalizedCropRect = { ...FULL_CROP_RECT };
  if (settings.cropMode === 'aspect-anchor') {
    crop = computeAnchoredAspectCrop(
      safeW,
      safeH,
      settings.cropAspectRatio > 0 ? settings.cropAspectRatio : 1,
      settings.cropAnchorX,
      settings.cropAnchorY
    );
  } else if (settings.cropMode === 'custom-rect') {
    crop = clampNormalizedCrop(settings.customCrop);
  }

  const croppedW = Math.max(1, Math.round(crop.width * safeW));
  const croppedH = Math.max(1, Math.round(crop.height * safeH));

  switch (settings.resizeMode) {
    case 'original':
      return {
        crop,
        width: croppedW,
        height: croppedH,
      };

    case 'percentage': {
      const pct = Math.max(10, Math.min(300, settings.scalePercent || 100));
      const effectivePct = settings.preventUpscale ? Math.min(100, pct) : pct;
      return {
        crop,
        width: Math.max(1, Math.round((croppedW * effectivePct) / 100)),
        height: Math.max(1, Math.round((croppedH * effectivePct) / 100)),
      };
    }

    case 'fit-width': {
      const reqW = Math.max(1, Math.round(settings.targetWidth || croppedW));
      const w = settings.preventUpscale ? Math.min(croppedW, reqW) : reqW;
      const h = Math.max(1, Math.round((w * croppedH) / croppedW));
      return {
        crop,
        width: w,
        height: h,
      };
    }

    case 'fit-height': {
      const reqH = Math.max(1, Math.round(settings.targetHeight || croppedH));
      const h = settings.preventUpscale ? Math.min(croppedH, reqH) : reqH;
      const w = Math.max(1, Math.round((h * croppedW) / croppedH));
      return {
        crop,
        width: w,
        height: h,
      };
    }

    case 'max-bounds': {
      const maxW = Math.max(1, Math.round(settings.targetWidth || croppedW));
      const maxH = Math.max(1, Math.round(settings.targetHeight || croppedH));
      const ratio = Math.min(maxW / croppedW, maxH / croppedH);
      const scale = settings.preventUpscale ? Math.min(1, ratio) : ratio;
      return {
        crop,
        width: Math.max(1, Math.round(croppedW * scale)),
        height: Math.max(1, Math.round(croppedH * scale)),
      };
    }
  }
}

/**
 * Processes a single File cleanly for batch execution and revokes temporary URLs immediately.
 */
export async function processBatchImage(
  file: File,
  settings: BatchEditSettings
): Promise<BatchProcessResult> {
  const loaded = await loadImageFromFile(file);
  try {
    let outputFormat = resolveBatchOutputFormat(
      file.type || 'image/jpeg',
      settings.format
    );

    if (
      settings.compressionMode === 'target-kb' &&
      outputFormat === 'image/png' &&
      settings.convertPngToJpgForTargetKb
    ) {
      outputFormat = 'image/jpeg';
    }

    const transformedCanvas = renderTransformedCanvas(loaded.image, {
      rotationDeg: settings.rotationDeg,
      flipH: settings.flipH,
      flipV: settings.flipV,
      fillBg: outputFormat === 'image/jpeg' ? settings.backgroundColor : undefined,
    });

    const { crop, width, height } = computeBatchTargetGeometry(
      transformedCanvas.width,
      transformedCanvas.height,
      settings
    );

    const outputCanvas = renderOutputCanvas(transformedCanvas, {
      crop,
      targetWidth: width,
      targetHeight: height,
      format: outputFormat,
      backgroundColor: settings.backgroundColor,
    });

    const qualityNorm = Math.max(0.01, Math.min(1, (settings.quality || 90) / 100));

    let blob: Blob;
    let qualityUsed = Math.round(qualityNorm * 100);
    let targetReached = true;

    if (
      settings.compressionMode === 'target-kb' &&
      FORMAT_META[outputFormat].supportsQuality &&
      settings.targetKb > 0
    ) {
      const compressed = await compressCanvasToTargetKb(
        outputCanvas,
        outputFormat as 'image/jpeg' | 'image/webp',
        settings.targetKb
      );
      blob = compressed.blob;
      qualityUsed = Math.round(compressed.quality * 100);
      targetReached = compressed.targetReached;
    } else {
      blob = await canvasToBlob(outputCanvas, outputFormat, qualityNorm);
      qualityUsed = FORMAT_META[outputFormat].supportsQuality
        ? Math.round(qualityNorm * 100)
        : 100;
    }

    return {
      blob,
      width: outputCanvas.width,
      height: outputCanvas.height,
      format: outputFormat,
      outputName: buildDownloadFilename(
        file.name,
        outputCanvas.width,
        outputCanvas.height,
        outputFormat,
        settings.filenameSuffix
      ),
      qualityUsed,
      targetReached,
    };
  } finally {
    URL.revokeObjectURL(loaded.objectUrl);
  }
}
