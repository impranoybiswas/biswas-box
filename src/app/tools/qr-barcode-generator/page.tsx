"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import {
  Barcode,
  Contact,
  Download,
  Link as LinkIcon,
  QrCode,
  ScanLine,
  Smartphone,
  Wifi,
} from "lucide-react";
import {
  buildPaymentQrPayload,
  buildVCardQrPayload,
  buildWifiQrPayload,
  type PaymentQrConfig,
  type QrPresetType,
  type VCardQrConfig,
  type WifiQrConfig,
} from "@/utils/qrBarcodeUtils";
import { CodeScannerPanel } from "@/components/qr-barcode/CodeScannerPanel";
import { ToolPageContainer, ToolPageHeader } from "@/components/ui/ToolUI";
import { TabQuerySync } from "@/components/ui/TabQuerySync";

type GeneratorMode = "qr" | "barcode" | "scan";
const GENERATOR_MODES: readonly GeneratorMode[] = ["qr", "barcode", "scan"];
type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";
type BarcodeFormat = "CODE128" | "EAN13" | "UPC" | "CODE39";

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function validateBarcodeData(
  format: BarcodeFormat,
  data: string,
): string | null {
  const trimmed = data.trim();
  if (!trimmed) return "Enter text or digits to generate a barcode.";

  if (format === "EAN13") {
    if (!/^\d{12,13}$/.test(trimmed)) {
      return "EAN-13 requires exactly 12 digits (or 13 digits with valid checksum).";
    }
  } else if (format === "UPC") {
    if (!/^\d{11,12}$/.test(trimmed)) {
      return "UPC-A requires exactly 11 digits (or 12 digits with valid checksum).";
    }
  } else if (format === "CODE39") {
    if (!/^[A-Z0-9\-. $/+%]+$/.test(trimmed)) {
      return "CODE39 supports uppercase A-Z, digits 0-9, space, and - . $ / + %.";
    }
  }
  return null;
}

