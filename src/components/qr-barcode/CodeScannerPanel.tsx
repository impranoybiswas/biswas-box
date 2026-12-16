'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserCodeReader,
  BrowserMultiFormatReader,
  type IScannerControls,
} from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImageUp,
  Loader2,
  RefreshCw,
  ScanLine,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatZxingFormatLabel,
  type ParsedScanPayload,
  parseScannedPayload,
} from '@/utils/qrBarcodeUtils';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';

interface ScanHistoryEntry {
  id: string;
  format: string;
  parsed: ParsedScanPayload;
  source: 'camera' | 'image';
  scannedAt: string;
}

interface CodeScannerPanelProps {
  onUseInGenerator?: (text: string, format: string) => void;
}

function createConfiguredReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

async function decodeImageFileWithPadding(file: File): Promise<{
  text: string;
  format: string;
  previewUrl: string;
}> {
  const previewUrl = URL.createObjectURL(file);
  const reader = createConfiguredReader();

  try {
    try {
      const directResult = await reader.decodeFromImageUrl(previewUrl);
      return {
        text: directResult.getText(),
        format: formatZxingFormatLabel(directResult.getBarcodeFormat()),
        previewUrl,
      };
    } catch {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not load image file.'));
        el.src = previewUrl;
      });

      const pad = 40;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, (img.naturalWidth || img.width) + pad * 2);
      canvas.height = Math.max(1, (img.naturalHeight || img.height) + pad * 2);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not available.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad);

      const paddedResult = reader.decodeFromCanvas(canvas);
      return {
        text: paddedResult.getText(),
        format: formatZxingFormatLabel(paddedResult.getBarcodeFormat()),
        previewUrl,
      };
    }
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}

