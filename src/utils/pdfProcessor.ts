/**
 * Privacy-first, 100% client-side PDF processing utilities powered by
 * pdf-lib, pdfjs-dist, and jszip.
 */

import JSZip from 'jszip';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';

// Dynamically import pdfjs-dist only in the browser so Next.js SSR never evaluates browser globals.
async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (typeof window !== 'undefined') {
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }
  return pdfjs;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatPdfError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (
    lower.includes('encrypted') ||
    lower.includes('password') ||
    lower.includes('passwordexception')
  ) {
    return 'This PDF is password-protected or encrypted. Please unlock it first before loading it here.';
  }
  if (lower.includes('invalid pdf') || lower.includes('no pdf header')) {
    return 'The selected file is not a valid or readable PDF document.';
  }
  return msg || 'Unable to process this PDF file.';
}

export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return { r: 0.06, g: 0.09, b: 0.16 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return { r: 0.06, g: 0.09, b: 0.16 };
  }
  return { r, g, b };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Defer revocation slightly so the browser download stream starts cleanly
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadUint8Pdf(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes);
  downloadBlob(new Blob([copy], { type: 'application/pdf' }), filename);
}

// ---------------------------------------------------------------------------
// 1. Load PDF Metadata + Render Visual Thumbnails
// ---------------------------------------------------------------------------

export interface LoadedPdfPageThumb {
  pageIndex: number; // 0-based
  thumbnailUrl: string; // data URL (image/jpeg) for lightweight preview
  widthPt: number;
  heightPt: number;
}

export interface LoadedPdfDocument {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
  thumbnails: LoadedPdfPageThumb[];
}

export async function loadPdfWithThumbnails(
  file: File,
  thumbScale = 0.45,
  onProgress?: (completed: number, total: number) => void
): Promise<LoadedPdfDocument> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Verify editability / encryption upfront with pdf-lib
  try {
    const checkDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const count = checkDoc.getPageCount();
    if (count === 0) {
      throw new Error('This PDF contains 0 pages.');
    }
  } catch (err) {
    throw new Error(formatPdfError(err));
  }

  const pdfjs = await getPdfJs();
  // Pass a fresh slice so worker transfer never detaches `bytes`
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdfProxy = await loadingTask.promise;

  try {
    const total = pdfProxy.numPages;
    const thumbnails: LoadedPdfPageThumb[] = [];

    for (let p = 1; p <= total; p++) {
      const page = await pdfProxy.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: thumbScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      thumbnails.push({
        pageIndex: p - 1,
        thumbnailUrl: canvas.toDataURL('image/jpeg', 0.82),
        widthPt: baseViewport.width,
        heightPt: baseViewport.height,
      });

      page.cleanup();
      onProgress?.(p, total);
    }

    return {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      size: file.size,
      pageCount: total,
      bytes,
      thumbnails,
    };
  } catch (err) {
    throw new Error(formatPdfError(err));
  } finally {
    await pdfProxy.cleanup();
    await loadingTask.destroy();
  }
}

export async function renderSinglePagePreview(
  bytes: Uint8Array,
  pageNumber = 1,
  scale = 1.25
): Promise<{ dataUrl: string; width: number; height: number; widthPt: number; heightPt: number }> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdfProxy = await loadingTask.promise;

  try {
    const clampedPage = Math.max(1, Math.min(pdfProxy.numPages, pageNumber));
    const page = await pdfProxy.getPage(clampedPage);
    const baseViewport = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport,
    }).promise;

    const dataUrl = canvas.toDataURL('image/png');
    page.cleanup();
    return {
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      widthPt: baseViewport.width,
      heightPt: baseViewport.height,
    };
  } finally {
    await pdfProxy.cleanup();
    await loadingTask.destroy();
  }
}

// ---------------------------------------------------------------------------
// 2. Mode 1: Organize, Reorder, Rotate & Merge
// ---------------------------------------------------------------------------

export interface OrganizePageItem {
  uid: string;
  sourceDocId: string;
  fileIndex: number;
  fileName: string;
  pageIndex: number; // 0-based page inside sourceDoc
  thumbnailUrl: string;
  rotation: 0 | 90 | 180 | 270;
}

