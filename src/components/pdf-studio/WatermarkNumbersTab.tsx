'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Hash,
  Loader2,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  applyNumbersAndWatermark,
  downloadUint8Pdf,
  formatBytes,
  formatPageNumberLabel,
  formatPdfError,
  renderSinglePagePreview,
  type PageNumberFormat,
  type PageNumberOptions,
  type PageNumberPosition,
  type WatermarkOptions,
} from '@/utils/pdfProcessor';
import { PDFDocument } from 'pdf-lib';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';
import { UrlImportInput } from '@/components/ui/UrlImportInput';

export function WatermarkNumbersTab() {
  const [pdfMeta, setPdfMeta] = useState<{
    name: string;
    size: number;
    pageCount: number;
    bytes: Uint8Array;
  } | null>(null);

  const [page1Bg, setPage1Bg] = useState<{
    dataUrl: string;
    width: number;
    height: number;
    widthPt: number;
    heightPt: number;
  } | null>(null);

  const [pageNumberOpts, setPageNumberOpts] = useState<PageNumberOptions>({
    enabled: true,
    position: 'bottom-center',
    format: 'page-of',
    startNumber: 1,
    fontSize: 12,
    colorHex: '#0f172a',
  });

  const [watermarkOpts, setWatermarkOpts] = useState<WatermarkOptions>({
    enabled: true,
    text: 'CONFIDENTIAL',
    fontSize: 44,
    opacity: 0.25,
    angleDeg: -45,
    colorHex: '#dc2626',
    layout: 'center',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const checkDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
      const pageCount = checkDoc.getPageCount();
      if (pageCount === 0) throw new Error('This PDF has 0 pages.');

      const preview = await renderSinglePagePreview(bytes, 1, 1.25);
      const loadedImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Preview load error'));
        img.src = preview.dataUrl;
      });
      bgImgRef.current = loadedImg;

      setPdfMeta({ name: file.name, size: file.size, pageCount, bytes });
      setPage1Bg(preview);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Live 60fps Canvas Preview Composite
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const bgImg = bgImgRef.current;
    if (!canvas || !page1Bg || !bgImg || !pdfMeta) return;

    canvas.width = page1Bg.width;
    canvas.height = page1Bg.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = page1Bg.width / Math.max(1, page1Bg.widthPt);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

    // 1. Draw Watermark Preview
    if (watermarkOpts.enabled && watermarkOpts.text.trim()) {
      const text = watermarkOpts.text.trim();
      const fontPx = Math.max(10, watermarkOpts.fontSize * scale);
      ctx.save();
      ctx.font = `700 ${fontPx}px Helvetica, Arial, sans-serif`;
      ctx.fillStyle = watermarkOpts.colorHex;
      ctx.globalAlpha = watermarkOpts.opacity;

      // PDF-lib rotates counter-clockwise (+deg), Canvas Y-down rotates clockwise (+deg) -> negate angleDeg
      const canvasRad = (-watermarkOpts.angleDeg * Math.PI) / 180;

      if (watermarkOpts.layout === 'center') {
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(canvasRad);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, 0);
      } else {
        const metrics = ctx.measureText(text);
        const stepX = Math.max(metrics.width + 70 * scale, 170 * scale);
        const stepY = Math.max(fontPx * 3.2, 130 * scale);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (let y = fontPx; y < canvas.height + stepY; y += stepY) {
          for (let x = 20 * scale; x < canvas.width + stepX; x += stepX) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(canvasRad);
            ctx.fillText(text, 0, 0);
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    // 2. Draw Page Number Preview (Page 1 of N)
    if (pageNumberOpts.enabled) {
      const label = formatPageNumberLabel(0, pdfMeta.pageCount, pageNumberOpts);
      const fontPx = Math.max(8, pageNumberOpts.fontSize * scale);
      const marginX = 28 * scale;
      const marginY = 22 * scale;

      ctx.save();
      ctx.font = `700 ${fontPx}px Helvetica, Arial, sans-serif`;
      ctx.fillStyle = pageNumberOpts.colorHex;

      let x = canvas.width / 2;
      let y = canvas.height - marginY;
      let align: CanvasTextAlign = 'center';
      let baseline: CanvasTextBaseline = 'bottom';

      switch (pageNumberOpts.position) {
        case 'bottom-left':
          x = marginX;
          y = canvas.height - marginY;
          align = 'left';
          baseline = 'bottom';
          break;
        case 'bottom-right':
          x = canvas.width - marginX;
          y = canvas.height - marginY;
          align = 'right';
          baseline = 'bottom';
          break;
        case 'bottom-center':
          x = canvas.width / 2;
          y = canvas.height - marginY;
          align = 'center';
          baseline = 'bottom';
          break;
        case 'top-right':
          x = canvas.width - marginX;
          y = marginY;
          align = 'right';
          baseline = 'top';
          break;
        case 'top-center':
          x = canvas.width / 2;
          y = marginY;
          align = 'center';
          baseline = 'top';
          break;
      }

      ctx.textAlign = align;
      ctx.textBaseline = baseline;
      ctx.fillText(label, x, y);
      ctx.restore();
    }
  }, [page1Bg, pdfMeta, pageNumberOpts, watermarkOpts]);

  const handleApplyExport = async () => {
    if (!pdfMeta || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const outBytes = await applyNumbersAndWatermark(
        pdfMeta.bytes,
        pageNumberOpts,
        watermarkOpts
      );
      const base = pdfMeta.name.replace(/\.pdf$/i, '') || 'document';
      downloadUint8Pdf(outBytes, `${base}-annotated.pdf`);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {!pdfMeta ? (
        <div className="space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/90 hover:border-emerald-400 p-10 sm:p-14 text-center transition cursor-pointer"
          >
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Stamp className="w-6 h-6" />
              )}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Select a PDF to Add Page Numbers &amp; Watermark
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Customize numbering format, positions, opacity, angle, and preview live before saving
            </p>
            <div className="mt-4">
              <ToolButton variant="primary" disabled={isLoading}>
                <Upload className="w-4 h-4" />
                <span>{isLoading ? 'Loading PDF...' : 'Choose PDF File'}</span>
              </ToolButton>
            </div>
          </div>

          <ToolCard className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              Or Load PDF from URL
            </div>
            <UrlImportInput
              placeholder="https://example.com/document.pdf"
              buttonLabel="Load PDF"
              defaultFilename="remote-document.pdf"
              onImport={async ({ file }) => {
                await handleFileSelected(file);
              }}
            />
          </ToolCard>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="lg:col-span-6 space-y-5">
            <ToolCard className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-200">
                <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-semibold truncate max-w-45">{pdfMeta.name}</span>
                <span className="text-slate-400">
                  ({pdfMeta.pageCount}p · {formatBytes(pdfMeta.size)})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ToolButton onClick={() => fileInputRef.current?.click()}>
                  Change PDF
                </ToolButton>
                <ToolButton
                  variant="danger"
                  onClick={() => {
                    setPdfMeta(null);
                    setPage1Bg(null);
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </ToolButton>
              </div>
            </ToolCard>

            {/* Page Numbers Card */}
            <ToolCard className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Hash className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Page Numbers (পেজ নম্বর)</span>
                </span>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pageNumberOpts.enabled}
                    onChange={(e) =>
                      setPageNumberOpts((p) => ({ ...p, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                  />
                  <span>Enable</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Position
                  </label>
                  <select
                    value={pageNumberOpts.position}
                    disabled={!pageNumberOpts.enabled}
                    onChange={(e) =>
                      setPageNumberOpts((p) => ({
                        ...p,
                        position: e.target.value as PageNumberPosition,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                  >
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="top-center">Top Center</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Format
                  </label>
                  <select
                    value={pageNumberOpts.format}
                    disabled={!pageNumberOpts.enabled}
                    onChange={(e) =>
                      setPageNumberOpts((p) => ({
                        ...p,
                        format: e.target.value as PageNumberFormat,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                  >
                    <option value="number">1, 2, 3...</option>
                    <option value="page-of">Page 1 of N</option>
                    <option value="slash">1 / N</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Start Number
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    disabled={!pageNumberOpts.enabled}
                    value={pageNumberOpts.startNumber}
                    onChange={(e) =>
                      setPageNumberOpts((p) => ({
                        ...p,
                        startNumber: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-semibold text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                      Size (pt)
                    </label>
                    <input
                      type="number"
                      min="8"
                      max="36"
                      disabled={!pageNumberOpts.enabled}
                      value={pageNumberOpts.fontSize}
                      onChange={(e) =>
                        setPageNumberOpts((p) => ({
                          ...p,
                          fontSize: Math.max(8, Math.min(36, Number(e.target.value) || 12)),
                        }))
                      }
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-semibold text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                      Color
                    </label>
                    <input
                      type="color"
                      disabled={!pageNumberOpts.enabled}
                      value={pageNumberOpts.colorHex}
                      onChange={(e) =>
                        setPageNumberOpts((p) => ({ ...p, colorHex: e.target.value }))
                      }
                      className="w-full h-10 p-1 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 cursor-pointer disabled:opacity-45"
                    />
                  </div>
                </div>
              </div>
            </ToolCard>

            {/* Watermark Card */}
            <ToolCard className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Stamp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Text Watermark (জলছাপ)</span>
                </span>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={watermarkOpts.enabled}
                    onChange={(e) =>
                      setWatermarkOpts((w) => ({ ...w, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                  />
                  <span>Enable</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Watermark Text
                </label>
                <input
                  type="text"
                  disabled={!watermarkOpts.enabled}
                  value={watermarkOpts.text}
                  onChange={(e) =>
                    setWatermarkOpts((w) => ({ ...w, text: e.target.value }))
                  }
                  placeholder="CONFIDENTIAL / DRAFT / COPY"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-semibold text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Opacity ({Math.round(watermarkOpts.opacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="0.8"
                    step="0.05"
                    disabled={!watermarkOpts.enabled}
                    value={watermarkOpts.opacity}
                    onChange={(e) =>
                      setWatermarkOpts((w) => ({ ...w, opacity: Number(e.target.value) }))
                    }
                    className="w-full mt-2 accent-emerald-600 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Angle &amp; Layout
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      disabled={!watermarkOpts.enabled}
                      value={watermarkOpts.angleDeg}
                      onChange={(e) =>
                        setWatermarkOpts((w) => ({
                          ...w,
                          angleDeg: Number(e.target.value),
                        }))
                      }
                      className="h-10 px-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                    >
                      <option value={-45}>-45° Diag</option>
                      <option value={45}>+45° Diag</option>
                      <option value={0}>0° Flat</option>
                    </select>
                    <select
                      disabled={!watermarkOpts.enabled}
                      value={watermarkOpts.layout}
                      onChange={(e) =>
                        setWatermarkOpts((w) => ({
                          ...w,
                          layout: e.target.value as 'center' | 'grid',
                        }))
                      }
                      className="h-10 px-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                    >
                      <option value="center">Center</option>
                      <option value="grid">Tiled Grid</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Font Size ({watermarkOpts.fontSize}pt)
                  </label>
                  <input
                    type="range"
                    min="14"
                    max="96"
                    step="2"
                    disabled={!watermarkOpts.enabled}
                    value={watermarkOpts.fontSize}
                    onChange={(e) =>
                      setWatermarkOpts((w) => ({
                        ...w,
                        fontSize: Number(e.target.value),
                      }))
                    }
                    className="w-full mt-2 accent-emerald-600 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Watermark Color
                  </label>
                  <input
                    type="color"
                    disabled={!watermarkOpts.enabled}
                    value={watermarkOpts.colorHex}
                    onChange={(e) =>
                      setWatermarkOpts((w) => ({ ...w, colorHex: e.target.value }))
                    }
                    className="w-full h-10 p-1 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 cursor-pointer disabled:opacity-45"
                  />
                </div>
              </div>
            </ToolCard>

            <ToolButton
              variant="primary"
              onClick={handleApplyExport}
              disabled={isExporting || (!pageNumberOpts.enabled && !watermarkOpts.enabled)}
              className="w-full h-11"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {isExporting ? 'Applying Changes...' : 'Apply & Download PDF'}
              </span>
            </ToolButton>
          </div>

          {/* Right Live Preview Canvas */}
          <div className="lg:col-span-6 lg:sticky lg:top-20">
            <ToolCard className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-zinc-300">
                <span>Live Page 1 Preview (লাইভ প্রিভিউ)</span>
                <span className="text-slate-400">Page 1 of {pdfMeta.pageCount}</span>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-950 p-3 flex items-center justify-center overflow-hidden">
                <canvas
                  ref={previewCanvasRef}
                  className="max-w-full max-h-135 h-auto rounded-md shadow-sm"
                />
              </div>
            </ToolCard>
          </div>
        </div>
      )}
    </div>
  );
}