export function CodeScannerPanel({ onUseInGenerator }: CodeScannerPanelProps) {
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isDecodingFile, setIsDecodingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);

  const [latestScan, setLatestScan] = useState<ScanHistoryEntry | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanHistoryEntry[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopCameraStream = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setIsStartingCamera(false);
  }, []);

  const closeCameraModal = useCallback(() => {
    stopCameraStream();
    setIsCameraModalOpen(false);
  }, [stopCameraStream]);

  useEffect(() => {
    return () => {
      stopCameraStream();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, [stopCameraStream]);

  const recordScanResult = useCallback(
    (rawText: string, format: string, source: 'camera' | 'image') => {
      const parsed = parseScannedPayload(rawText, format);
      const entry: ScanHistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        format,
        parsed,
        source,
        scannedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setLatestScan(entry);
      setScanHistory((prev) => {
        const deduped = prev.filter(
          (item) => !(item.parsed.rawText === rawText && item.format === format)
        );
        return [entry, ...deduped].slice(0, 8);
      });
    },
    []
  );

  // Start full-screen camera scanner when modal opens or device changes
  useEffect(() => {
    if (!isCameraModalOpen) return;

    let cancelled = false;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCameraModal();
      }
    };
    window.addEventListener('keydown', handleEsc);

    const startLiveScanner = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Camera access is not supported in this browser or requires HTTPS.'
        );
        setIsCameraModalOpen(false);
        return;
      }

      stopCameraStream();
      setCameraError(null);
      setIsStartingCamera(true);

      try {
        const videoDevices = await BrowserCodeReader.listVideoInputDevices();
        if (cancelled) return;
        setDevices(videoDevices);

        let deviceToUse = selectedDeviceId;
        if (!deviceToUse && videoDevices.length > 0) {
          const rear = videoDevices.find((d) =>
            /back|rear|environment/i.test(d.label)
          );
          deviceToUse = (rear ?? videoDevices[0]).deviceId;
          setSelectedDeviceId(deviceToUse);
        }

        const videoEl = videoRef.current;
        if (!videoEl || cancelled) {
          setIsStartingCamera(false);
          return;
        }

        const reader = createConfiguredReader();
        const controls = await reader.decodeFromVideoDevice(
          deviceToUse || undefined,
          videoEl,
          (result, _err, scannerControls) => {
            if (result && !cancelled) {
              cancelled = true;
              const text = result.getText();
              const fmt = formatZxingFormatLabel(result.getBarcodeFormat());
              scannerControls.stop();
              controlsRef.current = null;
              if (videoEl.srcObject) {
                const stream = videoEl.srcObject as MediaStream;
                stream.getTracks().forEach((t) => t.stop());
                videoEl.srcObject = null;
              }
              if (previewUrlRef.current) {
                URL.revokeObjectURL(previewUrlRef.current);
                previewUrlRef.current = null;
                setUploadedPreviewUrl(null);
              }
              setFileError(null);
              recordScanResult(text, fmt, 'camera');
              setIsStartingCamera(false);
              setIsCameraModalOpen(false);
            }
          }
        );

        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      } catch (err: unknown) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : 'Could not access camera. Please allow camera permission.'
          );
          setIsCameraModalOpen(false);
        }
      } finally {
        if (!cancelled) {
          setIsStartingCamera(false);
        }
      }
    };

    void startLiveScanner();

    return () => {
      cancelled = true;
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEsc);
      stopCameraStream();
    };
  }, [
    isCameraModalOpen,
    selectedDeviceId,
    closeCameraModal,
    stopCameraStream,
    recordScanResult,
  ]);

  const handleOpenCamera = () => {
    setCameraError(null);
    setFileError(null);
    setIsCameraModalOpen(true);
  };

  const handleCycleCamera = () => {
    if (devices.length < 2) return;
    const idx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const next = devices[(idx + 1) % devices.length];
    if (next) setSelectedDeviceId(next.deviceId);
  };

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFileError('Please select a valid image file (PNG, JPG, WebP, SVG, BMP).');
      return;
    }

    setFileError(null);
    setCameraError(null);
    setIsDecodingFile(true);

    try {
      const decoded = await decodeImageFileWithPadding(file);
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      previewUrlRef.current = decoded.previewUrl;
      setUploadedPreviewUrl(decoded.previewUrl);
      recordScanResult(decoded.text, decoded.format, 'image');
    } catch {
      const fallbackUrl = URL.createObjectURL(file);
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      previewUrlRef.current = fallbackUrl;
      setUploadedPreviewUrl(fallbackUrl);
      setFileError(
        'No readable QR code or barcode was detected in this image. Try a sharper or clearer photo.'
      );
    } finally {
      setIsDecodingFile(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Single Unified Preview Screen + 2 Clean Action Buttons */}
        <ToolCard className="lg:col-span-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImageFile(file);
              e.target.value = '';
            }}
            className="hidden"
          />

          {/* Unified Preview Screen */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleImageFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`relative aspect-4/3 w-full rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition-all duration-200 cursor-pointer overflow-hidden ${
              isDraggingFile
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-300 dark:border-zinc-700/80 bg-slate-50/80 dark:bg-zinc-950/60 hover:border-emerald-400'
            }`}
          >
            {isDecodingFile ? (
              <div className="space-y-2.5">
                <Loader2 className="w-8 h-8 mx-auto animate-spin text-emerald-600 dark:text-emerald-400" />
                <p className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                  Decoding QR / Barcode...
                </p>
              </div>
            ) : uploadedPreviewUrl ? (
              <div className="flex flex-col items-center justify-center gap-2.5 w-full h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={uploadedPreviewUrl}
                  alt="Scanned image preview"
                  className="max-h-44 w-auto rounded-xl object-contain shadow-xs"
                />
                <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  Tap or drop another image to replace
                </span>
              </div>
            ) : latestScan?.source === 'camera' ? (
              <div className="space-y-2.5 max-w-xs">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Scanned {latestScan.format}
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 break-all">
                  {latestScan.parsed.rawText}
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-w-xs">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                  <ScanLine className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                    QR &amp; Barcode Scanner
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                    Use full-screen camera or drop/select an image file below
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Just Two Clean Equal-Width Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <ToolButton
              variant="primary"
              onClick={handleOpenCamera}
              className="h-11 w-full"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>Camera Scan</span>
            </ToolButton>

            <ToolButton
              onClick={() => fileInputRef.current?.click()}
              disabled={isDecodingFile}
              className="h-11 w-full"
            >
              <ImageUp className="w-4 h-4 shrink-0" />
              <span>Image from File</span>
            </ToolButton>
          </div>

          {(cameraError || fileError) && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {cameraError || fileError}
            </div>
          )}
        </ToolCard>

        {/* RIGHT COLUMN: Decoded Output & History */}
        <ToolCard className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
                Decoded Result
              </h2>
              {latestScan && (
                <>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                    {latestScan.format}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                    {latestScan.parsed.kindLabel}
                  </span>
                </>
              )}
            </div>

            {latestScan && (
              <div className="flex flex-wrap items-center gap-2">
                {latestScan.parsed.actionUrl && (
                  <a
                    href={latestScan.parsed.actionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                  >
                    <span>Open Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                {onUseInGenerator && (
                  <ToolButton
                    onClick={() =>
                      onUseInGenerator(latestScan.parsed.rawText, latestScan.format)
                    }
                    className="h-9 px-3"
                  >
                    Edit in Generator
                  </ToolButton>
                )}

                <ToolButton
                  variant="active"
                  onClick={() => handleCopy(latestScan.parsed.rawText, 'latest')}
                  className="h-9 px-3"
                >
                  {copiedKey === 'latest' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </ToolButton>
              </div>
            )}
          </div>

          {!latestScan ? (
            <div className="py-12 px-4 text-center text-xs sm:text-sm text-slate-500 dark:text-zinc-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">
              Tap <strong>Camera Scan</strong> for full-screen scanning or choose an image file to decode its QR/barcode data here.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Parsed Key-Value Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {latestScan.parsed.fields.map((field, idx) => (
                  <div
                    key={`${field.label}-${idx}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                        {field.label}
                      </div>
                      <div className="text-sm font-medium text-slate-900 dark:text-zinc-100 break-all">
                        {field.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(field.value, `field-${idx}`)}
                      title={`Copy ${field.label}`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 shrink-0 cursor-pointer"
                    >
                      {copiedKey === `field-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {/* Raw Payload */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                    Raw Payload
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                    {latestScan.source === 'camera' ? 'Camera' : 'Image File'} ·{' '}
                    {latestScan.scannedAt}
                  </span>
                </div>
                <pre className="text-xs font-mono text-slate-700 dark:text-zinc-300 whitespace-pre-wrap break-all">
                  {latestScan.parsed.rawText}
                </pre>
              </div>
            </div>
          )}

          {/* Recent Session Scans */}
          {scanHistory.length > 1 && (
            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Recent Scans ({scanHistory.length})
                </span>
                <button
                  type="button"
                  onClick={() => setScanHistory(latestScan ? [latestScan] : [])}
                  className="inline-flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear Older</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {scanHistory.slice(1).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLatestScan(item)}
                    className="text-left p-2.5 rounded-xl border border-slate-200/70 dark:border-zinc-800 hover:border-emerald-500/40 bg-slate-50/50 dark:bg-zinc-950/40 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.format} · {item.parsed.kindLabel}
                      </div>
                      <div className="text-xs text-slate-700 dark:text-zinc-300 truncate">
                        {item.parsed.rawText}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {item.scannedAt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </ToolCard>
      </div>

      {/* FULL-SCREEN CAMERA MODAL */}
      {isCameraModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Full-Screen QR and Barcode Camera Scanner"
        >
          {/* Video Background */}
          <video
            ref={videoRef}
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Top Floating Controls */}
          <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-4 sm:px-6 bg-linear-to-b from-black/75 via-black/40 to-transparent">
            <div className="text-white">
              <div className="text-sm sm:text-base font-semibold">
                Scan QR or Barcode
              </div>
              <div className="text-[11px] text-zinc-300">
                {isStartingCamera
                  ? 'Starting camera...'
                  : 'Center the code inside the frame'}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={handleCycleCamera}
                  title="Switch camera (Front/Back)"
                  aria-label="Switch camera"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md px-3 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span className="hidden sm:inline">Flip Camera</span>
                </button>
              )}

              <button
                type="button"
                onClick={closeCameraModal}
                aria-label="Close camera scanner"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 hover:bg-rose-600/80 backdrop-blur-md text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Viewfinder Frame */}
          <div className="relative z-10 flex-1 flex items-center justify-center pointer-events-none px-6">
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-3xl border-2 border-emerald-400/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex items-center justify-center">
              <span className="absolute -top-0.5 -left-0.5 w-7 h-7 border-t-4 border-l-4 border-emerald-400 rounded-tl-2xl" />
              <span className="absolute -top-0.5 -right-0.5 w-7 h-7 border-t-4 border-r-4 border-emerald-400 rounded-tr-2xl" />
              <span className="absolute -bottom-0.5 -left-0.5 w-7 h-7 border-b-4 border-l-4 border-emerald-400 rounded-bl-2xl" />
              <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 border-b-4 border-r-4 border-emerald-400 rounded-br-2xl" />
              {isStartingCamera && (
                <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
              )}
            </div>
          </div>

          {/* Bottom Floating Bar */}
          <div className="relative z-10 flex items-center justify-center px-4 pb-8 pt-4 bg-linear-to-t from-black/75 via-black/35 to-transparent">
            <button
              type="button"
              onClick={closeCameraModal}
              className="rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md px-5 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
            >
              Cancel &amp; Return
            </button>
          </div>
        </div>
      )}
    </>
  );
}
