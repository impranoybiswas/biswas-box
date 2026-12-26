"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileUp,
  Globe,
  HardDrive,
  Loader2,
  LogIn,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { signIn, useSession } from "@/lib/auth-client";
import { useLocalStorageState, useMounted } from "@/hooks/useClientStorage";
import type { PublicSharedFile } from "@/types/telegramShare";
import {
  formatBytes,
  formatReadableFileType,
  formatShareDateTime,
} from "@/utils/shareFileUtils";
import {
  ToolButton,
  ToolCard,
  ToolPageContainer,
  ToolPageHeader,
} from "@/components/ui/ToolUI";
import { UrlImportInput } from "@/components/ui/UrlImportInput";
import {
  ShareFileIcon,
  ShareQrPreview,
} from "@/components/telegram-share/ShareFilePrimitives";

const GUEST_SHARES_KEY = "biswas_box_tg_shares";
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

interface UploadApiResponse {
  item?: PublicSharedFile;
  sharePath?: string;
  error?: string;
}

async function fetchCloudHistoryFromApi(): Promise<PublicSharedFile[] | null> {
  const res = await fetch("/api/telegram-share/history", {
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { items?: PublicSharedFile[] };
  return Array.isArray(data.items) ? data.items : null;
}

function uploadFileWithProgress(
  file: File,
  onProgress: (percent: number) => void,
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/telegram-share/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(
          99,
          Math.round((event.loaded / event.total) * 100),
        );
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(
          xhr.responseText || "{}",
        ) as UploadApiResponse;
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(parsed);
        } else {
          reject(
            new Error(
              parsed.error || `Upload failed with status ${xhr.status}.`,
            ),
          );
        }
      } catch {
        reject(new Error(`Upload failed with status ${xhr.status}.`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error occurred while uploading the file."));
    };

    const formData = new FormData();
    formData.append("file", file, file.name);
    xhr.send(formData);
  });
}