export default function QrBarcodeGeneratorPage() {
  const [mode, setMode] = useState<GeneratorMode>("qr");

  // --- QR Code State ---
  const [qrPreset, setQrPreset] = useState<QrPresetType>("text");
  const [plainText, setPlainText] = useState("https://biswasbox.vercel.app");
  const [wifi, setWifi] = useState<WifiQrConfig>({
    ssid: "Biswas-Home-5G",
    password: "",
    encryption: "WPA",
    hidden: false,
  });
  const [payment, setPayment] = useState<PaymentQrConfig>({
    provider: "bKash",
    accountNumber: "01700000000",
    amount: "",
    reference: "Invoice #101",
  });
  const [vcard, setVcard] = useState<VCardQrConfig>({
    fullName: "",
    phone: "",
    email: "",
    organization: "",
  });

  const [qrFgColor, setQrFgColor] = useState("#0f172a");
  const [qrBgColor, setQrBgColor] = useState("#ffffff");
  const [qrSize, setQrSize] = useState(256);
  const [qrEcc, setQrEcc] = useState<ErrorCorrectionLevel>("M");
  const [qrError, setQrError] = useState<string | null>(null);

  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  // --- Barcode State ---
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormat>("CODE128");
  const [barcodeValue, setBarcodeValue] = useState("BISWAS-BOX-2026");
  const [barWidth, setBarWidth] = useState(2);
  const [barHeight, setBarHeight] = useState(90);
  const [barLineColor, setBarLineColor] = useState("#000000");
  const [barBgColor, setBarBgColor] = useState("#ffffff");
  const [showBarText, setShowBarText] = useState(true);
  const [barcodeRenderError, setBarcodeRenderError] = useState<string | null>(
    null,
  );

  const barcodeSvgRef = useRef<SVGSVGElement>(null);

  const qrPayload = useMemo(() => {
    switch (qrPreset) {
      case "text":
        return plainText.trim();
      case "wifi":
        return buildWifiQrPayload(wifi);
      case "payment":
        return buildPaymentQrPayload(payment);
      case "vcard":
        return buildVCardQrPayload(vcard);
    }
  }, [qrPreset, plainText, wifi, payment, vcard]);

  // Render QR onto <canvas>
  useEffect(() => {
    if (mode !== "qr") return;
    const canvas = qrCanvasRef.current;
    if (!canvas) return;

    if (!qrPayload) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let cancelled = false;
    QRCode.toCanvas(canvas, qrPayload, {
      width: qrSize,
      margin: 2,
      errorCorrectionLevel: qrEcc,
      color: {
        dark: qrFgColor,
        light: qrBgColor,
      },
    })
      .then(() => {
        if (!cancelled) setQrError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setQrError(
            err instanceof Error ? err.message : "Unable to generate QR code.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, qrPayload, qrSize, qrEcc, qrFgColor, qrBgColor]);

  const barcodeValidationError = useMemo(
    () => validateBarcodeData(barcodeFormat, barcodeValue),
    [barcodeFormat, barcodeValue],
  );

  // Render 1D Barcode onto <svg>
  useEffect(() => {
    if (mode !== "barcode") return;
    const svgEl = barcodeSvgRef.current;
    if (!svgEl) return;

    if (barcodeValidationError) {
      svgEl.innerHTML = "";
      return;
    }

    try {
      JsBarcode(svgEl, barcodeValue.trim(), {
        format: barcodeFormat,
        width: barWidth,
        height: barHeight,
        lineColor: barLineColor,
        background: barBgColor,
        displayValue: showBarText,
        margin: 12,
        fontSize: 14,
      });
      Promise.resolve().then(() => setBarcodeRenderError(null));
    } catch (err: unknown) {
      svgEl.innerHTML = "";
      const msg =
        err instanceof Error
          ? err.message
          : "Invalid data for the selected barcode format.";
      Promise.resolve().then(() => setBarcodeRenderError(msg));
    }
  }, [
    mode,
    barcodeValue,
    barcodeFormat,
    barcodeValidationError,
    barWidth,
    barHeight,
    barLineColor,
    barBgColor,
    showBarText,
  ]);

  const handleDownloadQrPng = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !qrPayload) return;
    const dataUrl = canvas.toDataURL("image/png");
    triggerDownload(dataUrl, `biswas-box-qr-${qrPreset}.png`);
  };

  const handleDownloadQrSvg = async () => {
    if (!qrPayload) return;
    const svgString = await QRCode.toString(qrPayload, {
      type: "svg",
      width: qrSize,
      margin: 2,
      errorCorrectionLevel: qrEcc,
      color: {
        dark: qrFgColor,
        light: qrBgColor,
      },
    });
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `biswas-box-qr-${qrPreset}.svg`);
    URL.revokeObjectURL(url);
  };

  const handleDownloadBarcodeSvg = () => {
    const svgEl = barcodeSvgRef.current;
    if (!svgEl || barcodeValidationError || barcodeRenderError) return;
    const serializer = new XMLSerializer();
    const svgSource = serializer.serializeToString(svgEl);
    const blob = new Blob([svgSource], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `biswas-box-${barcodeFormat.toLowerCase()}.svg`);
    URL.revokeObjectURL(url);
  };

  const handleDownloadBarcodePng = () => {
    const svgEl = barcodeSvgRef.current;
    if (!svgEl || barcodeValidationError || barcodeRenderError) return;
    const serializer = new XMLSerializer();
    const svgSource = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgSource], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width || 400;
      canvas.height = img.height || 140;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = barBgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL("image/png");
        triggerDownload(
          pngUrl,
          `biswas-box-${barcodeFormat.toLowerCase()}.png`,
        );
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleFormatChange = (nextFormat: BarcodeFormat) => {
    setBarcodeFormat(nextFormat);
    setBarcodeRenderError(null);
    if (nextFormat === "EAN13" && !/^\d{12,13}$/.test(barcodeValue.trim())) {
      setBarcodeValue("890103089551");
    } else if (
      nextFormat === "UPC" &&
      !/^\d{11,12}$/.test(barcodeValue.trim())
    ) {
      setBarcodeValue("03600029145");
    } else if (nextFormat === "CODE39") {
      setBarcodeValue(
        barcodeValue.toUpperCase().replace(/[^A-Z0-9\-. $/+%]/g, "") ||
          "BISWAS-2026",
      );
    }
  };

  const handleUseScannedInGenerator = (text: string, format: string) => {
    if (
      format === "QR CODE" ||
      format === "DATA MATRIX" ||
      format === "AZTEC"
    ) {
      setQrPreset("text");
      setPlainText(text);
      setMode("qr");
      return;
    }

    if (format === "EAN-13") setBarcodeFormat("EAN13");
    else if (format === "UPC-A") setBarcodeFormat("UPC");
    else if (format === "CODE 39") setBarcodeFormat("CODE39");
    else setBarcodeFormat("CODE128");

    setBarcodeValue(text);
    setMode("barcode");
  };

  const effectiveBarcodeError = barcodeValidationError || barcodeRenderError;

  return (
    <ToolPageContainer>
      <Suspense fallback={null}>
        <TabQuerySync
          paramKey="mode"
          validValues={GENERATOR_MODES}
          onSync={setMode}
        />
      </Suspense>
      <ToolPageHeader
        title="QR & Barcode Studio"
        description="Generate customizable QR codes & 1D barcodes, or scan from camera and image files"
      />

      {/* 3-Tab Mode Switcher Placed Cleanly Below Header */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 shadow-xs w-full"
        role="tablist"
        aria-label="QR and Barcode Tool Modes"
      >
        {(
          [
            {
              id: "qr",
              label: "QR Generator",
              mobileLabel: "QR Code",
              icon: QrCode,
            },
            {
              id: "barcode",
              label: "Barcode Generator",
              mobileLabel: "Barcode",
              icon: Barcode,
            },
            {
              id: "scan",
              label: "Scan QR / Barcode",
              mobileLabel: "Scan",
              icon: ScanLine,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(tab.id)}
              className={`inline-flex h-10 items-center justify-center gap-2 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/80"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.mobileLabel}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: QR Code Generator */}
      {mode === "qr" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                QR Content Preset
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "text", label: "URL / Text", icon: LinkIcon },
                    { id: "wifi", label: "Wi-Fi Network", icon: Wifi },
                    {
                      id: "payment",
                      label: "bKash / Nagad Note",
                      icon: Smartphone,
                    },
                    { id: "vcard", label: "vCard Contact", icon: Contact },
                  ] as const
                ).map((preset) => {
                  const Icon = preset.icon;
                  const active = qrPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setQrPreset(preset.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent"
                          : "border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {qrPreset === "text" && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-zinc-200">
                  URL or Plain Text
                </label>
                <textarea
                  value={plainText}
                  onChange={(e) => setPlainText(e.target.value)}
                  rows={4}
                  placeholder="https://example.com or any text..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
                />
              </div>
            )}

            {qrPreset === "wifi" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Network Name (SSID)
                  </label>
                  <input
                    type="text"
                    value={wifi.ssid}
                    onChange={(e) => setWifi({ ...wifi, ssid: e.target.value })}
                    placeholder="MyWiFi"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Encryption
                  </label>
                  <select
                    value={wifi.encryption}
                    onChange={(e) =>
                      setWifi({
                        ...wifi,
                        encryption: e.target
                          .value as WifiQrConfig["encryption"],
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">None (Open)</option>
                  </select>
                </div>
                {wifi.encryption !== "nopass" && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                      Password
                    </label>
                    <input
                      type="text"
                      value={wifi.password}
                      onChange={(e) =>
                        setWifi({ ...wifi, password: e.target.value })
                      }
                      placeholder="Wi-Fi password"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                    />
                  </div>
                )}
                <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wifi.hidden}
                    onChange={(e) =>
                      setWifi({ ...wifi, hidden: e.target.checked })
                    }
                    className="w-3.5 h-3.5 accent-emerald-600"
                  />
                  <span>Hidden SSID</span>
                </label>
              </div>
            )}

            {qrPreset === "payment" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Wallet Provider
                  </label>
                  <select
                    value={payment.provider}
                    onChange={(e) =>
                      setPayment({
                        ...payment,
                        provider: e.target.value as PaymentQrConfig["provider"],
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  >
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Rocket">Rocket</option>
                    <option value="Upay">Upay</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Account / Wallet Number
                  </label>
                  <input
                    type="text"
                    value={payment.accountNumber}
                    onChange={(e) =>
                      setPayment({ ...payment, accountNumber: e.target.value })
                    }
                    placeholder="01XXXXXXXXX"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Amount (BDT, Optional)
                  </label>
                  <input
                    type="text"
                    value={payment.amount}
                    onChange={(e) =>
                      setPayment({ ...payment, amount: e.target.value })
                    }
                    placeholder="e.g. 1500"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Reference Note
                  </label>
                  <input
                    type="text"
                    value={payment.reference}
                    onChange={(e) =>
                      setPayment({ ...payment, reference: e.target.value })
                    }
                    placeholder="Invoice or note"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
              </div>
            )}

            {qrPreset === "vcard" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={vcard.fullName}
                    onChange={(e) =>
                      setVcard({ ...vcard, fullName: e.target.value })
                    }
                    placeholder="Full Name"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={vcard.phone}
                    onChange={(e) =>
                      setVcard({ ...vcard, phone: e.target.value })
                    }
                    placeholder="+8801XXXXXXXXX"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={vcard.email}
                    onChange={(e) =>
                      setVcard({ ...vcard, email: e.target.value })
                    }
                    placeholder="name@example.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                    Organization (Optional)
                  </label>
                  <input
                    type="text"
                    value={vcard.organization}
                    onChange={(e) =>
                      setVcard({ ...vcard, organization: e.target.value })
                    }
                    placeholder="Company / Organization"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="color"
                    value={qrFgColor}
                    onChange={(e) => setQrFgColor(e.target.value)}
                    className="size-8 cursor-pointer appearance-none rounded-full bg-transparent p-0 overflow-hidden [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-none [&::-moz-color-swatch]:rounded-full border border-slate-200 dark:border-zinc-700"
                  />
                  <span>Foreground</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="color"
                    value={qrBgColor}
                    onChange={(e) => setQrBgColor(e.target.value)}
                    className="size-8 cursor-pointer appearance-none rounded-full bg-transparent p-0 overflow-hidden [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-none [&::-moz-color-swatch]:rounded-full border border-slate-200 dark:border-zinc-700"
                  />
                  <span>Background</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  Error Correction Level
                </label>
                <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-800 p-0.5 bg-slate-50 dark:bg-zinc-950/60">
                  {(["L", "M", "Q", "H"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setQrEcc(lvl)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                        qrEcc === lvl
                          ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
                          : "text-slate-500 dark:text-zinc-400"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  <span>Export Size</span>
                  <span className="tabular-nums">
                    {qrSize} × {qrSize} px
                  </span>
                </div>
                <input
                  type="range"
                  min={128}
                  max={512}
                  step={16}
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col items-center space-y-4">
            <div className="w-full flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Live QR Preview
              </h2>
              <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                ECC: {qrEcc} · {qrSize}px
              </span>
            </div>

            <div className="w-full min-h-70 rounded-2xl border border-slate-200/70 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-6 flex items-center justify-center overflow-hidden">
              {!qrPayload ? (
                <p className="text-xs text-slate-400 dark:text-zinc-500 text-center">
                  Enter content on the left to preview your QR code.
                </p>
              ) : qrError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400 text-center">
                  {qrError}
                </p>
              ) : (
                <canvas
                  ref={qrCanvasRef}
                  className="max-w-full h-auto rounded-lg shadow-xs"
                />
              )}
            </div>

            {qrPayload && (
              <div className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                {qrPayload}
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadQrPng}
                disabled={!qrPayload || !!qrError}
                className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadQrSvg}
                disabled={!qrPayload || !!qrError}
                className="h-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>Download SVG</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Barcode Generator */}
      {mode === "barcode" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Barcode Format
              </div>
              <div className="flex flex-wrap gap-2">
                {(["CODE128", "EAN13", "UPC", "CODE39"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleFormatChange(fmt)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                      barcodeFormat === fmt
                        ? "bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent"
                        : "border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="barcode-data-input"
                className="block text-sm font-medium text-slate-700 dark:text-zinc-200"
              >
                Barcode Data
              </label>
              <input
                id="barcode-data-input"
                type="text"
                value={barcodeValue}
                onChange={(e) => setBarcodeValue(e.target.value)}
                placeholder="Enter text or digits..."
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/70 text-sm font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
              {effectiveBarcodeError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {effectiveBarcodeError}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  <span>Bar Width</span>
                  <span className="tabular-nums">{barWidth}px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.5}
                  value={barWidth}
                  onChange={(e) => setBarWidth(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                  <span>Bar Height</span>
                  <span className="tabular-nums">{barHeight}px</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={160}
                  step={5}
                  value={barHeight}
                  onChange={(e) => setBarHeight(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="color"
                    value={barLineColor}
                    onChange={(e) => setBarLineColor(e.target.value)}
                    className="size-8 cursor-pointer appearance-none rounded-full bg-transparent p-0 overflow-hidden [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-none [&::-moz-color-swatch]:rounded-full border border-slate-200 dark:border-zinc-700"
                  />
                  <span>Bar Color</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="color"
                    value={barBgColor}
                    onChange={(e) => setBarBgColor(e.target.value)}
                    className="size-8 cursor-pointer appearance-none rounded-full bg-transparent p-0 overflow-hidden [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-full [&::-moz-color-swatch]:border-none [&::-moz-color-swatch]:rounded-full border border-slate-200 dark:border-zinc-700"
                  />
                  <span>Background</span>
                </label>
              </div>

              <div className="flex items-center">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showBarText}
                    onChange={(e) => setShowBarText(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <span>Show human-readable text below bars</span>
                </label>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col items-center space-y-4">
            <div className="w-full flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Live Barcode Preview
              </h2>
              <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                {barcodeFormat}
              </span>
            </div>

            <div className="w-full min-h-60 rounded-2xl border border-slate-200/70 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-5 flex items-center justify-center overflow-x-auto">
              {effectiveBarcodeError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400 text-center">
                  {effectiveBarcodeError}
                </p>
              ) : (
                <svg
                  ref={barcodeSvgRef}
                  className="max-w-full h-auto rounded-lg"
                />
              )}
              {effectiveBarcodeError && (
                <svg ref={barcodeSvgRef} className="hidden" />
              )}
            </div>

            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBarcodePng}
                disabled={!!effectiveBarcodeError}
                className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBarcodeSvg}
                disabled={!!effectiveBarcodeError}
                className="h-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>Download SVG</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: QR & Barcode Scanner */}
      {mode === "scan" && (
        <CodeScannerPanel onUseInGenerator={handleUseScannedInGenerator} />
      )}
    </ToolPageContainer>
  );
}