export async function mergeOrganizedPages(
  sourceDocsById: Record<string, LoadedPdfDocument>,
  pages: OrganizePageItem[]
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('Select at least one page to generate a PDF.');
  }

  const outDoc = await PDFDocument.create();
  const loadedSourceCache = new Map<string, PDFDocument>();

  for (const item of pages) {
    const srcMeta = sourceDocsById[item.sourceDocId];
    if (!srcMeta) continue;

    let srcDoc = loadedSourceCache.get(item.sourceDocId);
    if (!srcDoc) {
      srcDoc = await PDFDocument.load(srcMeta.bytes);
      loadedSourceCache.set(item.sourceDocId, srcDoc);
    }

    const [copiedPage] = await outDoc.copyPages(srcDoc, [item.pageIndex]);
    if (item.rotation !== 0) {
      const currentAngle = copiedPage.getRotation().angle;
      copiedPage.setRotation(degrees((currentAngle + item.rotation) % 360));
    }
    outDoc.addPage(copiedPage);
  }

  return await outDoc.save();
}

// ---------------------------------------------------------------------------
// 3. Mode 2: Split & Extract
// ---------------------------------------------------------------------------

export function parsePageRanges(
  rawInput: string,
  totalPages: number
): { pages: number[]; error?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { pages: [], error: 'Enter page numbers or ranges (e.g. 1-3, 5, 8-10).' };
  }

  const pageSet = new Set<number>();
  const tokens = trimmed.split(',').map((t) => t.trim()).filter(Boolean);

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p < 1 || p > totalPages) {
        return {
          pages: [],
          error: `Page ${p} is out of bounds (document has ${totalPages} pages).`,
        };
      }
      pageSet.add(p);
    } else if (/^\d+\s*-\s*\d+$/.test(token)) {
      const [startStr, endStr] = token.split('-').map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages || start > end) {
        return {
          pages: [],
          error: `Invalid range "${token}" for a ${totalPages}-page document.`,
        };
      }
      for (let p = start; p <= end; p++) {
        pageSet.add(p);
      }
    } else {
      return {
        pages: [],
        error: `Invalid syntax "${token}". Use formats like 1-3, 5, 8-10.`,
      };
    }
  }

  return { pages: Array.from(pageSet).sort((a, b) => a - b) };
}

export async function extractSelectedPagesPdf(
  sourceBytes: Uint8Array,
  oneBasedPages: number[]
): Promise<Uint8Array> {
  if (oneBasedPages.length === 0) {
    throw new Error('Select at least one page to extract.');
  }

  const srcDoc = await PDFDocument.load(sourceBytes);
  const outDoc = await PDFDocument.create();
  const zeroBased = oneBasedPages.map((p) => p - 1);
  const copied = await outDoc.copyPages(srcDoc, zeroBased);
  for (const page of copied) {
    outDoc.addPage(page);
  }
  return await outDoc.save();
}

export async function splitPdfIntoZip(
  sourceBytes: Uint8Array,
  baseName: string,
  intervalPages = 1
): Promise<Blob> {
  const srcDoc = await PDFDocument.load(sourceBytes);
  const total = srcDoc.getPageCount();
  const step = Math.max(1, Math.round(intervalPages));
  const cleanBase = baseName.replace(/\.pdf$/i, '') || 'document';
  const zip = new JSZip();

  for (let startIdx = 0; startIdx < total; startIdx += step) {
    const endIdx = Math.min(total - 1, startIdx + step - 1);
    const chunkDoc = await PDFDocument.create();
    const indices: number[] = [];
    for (let i = startIdx; i <= endIdx; i++) {
      indices.push(i);
    }
    const copied = await chunkDoc.copyPages(srcDoc, indices);
    for (const p of copied) {
      chunkDoc.addPage(p);
    }
    const chunkBytes = await chunkDoc.save();

    const suffix =
      startIdx === endIdx
        ? `page-${String(startIdx + 1).padStart(3, '0')}`
        : `pages-${startIdx + 1}-${endIdx + 1}`;
    zip.file(`${cleanBase}-${suffix}.pdf`, chunkBytes);
  }

  return await zip.generateAsync({ type: 'blob' });
}

// ---------------------------------------------------------------------------
// 4. Mode 3A: Images -> PDF
// ---------------------------------------------------------------------------

export type PdfPageSizePreset = 'a4' | 'letter' | 'legal' | 'fit';
export type PdfOrientation = 'portrait' | 'landscape' | 'auto';
export type PdfMarginPreset = 'none' | 'small' | 'normal';
export type PdfImageFit = 'contain' | 'cover';

export interface ImageToPdfItem {
  id: string;
  file: File;
  name: string;
  previewUrl: string;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
}

export interface ImagesToPdfOptions {
  pageSize: PdfPageSizePreset;
  orientation: PdfOrientation;
  margin: PdfMarginPreset;
  imageFit: PdfImageFit;
}