export default function TelegramCloudSharePage() {
  const mounted = useMounted();
  const { data: session, isPending: sessionPending } = useSession();
  const isAuthenticated = Boolean(session?.user?.id);

  const [guestHistory, setGuestHistory] = useLocalStorageState<
    PublicSharedFile[]
  >(GUEST_SHARES_KEY, []);
  const [cloudHistory, setCloudHistory] = useState<PublicSharedFile[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [uploadSourceTab, setUploadSourceTab] = useState<"file" | "url">("file");
  const [pendingRemoteFile, setPendingRemoteFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadFileName, setUploadFileName] = useState("");
  const [uploadFileSize, setUploadFileSize] = useState(0);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [latestShare, setLatestShare] = useState<PublicSharedFile | null>(null);
  const [showLatestQr, setShowLatestQr] = useState(false);
  const [activeRowQrId, setActiveRowQrId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const buildAbsoluteShareUrl = useCallback(
    (shareId: string) => {
      if (!mounted || typeof window === "undefined") return `/share/${shareId}`;
      return `${window.location.origin}/share/${shareId}`;
    },
    [mounted],
  );

  const fetchCloudHistory = useCallback(async () => {
    setLoadingCloud(true);
    try {
      const items = await fetchCloudHistoryFromApi();
      if (items) {
        setCloudHistory(items);
      }
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoadingCloud(true);
        return fetchCloudHistoryFromApi();
      })
      .then((items) => {
        if (!cancelled && items) {
          setCloudHistory(items);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCloud(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (isUploading) return;
      if (file.size <= 0) {
        setUploadError("The selected file is empty (0 bytes).");
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadError(
          `File is too large (${formatBytes(file.size)}). Telegram Bot API supports up to 50 MB per file.`,
        );
        return;
      }

      setUploadError(null);
      setIsUploading(true);
      setUploadFileName(file.name || "pasted-file");
      setUploadFileSize(file.size);
      setUploadPercent(0);

      try {
        const res = await uploadFileWithProgress(file, (pct) => {
          setUploadPercent(pct);
        });

        if (!res.item) {
          throw new Error("Server did not return uploaded file metadata.");
        }

        const created = res.item;
        setLatestShare(created);
        setShowLatestQr(false);

        if (isAuthenticated) {
          setCloudHistory((prev) => [
            created,
            ...prev.filter((it) => it.shareId !== created.shareId),
          ]);
        } else {
          setGuestHistory((prev) => [
            created,
            ...prev.filter((it) => it.shareId !== created.shareId),
          ]);
        }
      } catch (err: unknown) {
        setUploadError(
          err instanceof Error ? err.message : "Failed to upload file.",
        );
      } finally {
        setIsUploading(false);
      }
    },
    [isUploading, isAuthenticated, setGuestHistory],
  );

  // Support Ctrl+V paste anywhere on the page for quick screenshot / image sharing
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file") {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            e.preventDefault();
            const namedFile =
              pastedFile.name && pastedFile.name !== "image.png"
                ? pastedFile
                : new File(
                    [pastedFile],
                    `screenshot-${new Date().toISOString().slice(11, 19).replace(/:/g, "-")}.${(
                      pastedFile.type.split("/")[1] || "png"
                    ).replace(/[^a-z0-9]/gi, "")}`,
                    { type: pastedFile.type || "image/png" },
                  );
            void handleUploadFile(namedFile);
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleUploadFile]);

  const handleCopyShareLink = async (shareId: string, copyKey: string) => {
    const fullUrl = buildAbsoluteShareUrl(shareId);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(copyKey);
      setTimeout(() => {
        setCopiedId((prev) => (prev === copyKey ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDeleteShare = async (shareId: string) => {
    if (isAuthenticated) {
      setDeletingId(shareId);
      try {
        const res = await fetch(`/api/telegram-share/${shareId}`, {
          method: "DELETE",
        });
        if (res.ok) {
          setCloudHistory((prev) =>
            prev.filter((item) => item.shareId !== shareId),
          );
          if (latestShare?.shareId === shareId) setLatestShare(null);
        }
      } finally {
        setDeletingId(null);
      }
    } else {
      setGuestHistory((prev) =>
        prev.filter((item) => item.shareId !== shareId),
      );
      if (latestShare?.shareId === shareId) setLatestShare(null);
    }
  };

  const handleSignIn = async () => {
    try {
      setSigningIn(true);
      await signIn.social({
        provider: "google",
        callbackURL: "/tools/telegram-share",
      });
    } catch {
      setSigningIn(false);
    }
  };

  const historyItems = isAuthenticated ? cloudHistory : guestHistory;

  return (
    <ToolPageContainer>
      <ToolPageHeader
        title="Send File URL"
        description="Upload any file up to 50 MB for instant no-login share links, media previews, and downloads."
        actions={
          <div className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Max 50 MB per file</span>
          </div>
        }
      />

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleUploadFile(file);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Source Switcher: Local File vs Share from URL */}
      <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => setUploadSourceTab("file")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            uploadSourceTab === "file"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Local File</span>
        </button>
        <button
          type="button"
          onClick={() => setUploadSourceTab("url")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            uploadSourceTab === "url"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Share from URL</span>
        </button>
      </div>

      {/* Upload Dropzone or URL Importer */}
      {!sessionPending && !isAuthenticated ? (
        <ToolCard className="border-amber-500/35 bg-amber-500/5 p-6 sm:p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <LogIn className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Sign in required to upload &amp; share files
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
              Please sign in with Google to upload files or share remote URLs through Cloud Share.
            </p>
          </div>
          <div>
            <ToolButton
              variant="primary"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? "Redirecting..." : "Sign in with Google"}</span>
            </ToolButton>
          </div>
        </ToolCard>
      ) : uploadSourceTab === "url" ? (
        <ToolCard className="space-y-4">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
              Fetch &amp; Share Remote File via Cloud Share
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Enter any public file URL (up to 50 MB). Preview its size and type before generating a share link.
            </p>
          </div>

          <UrlImportInput
            placeholder="https://example.com/report.pdf"
            buttonLabel="Fetch File"
            defaultFilename="shared-file"
            disabled={isUploading}
            onImport={({ file }) => {
              if (file.size > MAX_UPLOAD_BYTES) {
                setUploadError("Fetched file exceeds the 50 MB Cloud Share limit.");
                setPendingRemoteFile(null);
                return;
              }
              setUploadError(null);
              setPendingRemoteFile(file);
            }}
          />

          {pendingRemoteFile && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ShareFileIcon
                  mimeType={pendingRemoteFile.type || "application/octet-stream"}
                  fileName={pendingRemoteFile.name}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                    {pendingRemoteFile.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {formatReadableFileType(
                      pendingRemoteFile.type || "application/octet-stream",
                      pendingRemoteFile.name,
                    )}{" "}
                    · {formatBytes(pendingRemoteFile.size)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ToolButton
                  variant="secondary"
                  disabled={isUploading}
                  onClick={() => setPendingRemoteFile(null)}
                >
                  Clear
                </ToolButton>
                <ToolButton
                  variant="primary"
                  disabled={isUploading}
                  onClick={() => {
                    const target = pendingRemoteFile;
                    setPendingRemoteFile(null);
                    void handleUploadFile(target);
                  }}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <CloudUpload className="w-3.5 h-3.5" />
                      <span>Send &amp; Share</span>
                    </>
                  )}
                </ToolButton>
              </div>
            </div>
          )}
        </ToolCard>
      ) : (
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleUploadFile(file);
        }}
        onClick={() => {
          if (!isUploading) fileInputRef.current?.click();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isUploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-4 ${
          isDraggingOver
            ? "border-emerald-500 bg-emerald-500/10 scale-[1.005]"
            : "border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/85 hover:border-emerald-500/60 hover:bg-slate-50/70 dark:hover:bg-zinc-900"
        }`}
      >
        <div className="w-15 h-15 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          {isUploading ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : (
            <CloudUpload className="w-7 h-7" />
          )}
        </div>

        {isUploading ? (
          <div className="w-full max-w-md space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                {uploadFileName}
              </span>
              <span className="text-slate-500 dark:text-zinc-400 tabular-nums shrink-0">
                {formatBytes(uploadFileSize)}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>

            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {uploadPercent < 100
                ? `Uploading to server... ${uploadPercent}%`
                : "Storing in Telegram Cloud..."}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-1.5 max-w-lg">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
                Drop a file here, click to browse, or press Ctrl+V to paste
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                Supports Images (JPG, PNG, WebP, GIF), Documents (PDF, DOCX,
                XLSX, TXT, CSV), Audio/Video (MP3, MP4), and Archives (ZIP,
                RAR).
              </p>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold shadow-xs">
              <Upload className="w-4 h-4" />
              <span>Choose File (Max 50 MB)</span>
            </span>
          </>
        )}
      </section>
      )}

      {uploadError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {uploadError}
        </div>
      )}

      {/* Instant Share Card (Shown Upon Upload) */}
      {latestShare && (
        <ToolCard className="border-emerald-500/35 bg-emerald-500/4 dark:bg-emerald-950/20 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ShareFileIcon
                mimeType={latestShare.mimeType}
                fileName={latestShare.fileName}
                size="lg"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Ready to Share
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {latestShare.fileName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {formatReadableFileType(
                    latestShare.mimeType,
                    latestShare.fileName,
                  )}{" "}
                  · {formatBytes(latestShare.fileSize)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant={showLatestQr ? "active" : "secondary"}
                onClick={() => setShowLatestQr((prev) => !prev)}
              >
                <QrCode className="w-4 h-4" />
                <span>QR Code</span>
              </ToolButton>

              <Link
                href={`/share/${latestShare.shareId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600 hover:bg-emerald-500 px-3.5 text-xs font-semibold text-white shadow-xs transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Preview</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              value={buildAbsoluteShareUrl(latestShare.shareId)}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              aria-label="Shareable URL"
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs sm:text-sm font-mono text-slate-700 dark:text-zinc-200 focus:outline-none"
            />
            <ToolButton
              variant="primary"
              onClick={() =>
                void handleCopyShareLink(
                  latestShare.shareId,
                  `latest-${latestShare.shareId}`,
                )
              }
              className="shrink-0"
            >
              {copiedId === `latest-${latestShare.shareId}` ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied Link</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Link</span>
                </>
              )}
            </ToolButton>
          </div>

          {showLatestQr && (
            <div className="pt-2 flex justify-center sm:justify-start">
              <ShareQrPreview
                url={buildAbsoluteShareUrl(latestShare.shareId)}
                fileName={latestShare.fileName}
              />
            </div>
          )}
        </ToolCard>
      )}

      {/* Guest Sync Hint Banner */}
      {!sessionPending && !isAuthenticated && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-900/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
            <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              Sign in with Google to sync your sharing history across devices in
              Google Sheets.
            </span>
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="inline-flex h-9 items-center justify-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer shrink-0 disabled:opacity-60"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{signingIn ? "Redirecting..." : "Sign in with Google"}</span>
          </button>
        </div>
      )}

      {/* Sharing History List */}
      <ToolCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
              Shared Files History
            </h2>
          </div>

          {isAuthenticated && (
            <ToolButton
              variant="secondary"
              onClick={() => void fetchCloudHistory()}
              disabled={loadingCloud}
              className="h-8 px-2.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingCloud ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </ToolButton>
          )}
        </div>

        {loadingCloud && historyItems.length === 0 ? (
          <div className="space-y-2.5">
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
          </div>
        ) : historyItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 py-10 px-4 text-center space-y-2">
            <FileUp className="w-8 h-8 mx-auto text-slate-300 dark:text-zinc-600" />
            <div className="text-sm font-medium text-slate-700 dark:text-zinc-200">
              No shared files yet
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Upload your first file above to generate an instant public link
              and QR code.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {historyItems.map((item) => {
              const copyKey = `row-${item.shareId}`;
              const isQrOpen = activeRowQrId === item.shareId;

              return (
                <div
                  key={item.shareId}
                  className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 p-3 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ShareFileIcon
                        mimeType={item.mimeType}
                        fileName={item.fileName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
                          {item.fileName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                          <span>{formatBytes(item.fileSize)}</span>
                          <span>·</span>
                          <span>
                            {mounted ? formatShareDateTime(item.createdAt) : ""}
                          </span>
                          <span>·</span>
                          <span>{item.downloadCount} downloads</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyShareLink(item.shareId, copyKey)
                        }
                        className="inline-flex h-8 items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-400/60 text-xs font-medium text-slate-700 dark:text-zinc-200 transition cursor-pointer"
                      >
                        {copiedId === copyKey ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-emerald-600 dark:text-emerald-400">
                              Copied
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveRowQrId((prev) =>
                            prev === item.shareId ? null : item.shareId,
                          )
                        }
                        title="Toggle QR code"
                        aria-label={`Show QR code for ${item.fileName}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer ${
                          isQrOpen
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>

                      <Link
                        href={`/share/${item.shareId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open public preview"
                        aria-label={`Preview ${item.fileName}`}
                        className="inline-flex h-8 items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-400/60 text-xs font-medium text-slate-700 dark:text-zinc-200 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </Link>

                      <a
                        href={`/api/telegram-share/file/${item.shareId}?mode=download`}
                        title="Download file"
                        aria-label={`Download ${item.fileName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-400/60 text-emerald-600 dark:text-emerald-400 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleDeleteShare(item.shareId)}
                        disabled={deletingId === item.shareId}
                        title="Remove from history"
                        aria-label={`Remove ${item.fileName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 text-slate-400 transition cursor-pointer disabled:opacity-45"
                      >
                        {deletingId === item.shareId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isQrOpen && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-zinc-800 flex justify-center sm:justify-start">
                      <ShareQrPreview
                        url={buildAbsoluteShareUrl(item.shareId)}
                        fileName={item.fileName}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ToolCard>
    </ToolPageContainer>
  );
}
