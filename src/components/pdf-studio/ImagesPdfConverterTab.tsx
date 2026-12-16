'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileArchive,
  FileImage,
  FileText,
  ImagePlus,
  Loader2,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  bundleImagesToZip,
  downloadBlob,
  downloadUint8Pdf,
  formatBytes,
  formatPdfError,
  generatePdfFromImages,
  renderPdfToImageList,
  type ImageToPdfItem,
  type PdfImageFit,
  type PdfMarginPreset,
  type PdfOrientation,
  type PdfPageSizePreset,
  type RenderedPdfImage,
} from '@/utils/pdfProcessor';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';

type ConverterSubMode = 'img-to-pdf' | 'pdf-to-img';

function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Invalid image file'));
    img.src = url;
  });
}

export function ImagesPdfConverterTab() {
  const [subMode, setSubMode] = useState<ConverterSubMode>('img-to-pdf');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // --- Mode A: Images -> PDF ---
  const [images, setImages] = useState<ImageToPdfItem[]>([]);
  const [pageSize, setPageSize] = useState<PdfPageSizePreset>('a4');
  const [orientation, setOrientation] = useState<PdfOrientation>('auto');
  const [margin, setMargin] = useState<PdfMarginPreset>('small');
  const [imageFit, setImageFit] = useState<PdfImageFit>('contain');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [draggedImgId, setDraggedImgId] = useState<string | null>(null);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const activeImgUrlsRef = useRef<string[]>([]);

  // --- Mode B: PDF -> Images ---
  const [pdfFileMeta, setPdfFileMeta] = useState<{
    name: string;
    size: number;
    bytes: Uint8Array;
  } | null>(null);
  const [outputFormat, setOutputFormat] = useState<'png' | 'jpeg'>('png');
  const [dpiScale, setDpiScale] = useState<1 | 2 | 3>(2);
  const [renderedImages, setRenderedImages] = useState<RenderedPdfImage[]>([]);
  const [isRenderingImages, setIsRenderingImages] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{ done: number; total: number } | null>(
    null
  );

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const activeRenderedUrlsRef = useRef<string[]>([]);

  // Cleanup all object URLs on unmount
  useEffect(() => {
    const imgUrlsRef = activeImgUrlsRef;
    const outUrlsRef = activeRenderedUrlsRef;
    return () => {
      imgUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      outUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // --- Mode A Handlers ---
  const handleImagesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const validFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      setErrorMsg('Select valid image files (JPG, PNG, WebP).');
      return;
    }

    setErrorMsg(null);
    const added: ImageToPdfItem[] = [];
    for (const file of validFiles) {
      const previewUrl = URL.createObjectURL(file);
      try {
        const dims = await readImageDimensions(previewUrl);
        activeImgUrlsRef.current.push(previewUrl);
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          name: file.name,
          previewUrl,
          width: dims.width,
          height: dims.height,
          rotation: 0,
        });
      } catch {
        URL.revokeObjectURL(previewUrl);
      }
    }
    setImages((prev) => [...prev, ...added]);
  };

  const rotateImage = (id: string) => {
    setImages((prev) =>
      prev.map((img) =>
        img.id === id
          ? { ...img, rotation: ((img.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
          : img
      )
    );
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        activeImgUrlsRef.current = activeImgUrlsRef.current.filter(
          (u) => u !== target.previewUrl
        );
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const moveImageBy = (id: string, offset: -1 | 1) => {
    setImages((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      const target = idx + offset;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDropImage = (targetId: string) => {
    if (!draggedImgId || draggedImgId === targetId) return;
    setImages((prev) => {
      const from = prev.findIndex((i) => i.id === draggedImgId);
      const to = prev.findIndex((i) => i.id === targetId);
      if (from === -1 || to === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDraggedImgId(null);
  };

  const handleClearImages = () => {
    images.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    activeImgUrlsRef.current = [];
    setImages([]);
  };

  const handleGeneratePdf = async () => {
    if (images.length === 0 || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setErrorMsg(null);
    try {
      const pdfBytes = await generatePdfFromImages(images, {
        pageSize,
        orientation,
        margin,
        imageFit,
      });
      downloadUint8Pdf(pdfBytes, `biswas-box-images-${images.length}p.pdf`);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // --- Mode B Handlers ---
  const revokeRenderedUrls = (list: RenderedPdfImage[]) => {
    list.forEach((item) => URL.revokeObjectURL(item.objectUrl));
    activeRenderedUrlsRef.current = [];
  };

  const runPdfRender = async (
    bytes: Uint8Array,
    name: string,
    fmt: 'png' | 'jpeg',
    scale: 1 | 2 | 3
  ) => {
    setIsRenderingImages(true);
    setErrorMsg(null);
    setRenderProgress({ done: 0, total: 1 });
    revokeRenderedUrls(renderedImages);
    setRenderedImages([]);

    try {
      const items = await renderPdfToImageList(bytes, name, fmt, scale, (done, total) => {
        setRenderProgress({ done, total });
      });
      activeRenderedUrlsRef.current = items.map((i) => i.objectUrl);
      setRenderedImages(items);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsRenderingImages(false);
      setRenderProgress(null);
    }
  };

  const handlePdfForImagesSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setPdfFileMeta({ name: file.name, size: file.size, bytes });
      await runPdfRender(bytes, file.name, outputFormat, dpiScale);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    }
  };

  const handleDownloadZipImages = async () => {
    if (renderedImages.length === 0) return;
    const base = pdfFileMeta?.name.replace(/\.pdf$/i, '') || 'pdf-pages';
    const zipBlob = await bundleImagesToZip(renderedImages);
    downloadBlob(zipBlob, `${base}-images.zip`);
  };

  return (
    <div className="space-y-5">
      {/* Sub-Mode Toggle */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-1.5 shadow-xs max-w-md">
        <button
          type="button"
          onClick={() => {
            setSubMode('img-to-pdf');
            setErrorMsg(null);
          }}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition cursor-pointer ${
            subMode === 'img-to-pdf'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
          <span>Images → PDF</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubMode('pdf-to-img');
            setErrorMsg(null);
          }}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition cursor-pointer ${
            subMode === 'pdf-to-img'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <FileImage className="w-4 h-4" />
          <span>PDF → Images</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* =================================================================== */}
      {/* A: IMAGES TO PDF                                                    */}
      {/* =================================================================== */}
      {subMode === 'img-to-pdf' && (
        <div className="space-y-5">
          <input
            ref={imgInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              void handleImagesSelected(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          {images.length === 0 ? (
            <div
              onClick={() => imgInputRef.current?.click()}
              className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/90 hover:border-emerald-400 p-10 sm:p-14 text-center transition cursor-pointer"
            >
              <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <ImagePlus className="w-6 h-6" />
              </div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
                Upload Images (JPG, PNG, WebP) to Create a PDF
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                Customize page size (A4 / Letter / Legal / Fit), orientation, margins, and image order
              </p>
              <div className="mt-4">
                <ToolButton variant="primary">
                  <Upload className="w-4 h-4" />
                  <span>Select Images</span>
                </ToolButton>
              </div>
            </div>
          ) : (
            <>
              <ToolCard className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    Page Layout Settings ({images.length} image{images.length > 1 ? 's' : ''})
                  </span>
                  <div className="flex items-center gap-2">
                    <ToolButton onClick={() => imgInputRef.current?.click()}>
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Add Images</span>
                    </ToolButton>
                    <ToolButton variant="danger" onClick={handleClearImages}>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </ToolButton>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                      Page Size
                    </label>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value as PdfPageSizePreset)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100"
                    >
                      <option value="a4">A4 (Standard)</option>
                      <option value="letter">Letter</option>
                      <option value="legal">Legal</option>
                      <option value="fit">Fit to Image Size</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                      Orientation (অবস্থান)
                    </label>
                    <select
                      value={orientation}
                      disabled={pageSize === 'fit'}
                      onChange={(e) => setOrientation(e.target.value as PdfOrientation)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                    >
                      <option value="auto">Auto (Match Image)</option>
                      <option value="portrait">Portrait (লম্বা)</option>
                      <option value="landscape">Landscape (আড়াআড়ি)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                      Margin
                    </label>
                    <select
                      value={margin}
                      disabled={pageSize === 'fit'}
                      onChange={(e) => setMargin(e.target.value as PdfMarginPreset)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                    >
                      <option value="none">None (0mm)</option>
                      <option value="small">Small (10mm)</option>
                      <option value="normal">Normal (20mm)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                      Image Fit
                    </label>
                    <select
                      value={imageFit}
                      disabled={pageSize === 'fit'}
                      onChange={(e) => setImageFit(e.target.value as PdfImageFit)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100 disabled:opacity-45"
                    >
                      <option value="contain">Contain (Fit inside margins)</option>
                      <option value="cover">Cover (Fill page)</option>
                    </select>
                  </div>
                </div>
              </ToolCard>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                {images.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDraggedImgId(item.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropImage(item.id)}
                    onDragEnd={() => setDraggedImgId(null)}
                    className={`rounded-2xl border p-2.5 bg-white dark:bg-zinc-900/90 shadow-xs flex flex-col justify-between gap-2 ${
                      draggedImgId === item.id
                        ? 'border-emerald-500 opacity-50'
                        : 'border-slate-200/80 dark:border-zinc-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="truncate text-slate-700 dark:text-zinc-200">
                        {item.name}
                      </span>
                      <span className="text-slate-400">#{idx + 1}</span>
                    </div>

                    <div className="aspect-[3/4] rounded-xl bg-slate-100 dark:bg-zinc-950 overflow-hidden flex items-center justify-center p-1 cursor-grab">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        style={{ transform: `rotate(${item.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform duration-200 pointer-events-none"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-100 dark:border-zinc-800/80">
                      <button
                        type="button"
                        onClick={() => moveImageBy(item.id, -1)}
                        disabled={idx === 0}
                        className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImageBy(item.id, 1)}
                        disabled={idx === images.length - 1}
                        className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateImage(item.id)}
                        title="Rotate 90°"
                        className="flex h-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(item.id)}
                        title="Remove"
                        className="flex h-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <ToolCard className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
                  Total Pages: <strong className="text-slate-900 dark:text-zinc-50">{images.length}</strong>
                  <span className="mx-2 text-slate-300 dark:text-zinc-700">·</span>
                  Page Size: <strong className="uppercase">{pageSize}</strong>
                </div>

                <ToolButton
                  variant="primary"
                  onClick={handleGeneratePdf}
                  disabled={isGeneratingPdf}
                >
                  {isGeneratingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {isGeneratingPdf ? 'Creating PDF...' : 'Generate & Download PDF'}
                  </span>
                </ToolButton>
              </ToolCard>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* B: PDF TO IMAGES                                                    */}
      {/* =================================================================== */}
      {subMode === 'pdf-to-img' && (
        <div className="space-y-5">
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              void handlePdfForImagesSelected(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          <ToolCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-200">
                <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {pdfFileMeta ? (
                  <>
                    <span className="font-semibold">{pdfFileMeta.name}</span>
                    <span className="text-slate-400">
                      ({formatBytes(pdfFileMeta.size)})
                    </span>
                  </>
                ) : (
                  <span className="text-slate-500 dark:text-zinc-400">
                    Choose a PDF file to render its pages as PNG or JPG images
                  </span>
                )}
              </div>

              <ToolButton
                variant="primary"
                onClick={() => pdfInputRef.current?.click()}
                disabled={isRenderingImages}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{pdfFileMeta ? 'Select Different PDF' : 'Upload PDF'}</span>
              </ToolButton>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Output Resolution / DPI
                </label>
                <select
                  value={dpiScale}
                  onChange={(e) => {
                    const nextScale = Number(e.target.value) as 1 | 2 | 3;
                    setDpiScale(nextScale);
                    if (pdfFileMeta) {
                      void runPdfRender(
                        pdfFileMeta.bytes,
                        pdfFileMeta.name,
                        outputFormat,
                        nextScale
                      );
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100"
                >
                  <option value={1}>1x Standard (72 DPI)</option>
                  <option value={2}>2x High (144 DPI)</option>
                  <option value={3}>3x Print (216 DPI)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Image Format
                </label>
                <select
                  value={outputFormat}
                  onChange={(e) => {
                    const nextFmt = e.target.value as 'png' | 'jpeg';
                    setOutputFormat(nextFmt);
                    if (pdfFileMeta) {
                      void runPdfRender(
                        pdfFileMeta.bytes,
                        pdfFileMeta.name,
                        nextFmt,
                        dpiScale
                      );
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-xs font-medium text-slate-900 dark:text-zinc-100"
                >
                  <option value="png">PNG (Lossless Sharp)</option>
                  <option value="jpeg">JPG (Compact File Size)</option>
                </select>
              </div>
            </div>

            {isRenderingImages && renderProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-300">
                  <span>
                    Rendering Page {renderProgress.done} of {renderProgress.total}...
                  </span>
                  <span>
                    {Math.round(
                      (renderProgress.done / Math.max(1, renderProgress.total)) * 100
                    )}
                    %
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{
                      width: `${Math.round(
                        (renderProgress.done / Math.max(1, renderProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </ToolCard>

          {renderedImages.length > 0 && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {renderedImages.map((item) => (
                  <div
                    key={item.pageNumber}
                    className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-3 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-700 dark:text-zinc-200">
                        Page {item.pageNumber}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {item.width}×{item.height}
                      </span>
                    </div>

                    <div className="aspect-[3/4] rounded-xl bg-slate-100 dark:bg-zinc-950 overflow-hidden flex items-center justify-center p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.objectUrl}
                        alt={`Rendered page ${item.pageNumber}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>

                    <ToolButton
                      onClick={() => downloadBlob(item.blob, item.filename)}
                      className="w-full"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {outputFormat.toUpperCase()}</span>
                    </ToolButton>
                  </div>
                ))}
              </div>

              <ToolCard className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
                  Rendered <strong>{renderedImages.length}</strong> high-resolution{' '}
                  {outputFormat.toUpperCase()} images
                </div>
                <ToolButton variant="primary" onClick={handleDownloadZipImages}>
                  <FileArchive className="w-4 h-4" />
                  <span>Download All as ZIP</span>
                </ToolButton>
              </ToolCard>
            </>
          )}
        </div>
      )}
    </div>
  );
}