const PAGE_DIMENSIONS_PT: Record<Exclude<PdfPageSizePreset, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
};

const MARGIN_PT: Record<PdfMarginPreset, number> = {
  none: 0,
  small: 28.35, // 10mm
  normal: 56.69, // 20mm
};

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = url;
  });
}

async function normalizeImageForPdfEmbed(
  item: ImageToPdfItem
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpg'; width: number; height: number }> {
  const img = await loadHtmlImage(item.previewUrl);
  const rot = item.rotation;
  const swap = rot === 90 || rot === 270;
  const outW = swap ? img.naturalHeight : img.naturalWidth;
  const outH = swap ? img.naturalWidth : img.naturalHeight;

  const isPng = item.file.type === 'image/png';
  // If unrotated native JPEG or PNG, we can embed directly unless WebP/BMP or rotated
  if (rot === 0 && (item.file.type === 'image/jpeg' || isPng)) {
    const raw = new Uint8Array(await item.file.arrayBuffer());
    return {
      bytes: raw,
      format: isPng ? 'png' : 'jpg',
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, outW);
  canvas.height = Math.max(1, outH);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable for image processing.');

  if (!isPng) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();

  const targetMime = isPng ? 'image/png' : 'image/jpeg';
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image export failed.'))),
      targetMime,
      0.92
    );
  });

  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    format: isPng ? 'png' : 'jpg',
    width: canvas.width,
    height: canvas.height,
  };
}

export async function generatePdfFromImages(
  items: ImageToPdfItem[],
  options: ImagesToPdfOptions
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('Add at least one image to generate a PDF.');
  }

  const pdfDoc = await PDFDocument.create();
  const margin = options.pageSize === 'fit' ? 0 : MARGIN_PT[options.margin];

  for (const item of items) {
    const normalized = await normalizeImageForPdfEmbed(item);
    const embedded =
      normalized.format === 'png'
        ? await pdfDoc.embedPng(normalized.bytes)
        : await pdfDoc.embedJpg(normalized.bytes);

    let pageW: number;
    let pageH: number;

    if (options.pageSize === 'fit') {
      pageW = normalized.width;
      pageH = normalized.height;
    } else {
      const [baseW, baseH] = PAGE_DIMENSIONS_PT[options.pageSize];
      const useLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && normalized.width > normalized.height);
      pageW = useLandscape ? baseH : baseW;
      pageH = useLandscape ? baseW : baseH;
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - margin * 2);
    const availH = Math.max(10, pageH - margin * 2);

    const imgAspect = normalized.width / normalized.height;
    const boxAspect = availW / availH;

    let drawW: number;
    let drawH: number;

    if (options.pageSize === 'fit') {
      drawW = pageW;
      drawH = pageH;
    } else if (options.imageFit === 'cover') {
      if (imgAspect > boxAspect) {
        drawH = availH;
        drawW = drawH * imgAspect;
      } else {
        drawW = availW;
        drawH = drawW / imgAspect;
      }
    } else {
      if (imgAspect > boxAspect) {
        drawW = availW;
        drawH = drawW / imgAspect;
      } else {
        drawH = availH;
        drawW = drawH * imgAspect;
      }
    }

    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embedded, { x, y, width: drawW, height: drawH });
  }

  return await pdfDoc.save();
}

// ---------------------------------------------------------------------------
// 4B. Mode 3B: PDF -> Images (PNG / JPG)
// ---------------------------------------------------------------------------

export interface RenderedPdfImage {
  pageNumber: number;
  filename: string;
  objectUrl: string;
  blob: Blob;
  width: number;
  height: number;
}

export async function renderPdfToImageList(
  sourceBytes: Uint8Array,
  baseName: string,
  format: 'png' | 'jpeg',
  dpiScale: 1 | 2 | 3,
  onProgress?: (completed: number, total: number) => void
): Promise<RenderedPdfImage[]> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: sourceBytes.slice() });
  const pdfProxy = await loadingTask.promise;
  const cleanBase = baseName.replace(/\.pdf$/i, '') || 'document';
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';

  try {
    const total = pdfProxy.numPages;
    const results: RenderedPdfImage[] = [];

    for (let p = 1; p <= total; p++) {
      const page = await pdfProxy.getPage(p);
      const viewport = page.getViewport({ scale: dpiScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to export image.'))),
          mime,
          0.92
        );
      });

      const objectUrl = URL.createObjectURL(blob);
      results.push({
        pageNumber: p,
        filename: `${cleanBase}-page-${String(p).padStart(3, '0')}.${ext}`,
        objectUrl,
        blob,
        width: canvas.width,
        height: canvas.height,
      });

      page.cleanup();
      onProgress?.(p, total);
    }

    return results;
  } catch (err) {
    throw new Error(formatPdfError(err));
  } finally {
    await pdfProxy.cleanup();
    await loadingTask.destroy();
  }
}

