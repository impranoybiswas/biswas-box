'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserCodeReader, BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  ExternalLink,
  ImageUp,
  ScanLine,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  formatZxingFormatLabel,
  type ParsedScanPayload,
  parseScannedPayload,
} from '@/utils/qrBarcodeUtils';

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
      // Retry with a white quiet-zone border & clean raster canvas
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
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [autoStopAfterScan, setAutoStopAfterScan] = useState(true);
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

  const stopCamera = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsStartingCamera(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, [stopCamera]);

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

  const startCamera = async (overrideDeviceId?: string) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser or requires HTTPS.');
      return;
    }

    stopCamera();
    setCameraError(null);
    setIsStartingCamera(true);

    try {
      const videoDevices = await BrowserCodeReader.listVideoInputDevices();
      setDevices(videoDevices);

      let deviceToUse = overrideDeviceId ?? selectedDeviceId;
      if (!deviceToUse && videoDevices.length > 0) {
        const rear = videoDevices.find((d) =>
          /back|rear|environment/i.test(d.label)
        );
        deviceToUse = (rear ?? videoDevices[0]).deviceId;
        setSelectedDeviceId(deviceToUse);
      }

      const videoEl = videoRef.current;
      if (!videoEl) {
        setIsStartingCamera(false);
        return;
      }

      const reader = createConfiguredReader();
      const controls = await reader.decodeFromVideoDevice(
        deviceToUse || undefined,
        videoEl,
        (result, _err, scannerControls) => {
          if (result) {
            const text = result.getText();
            const fmt = formatZxingFormatLabel(result.getBarcodeFormat());
            recordScanResult(text, fmt, 'camera');
            if (autoStopAfterScan) {
              scannerControls.stop();
              controlsRef.current = null;
              setIsCameraActive(false);
            }
          }
        }
      );

      controlsRef.current = controls;
      setIsCameraActive(true);
    } catch (err: unknown) {
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Could not access camera. Please check browser camera permissions.'
      );
      stopCamera();
    } finally {
      setIsStartingCamera(false);
    }
  };

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFileError('Please upload a valid image file (PNG, JPG, WebP, SVG, BMP).');
      return;
    }

    setFileError(null);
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
        'No readable QR code or barcode was detected in this image. Try a sharper or less cropped photo.'
      );
    } finally {
      setIsDecodingFile(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Top Grid: Camera Scanner & Image Upload Scanner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Live Camera Scanner */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Camera Scanner</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Scan QR codes &amp; 1D barcodes live via webcam
              </p>
            </div>

            <button
              type="button"
              onClick={() => (isCameraActive ? stopCamera() : void startCamera())}
              disabled={isStartingCamera}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                isCameraActive
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {isCameraActive ? (
                <>
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Stop Camera</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isStartingCamera ? 'Starting...' : 'Start Camera'}</span>
                </>
              )}
            </button>
          </div>

          {/* Camera Viewport */}
          <div className="relative aspect-video w-full rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-950 overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${isCameraActive ? 'block' : 'hidden'}`}
            />

            {!isCameraActive && (
              <div className="p-6 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 text-emerald-400 flex items-center justify-center">
                  <ScanLine className="w-6 h-6" />
                </div>
                <p className="text-xs text-zinc-400 max-w-xs">
                  Click <strong>Start Camera</strong> to point your camera at any QR code or barcode.
                </p>
              </div>
            )}

            {isCameraActive && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-44 h-44 sm:w-52 sm:h-52 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
            )}
          </div>

          {/* Camera Options */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoStopAfterScan}
                onChange={(e) => setAutoStopAfterScan(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
              />
              <span>Auto-stop on detection</span>
            </label>

            {devices.length > 1 && (
              <select
                value={selectedDeviceId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedDeviceId(nextId);
                  if (isCameraActive) {
                    void startCamera(nextId);
                  }
                }}
                aria-label="Select camera device"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs max-w-[200px]"
              >
                {devices.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{cameraError}</p>
          )}
        </section>

        {/* Right: Image File Scanner */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <ImageUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Scan from Image File</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Upload or drop an image containing a QR code or barcode
              </p>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 transition cursor-pointer"
            >
              Choose Image
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileSelect(file);
              e.target.value = '';
            }}
            className="hidden"
          />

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
            className={`flex-1 min-h-[200px] rounded-2xl border-2 border-dashed p-4 flex flex-col items-center justify-center gap-3 text-center transition cursor-pointer ${
              isDraggingFile
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-300 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/50 hover:border-emerald-500/50'
            }`}
          >
            {uploadedPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploadedPreviewUrl}
                alt="Scanned image preview"
                className="max-h-40 w-auto rounded-lg object-contain shadow-xs"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ImageUp className="w-6 h-6" />
              </div>
            )}

            <div className="text-xs text-slate-600 dark:text-zinc-300">
              {isDecodingFile
                ? 'Reading QR / Barcode from image...'
                : uploadedPreviewUrl
                  ? 'Drop another image or click to replace'
                  : 'Drag & drop an image here, or click to select'}
            </div>
          </div>

          {fileError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>
          )}
        </section>
      </div>

      {/* Decoded Output Card */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition"
                >
                  <span>Open Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {onUseInGenerator && (
                <button
                  type="button"
                  onClick={() =>
                    onUseInGenerator(latestScan.parsed.rawText, latestScan.format)
                  }
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 transition cursor-pointer"
                >
                  Edit in Generator
                </button>
              )}

              <button
                type="button"
                onClick={() => handleCopy(latestScan.parsed.rawText, 'latest')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 transition cursor-pointer"
              >
                {copiedKey === 'latest' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Value</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {!latestScan ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
            Scan a QR code or barcode with your camera or upload an image file to inspect its decoded contents.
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
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                  Raw Payload
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  {latestScan.source === 'camera' ? 'Camera' : 'Image Upload'} · {latestScan.scannedAt}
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
                  <span className="text-[10px] text-slate-400 shrink-0">{item.scannedAt}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );

  async function handleFileSelect(file: File) {
    await handleImageFile(file);
  }
}
