"use client";

import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ImageUp,
  Link2,
  Binary,
} from "lucide-react";
import {
  decodeBase64Utf8,
  encodeBase64Utf8,
  parseUrlBreakdown,
} from "@/utils/devTools";
import { formatFileSize } from "@/utils/imageProcessor";

type EncodingSubMode = "base64-text" | "image-base64" | "url";

export function EncodingToolkitTab() {
  const [subMode, setSubMode] = useState<EncodingSubMode>("base64-text");

  // 1. Text Base64
  const [plainText, setPlainText] = useState("Biswas Box — বাংলা ইউনিকোড!");
  const [base64Text, setBase64Text] = useState(() =>
    encodeBase64Utf8("Biswas Box — বাংলা ইউনিকোড!", false),
  );
  const [urlSafeBase64, setUrlSafeBase64] = useState(false);
  const [b64Error, setB64Error] = useState<string | null>(null);

  // 2. Image to Base64
  const [imageDataUri, setImageDataUri] = useState<string>("");
  const [imageMeta, setImageMeta] = useState<{
    name: string;
    size: number;
    type: string;
  } | null>(null);
  const [isDraggingImg, setIsDraggingImg] = useState(false);
  const imgInputRef = useRef<HTMLInputElement>(null);

  // 3. URL Encoder / Decoder
  const [decodedUrlInput, setDecodedUrlInput] = useState(
    "https://biswasbox.vercel.app/tools/dev-toolkit?tab=encoding&q=বাংলা সার্চ",
  );
  const [encodedUrlInput, setEncodedUrlInput] = useState(() =>
    encodeURIComponent(
      "https://biswasbox.vercel.app/tools/dev-toolkit?tab=encoding&q=বাংলা সার্চ",
    ),
  );
  const [urlError, setUrlError] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleEncodeText = (
    nextPlain = plainText,
    nextUrlSafe = urlSafeBase64,
  ) => {
    setB64Error(null);
    setBase64Text(encodeBase64Utf8(nextPlain, nextUrlSafe));
  };

  const handleDecodeText = (nextB64 = base64Text) => {
    const res = decodeBase64Utf8(nextB64);
    if (!res.ok) {
      setB64Error(res.error);
      return;
    }
    setB64Error(null);
    setPlainText(res.text);
  };

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUri(reader.result);
        setImageMeta({ name: file.name, size: file.size, type: file.type });
      }
    };
    reader.readAsDataURL(file);
  };

  const rawImageBase64 = imageDataUri.includes(",")
    ? imageDataUri.split(",")[1]
    : "";
  const cssSnippet = imageDataUri
    ? `background-image: url("${imageDataUri}");`
    : "";

  const parsedUrl = parseUrlBreakdown(decodedUrlInput);

  return (
    <div className="space-y-4">
      {/* Sub-mode Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs">
        {(
          [
            { id: "base64-text", label: "Text Base64", icon: Binary },
            { id: "image-base64", label: "Image to Base64", icon: ImageUp },
            { id: "url", label: "URL Encode / Decode", icon: Link2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubMode(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-emerald-600 text-white shadow-2xs"
                  : "text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Text Base64 */}
      {subMode === "base64-text" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90">
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              Full UTF-8 / Unicode safe (supports Bengali &amp; emojis)
            </span>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={urlSafeBase64}
                onChange={(e) => {
                  const next = e.target.checked;
                  setUrlSafeBase64(next);
                  handleEncodeText(plainText, next);
                }}
                className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
              />
              <span>URL-Safe Base64 (- and _)</span>
            </label>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch gap-4">
            <section className="flex-1 min-w-0 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Plain Text (UTF-8)</h3>
                <button
                  type="button"
                  onClick={() => handleCopy(plainText, "b64-plain")}
                  disabled={!plainText}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs disabled:opacity-40 cursor-pointer"
                >
                  {copiedKey === "b64-plain" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
              <textarea
                value={plainText}
                onChange={(e) => setPlainText(e.target.value)}
                rows={8}
                placeholder="Enter plain UTF-8 text..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y"
              />
            </section>

            <div className="flex flex-row lg:flex-col justify-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleEncodeText()}
                className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Encode</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDecodeText()}
                className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Decode</span>
              </button>
            </div>

            <section className="flex-1 min-w-0 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Base64 Output</h3>
                <button
                  type="button"
                  onClick={() => handleCopy(base64Text, "b64-encoded")}
                  disabled={!base64Text}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs disabled:opacity-40 cursor-pointer"
                >
                  {copiedKey === "b64-encoded" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
              <textarea
                value={base64Text}
                onChange={(e) => setBase64Text(e.target.value)}
                rows={8}
                placeholder="Base64 string..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 font-mono text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y break-all"
              />
              {b64Error && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {b64Error}
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 2. Image to Base64 */}
      {subMode === "image-base64" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 space-y-4">
            <input
              ref={imgInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
                e.target.value = "";
              }}
              className="hidden"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingImg(true);
              }}
              onDragLeave={() => setIsDraggingImg(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingImg(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleImageFile(file);
              }}
              onClick={() => imgInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  imgInputRef.current?.click();
                }
              }}
              className={`min-h-55 rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center gap-3 text-center transition cursor-pointer ${
                isDraggingImg
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-slate-300 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/60 hover:border-emerald-500/50"
              }`}
            >
              {imageDataUri ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageDataUri}
                  alt="Base64 thumbnail preview"
                  className="max-h-36 w-auto rounded-lg object-contain shadow-xs"
                />
              ) : (
                <ImageUp className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              )}
              <div className="text-xs text-slate-600 dark:text-zinc-300">
                {imageMeta
                  ? `${imageMeta.name} (${formatFileSize(imageMeta.size)})`
                  : "Drop PNG, JPG, WebP, or SVG here, or click to select"}
              </div>
            </div>
          </section>

          <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 space-y-4">
            {[
              {
                key: "data-uri",
                label: "Data URI (data:image/...;base64,...)",
                value: imageDataUri,
              },
              {
                key: "raw-b64",
                label: "Raw Base64 String",
                value: rawImageBase64,
              },
              {
                key: "css-bg",
                label: "CSS background-image Snippet",
                value: cssSnippet,
              },
            ].map((block) => (
              <div key={block.key} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    {block.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(block.value, block.key)}
                    disabled={!block.value}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs disabled:opacity-40 cursor-pointer"
                  >
                    {copiedKey === block.key ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={3}
                  value={block.value}
                  placeholder="Upload an image on the left..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/60 font-mono text-[11px] text-slate-700 dark:text-zinc-300 resize-none"
                />
              </div>
            ))}
          </section>
        </div>
      )}

      {/* 3. URL Encoder / Decoder & Parameter Breakdown */}
      {subMode === "url" && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row items-stretch gap-4">
            <section className="flex-1 min-w-0 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Decoded URL / Text</h3>
                <button
                  type="button"
                  onClick={() => handleCopy(decodedUrlInput, "url-dec")}
                  disabled={!decodedUrlInput}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs disabled:opacity-40 cursor-pointer"
                >
                  {copiedKey === "url-dec" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
              <textarea
                value={decodedUrlInput}
                onChange={(e) => setDecodedUrlInput(e.target.value)}
                rows={5}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 font-mono text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
              />
            </section>

            <div className="flex flex-row lg:flex-col justify-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setUrlError(null);
                  setEncodedUrlInput(encodeURIComponent(decodedUrlInput));
                }}
                className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Encode</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setUrlError(null);
                    setDecodedUrlInput(decodeURIComponent(encodedUrlInput));
                  } catch {
                    setUrlError("Malformed percent-encoded URL sequence.");
                  }
                }}
                className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Decode</span>
              </button>
            </div>

            <section className="flex-1 min-w-0 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Encoded Component</h3>
                <button
                  type="button"
                  onClick={() => handleCopy(encodedUrlInput, "url-enc")}
                  disabled={!encodedUrlInput}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs disabled:opacity-40 cursor-pointer"
                >
                  {copiedKey === "url-enc" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
              <textarea
                value={encodedUrlInput}
                onChange={(e) => setEncodedUrlInput(e.target.value)}
                rows={5}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 font-mono text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 break-all"
              />
              {urlError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {urlError}
                </p>
              )}
            </section>
          </div>

          {/* URL Parameter Inspector */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 space-y-3">
            <h3 className="text-sm font-semibold">
              URL Structure &amp; Query Parameters
            </h3>
            {!parsedUrl.ok ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {parsedUrl.error}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800">
                    <div className="text-[11px] text-slate-400">Protocol</div>
                    <div className="text-xs font-mono font-semibold mt-0.5">
                      {parsedUrl.protocol}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800">
                    <div className="text-[11px] text-slate-400">Host</div>
                    <div className="text-xs font-mono font-semibold mt-0.5 break-all">
                      {parsedUrl.host}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800">
                    <div className="text-[11px] text-slate-400">Path</div>
                    <div className="text-xs font-mono font-semibold mt-0.5 break-all">
                      {parsedUrl.pathname}
                    </div>
                  </div>
                </div>

                {parsedUrl.params.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    No query parameters found in this URL.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200/70 dark:border-zinc-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-zinc-950/60 text-slate-500 dark:text-zinc-400">
                        <tr>
                          <th className="px-3 py-2 font-medium">Key</th>
                          <th className="px-3 py-2 font-medium">
                            Decoded Value
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                        {parsedUrl.params.map((p, idx) => (
                          <tr key={`${p.key}-${idx}`}>
                            <td className="px-3 py-2 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                              {p.key}
                            </td>
                            <td className="px-3 py-2 font-mono break-all">
                              {p.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