export async function bundleImagesToZip(items: RenderedPdfImage[]): Promise<Blob> {
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.filename, item.blob);
  }
  return await zip.generateAsync({ type: 'blob' });
}

// ---------------------------------------------------------------------------
// 5. Mode 4: Page Numbers & Watermark
// ---------------------------------------------------------------------------

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-center';

export type PageNumberFormat = 'number' | 'page-of' | 'slash';

export interface PageNumberOptions {
  enabled: boolean;
  position: PageNumberPosition;
  format: PageNumberFormat;
  startNumber: number;
  fontSize: number;
  colorHex: string;
}

export interface WatermarkOptions {
  enabled: boolean;
  text: string;
  fontSize: number;
  opacity: number; // 0.1 to 0.8
  angleDeg: number; // e.g. -45 or 0
  colorHex: string;
  layout: 'center' | 'grid';
}

export function formatPageNumberLabel(
  pageIdxZeroBased: number,
  totalPages: number,
  options: PageNumberOptions
): string {
  const currentNum = options.startNumber + pageIdxZeroBased;
  const totalLabel = options.startNumber + totalPages - 1;
  switch (options.format) {
    case 'page-of':
      return `Page ${currentNum} of ${totalLabel}`;
    case 'slash':
      return `${currentNum} / ${totalLabel}`;
    case 'number':
    default:
      return `${currentNum}`;
  }
}

export async function applyNumbersAndWatermark(
  sourceBytes: Uint8Array,
  pageNumberOpts: PageNumberOptions,
  watermarkOpts: WatermarkOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(sourceBytes);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const numColor = hexToRgbNormalized(pageNumberOpts.colorHex);
  const wmColor = hexToRgbNormalized(watermarkOpts.colorHex);

  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();

    // 1. Watermark
    if (watermarkOpts.enabled && watermarkOpts.text.trim()) {
      const text = watermarkOpts.text.trim();
      const size = Math.max(10, Math.min(140, watermarkOpts.fontSize));
      const textW = font.widthOfTextAtSize(text, size);

      if (watermarkOpts.layout === 'center') {
        const rad = (watermarkOpts.angleDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const cx = width / 2;
        const cy = height / 2;
        const drawX = cx - (textW / 2) * cos + (size / 3) * sin;
        const drawY = cy - (textW / 2) * sin - (size / 3) * cos;

        page.drawText(text, {
          x: drawX,
          y: drawY,
          size,
          font,
          color: rgb(wmColor.r, wmColor.g, wmColor.b),
          opacity: watermarkOpts.opacity,
          rotate: degrees(watermarkOpts.angleDeg),
        });
      } else {
        const stepX = Math.max(textW + 70, 170);
        const stepY = Math.max(size * 3.2, 130);
        for (let y = size; y < height + stepY; y += stepY) {
          for (let x = 20; x < width + stepX; x += stepX) {
            page.drawText(text, {
              x,
              y,
              size,
              font,
              color: rgb(wmColor.r, wmColor.g, wmColor.b),
              opacity: watermarkOpts.opacity,
              rotate: degrees(watermarkOpts.angleDeg),
            });
          }
        }
      }
    }

    // 2. Page Number
    if (pageNumberOpts.enabled) {
      const label = formatPageNumberLabel(idx, totalPages, pageNumberOpts);
      const size = Math.max(8, Math.min(48, pageNumberOpts.fontSize));
      const textW = font.widthOfTextAtSize(label, size);
      const marginX = 28;
      const marginY = 22;

      let x = (width - textW) / 2;
      let y = marginY;

      switch (pageNumberOpts.position) {
        case 'bottom-left':
          x = marginX;
          y = marginY;
          break;
        case 'bottom-right':
          x = width - textW - marginX;
          y = marginY;
          break;
        case 'bottom-center':
          x = (width - textW) / 2;
          y = marginY;
          break;
        case 'top-right':
          x = width - textW - marginX;
          y = height - marginY - size;
          break;
        case 'top-center':
          x = (width - textW) / 2;
          y = height - marginY - size;
          break;
      }

      page.drawText(label, {
        x,
        y,
        size,
        font,
        color: rgb(numColor.r, numColor.g, numColor.b),
      });
    }
  });

  return await pdfDoc.save();
}
