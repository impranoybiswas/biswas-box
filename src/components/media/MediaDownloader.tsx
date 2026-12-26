'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Clock,
  Copy,
  Download,
  Film,
  Globe,
  History,
  Image as ImageIcon,
  Loader2,
  LogIn,
  Music,
  Play,
  Radio,
  RefreshCw,
  ShieldAlert,
  Square,
  Trash2,
  Tv,
  Video,
  X,
} from 'lucide-react';
import { signIn, useSession } from '@/lib/auth-client';
import { useLocalStorageState, useMounted } from '@/hooks/useClientStorage';
import {
  ToolButton,
  ToolCard,
  ToolPageContainer,
  ToolPageHeader,
  ToolToast,
} from '@/components/ui/ToolUI';
import {
  detectMediaSource,
  fetchWithProxyFallback,
  formatBytesCompact,
  parseM3u8Playlist,
  remuxHlsSegmentsToMp4,
  type HlsVariant,
  type ParsedM3u8,
} from '@/utils/hlsParser';

type ActiveTab = 'social' | 'hls' | 'history';
type QualityPreset = 'best' | '1080p' | '720p' | '480p' | '360p' | 'audio';

interface MediaFormatOption {
  id: QualityPreset;
  label: string;
  ext: string;
}

interface MediaInfoResponse {
  available?: boolean;
  installHint?: string;
  error?: string;
  title?: string;
  thumbnail?: string | null;
  duration?: number | null;
  uploader?: string;
  webpageUrl?: string;
  directUrl?: string | null;
  formats?: MediaFormatOption[];
}

interface DownloadHistoryItem {
  id: string;
  url: string;
  title: string;
  platform: string;
  format: string;
  timestamp: string;
}

interface HlsGlobalWindow extends Window {
  Hls?: {
    isSupported: () => boolean;
    new (): {
      loadSource: (url: string) => void;
      attachMedia: (el: HTMLVideoElement) => void;
      destroy: () => void;
    };
  };
}

const HISTORY_STORAGE_KEY = 'biswas-box-media-dl-history';

const SUPPORTED_PLATFORMS = [
  'YouTube',
  'Facebook',
  'Instagram',
  'Reddit',
  'TikTok',
  'X / Twitter',
  'Vimeo',
  '.m3u8 / HLS',
  'Direct MP4',
];

function formatDurationSeconds(sec: number | null | undefined): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function MediaDownloader() {
  const mounted = useMounted();
  const { data: session, isPending: sessionPending } = useSession();
  const isSignedIn = Boolean(session?.user);
  const [signingIn, setSigningIn] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('social');
  const [toast, setToast] = useState<string | null>(null);

  // Social / yt-dlp state
  const [fetchingSocial, setFetchingSocial] = useState(false);
  const [downloadingSocial, setDownloadingSocial] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [ytDlpMissingHint, setYtDlpMissingHint] = useState<string | null>(null);
  const [mediaInfo, setMediaInfo] = useState<MediaInfoResponse | null>(null);
  const [selectedQuality, setSelectedQuality] = useState<QualityPreset>('best');

  // HLS / .m3u8 state
  const [fetchingHls, setFetchingHls] = useState(false);
  const [hlsError, setHlsError] = useState<string | null>(null);
  const [hlsPlaylistUrl, setHlsPlaylistUrl] = useState<string>('');
  const [masterVariants, setMasterVariants] = useState<HlsVariant[]>([]);
  const [selectedVariantUrl, setSelectedVariantUrl] = useState<string>('');
  const [parsedMediaPlaylist, setParsedMediaPlaylist] = useState<ParsedM3u8 | null>(null);
  const [showPreviewPlayer, setShowPreviewPlayer] = useState(false);
  const [previewNote, setPreviewNote] = useState<string | null>(null);

  // VOD batch download progress
  const [vodDownloading, setVodDownloading] = useState(false);
  const [vodSegmentIndex, setVodSegmentIndex] = useState(0);
  const [vodSegmentTotal, setVodSegmentTotal] = useState(0);
  const [vodBytesDownloaded, setVodBytesDownloaded] = useState(0);
  const vodAbortRef = useRef<AbortController | null>(null);

  // Live Stream recorder state
  const [isRecordingLive, setIsRecordingLive] = useState(false);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [liveCapturedCount, setLiveCapturedCount] = useState(0);
  const [liveCapturedBytes, setLiveCapturedBytes] = useState(0);
  const liveChunksRef = useRef<Uint8Array[]>([]);
  const liveSeenUrlsRef = useRef<Set<string>>(new Set());
  const liveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const livePollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // History
  const [history, setHistory] = useLocalStorageState<DownloadHistoryItem[]>(
    HISTORY_STORAGE_KEY,
    [],
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const detected = useMemo(() => detectMediaSource(urlInput), [urlInput]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const addToHistory = useCallback(
    (entry: Omit<DownloadHistoryItem, 'id' | 'timestamp'>) => {
      setHistory((prev) => {
        const next: DownloadHistoryItem[] = [
          {
            ...entry,
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toLocaleString(),
          },
          ...prev.filter((h) => h.url !== entry.url),
        ];
        return next.slice(0, 25);
      });
    },
    [setHistory],
  );

  // Cleanup live recording timers on unmount
  useEffect(() => {
    return () => {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      if (livePollRef.current) clearInterval(livePollRef.current);
      vodAbortRef.current?.abort();
    };
  }, []);

  // Attach HLS preview player when toggled on
  useEffect(() => {
    if (!showPreviewPlayer || !hlsPlaylistUrl || !videoRef.current) return;
    const videoEl = videoRef.current;
    const activeStreamUrl = selectedVariantUrl || hlsPlaylistUrl;
    let hlsInstance: { destroy: () => void } | null = null;
    let cancelled = false;

    const attach = async () => {
      setPreviewNote(null);
      if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = activeStreamUrl;
        return;
      }

      const win = window as HlsGlobalWindow;
      if (!win.Hls) {
        await new Promise<void>((resolve) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js';
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => resolve();
          document.head.appendChild(script);
        });
      }

      if (cancelled) return;

      if (win.Hls && win.Hls.isSupported()) {
        const instance = new win.Hls();
        instance.loadSource(activeStreamUrl);
        instance.attachMedia(videoEl);
        hlsInstance = instance;
      } else {
        setPreviewNote(
          'Browser preview unavailable for this stream format — you can still download & remux to MP4 below.',
        );
      }
    };

    void attach();
    return () => {
      cancelled = true;
      hlsInstance?.destroy();
    };
  }, [showPreviewPlayer, hlsPlaylistUrl, selectedVariantUrl]);

  const handleLoadHls = useCallback(
    async (targetUrl: string) => {
      setFetchingHls(true);
      setHlsError(null);
      setParsedMediaPlaylist(null);
      setMasterVariants([]);
      setSelectedVariantUrl('');
      setHlsPlaylistUrl(targetUrl);

      try {
        const { text } = await fetchWithProxyFallback(targetUrl, 'text');
        if (!text || !text.includes('#EXTM3U')) {
          throw new Error('URL did not return a valid #EXTM3U playlist.');
        }

        const parsed = parseM3u8Playlist(text, targetUrl);
        if (parsed.isMaster && parsed.variants.length > 0) {
          setMasterVariants(parsed.variants);
          const bestVariant = parsed.variants[0];
          setSelectedVariantUrl(bestVariant.url);

          const variantRes = await fetchWithProxyFallback(bestVariant.url, 'text');
          const variantParsed = parseM3u8Playlist(variantRes.text ?? '', bestVariant.url);
          setParsedMediaPlaylist(variantParsed);
        } else {
          setParsedMediaPlaylist(parsed);
        }

        addToHistory({
          url: targetUrl,
          title: 'HLS / .m3u8 Stream',
          platform: 'HLS Stream',
          format: 'MP4',
        });
      } catch (err) {
        setHlsError(
          err instanceof Error ? err.message : 'Failed to load .m3u8 playlist.',
        );
      } finally {
        setFetchingHls(false);
      }
    },
    [addToHistory],
  );

  const handleVariantChange = async (variantUrl: string) => {
    setSelectedVariantUrl(variantUrl);
    setFetchingHls(true);
    setHlsError(null);
    try {
      const { text } = await fetchWithProxyFallback(variantUrl, 'text');
      const parsed = parseM3u8Playlist(text ?? '', variantUrl);
      setParsedMediaPlaylist(parsed);
    } catch (err) {
      setHlsError(
        err instanceof Error ? err.message : 'Failed to load selected stream variant.',
      );
    } finally {
      setFetchingHls(false);
    }
  };

  const handleFetchSocial = useCallback(
    async (targetUrl: string) => {
      setFetchingSocial(true);
      setSocialError(null);
      setYtDlpMissingHint(null);
      setMediaInfo(null);

      try {
        const res = await fetch('/api/media-download/info', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: targetUrl }),
        });

        const data = (await res.json()) as MediaInfoResponse;
        if (data.available === false && data.installHint) {
          setYtDlpMissingHint(data.installHint);
          return;
        }
        if (!res.ok || data.error) {
          throw new Error(data.error || `Failed to inspect URL (HTTP ${res.status}).`);
        }

        setMediaInfo(data);
        addToHistory({
          url: targetUrl,
          title: data.title || 'Media Link',
          platform: detected.label,
          format: 'MP4',
        });
      } catch (err) {
        setSocialError(
          err instanceof Error ? err.message : 'Failed to fetch media info.',
        );
      } finally {
        setFetchingSocial(false);
      }
    },
    [addToHistory, detected.label],
  );

  const handleFetchMedia = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) return;

    const info = detectMediaSource(target);
    if (info.kind === 'hls') {
      setActiveTab('hls');
      await handleLoadHls(target);
    } else {
      setActiveTab('social');
      await handleFetchSocial(target);
    }
  };

  const handleSocialDownload = async () => {
    if (!urlInput.trim()) return;
    setDownloadingSocial(true);
    setSocialError(null);

    try {
      const res = await fetch('/api/media-download/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlInput.trim(),
          quality: selectedQuality,
          title: mediaInfo?.title || 'biswas-box-media',
        }),
      });

      if (!res.ok) {
        let msg = `Download failed (HTTP ${res.status}).`;
        try {
          const data = (await res.json()) as { error?: string; missingBinary?: boolean };
          if (data.missingBinary && data.error) {
            setYtDlpMissingHint(data.error);
            return;
          }
          if (data.error) msg = data.error;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const blob = await res.blob();
      const ext = selectedQuality === 'audio' ? 'm4a' : 'mp4';
      const safeTitle = (mediaInfo?.title || 'biswas-box-media')
        .replace(/[^\w\s.-]/g, '')
        .replace(/\s+/g, '_')
        .slice(0, 60);
      triggerBlobDownload(blob, `${safeTitle || 'media'}.${ext}`);
      showToast('Download started');
    } catch (err) {
      setSocialError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingSocial(false);
    }
  };

  const handleDirectMediaDownload = async () => {
    const target = urlInput.trim();
    if (!target) return;
    setDownloadingSocial(true);
    setSocialError(null);
    try {
      const { bytes } = await fetchWithProxyFallback(target, 'binary');
      if (!bytes) throw new Error('Empty media response.');
      const filename =
        new URL(target).pathname.split('/').filter(Boolean).pop() || 'media-file.mp4';
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      triggerBlobDownload(new Blob([buffer]), filename);
      addToHistory({
        url: target,
        title: filename,
        platform: 'Direct Media',
        format: filename.split('.').pop()?.toUpperCase() || 'FILE',
      });
      showToast(`Saved ${filename}`);
    } catch (err) {
      setSocialError(err instanceof Error ? err.message : 'Direct download failed.');
    } finally {
      setDownloadingSocial(false);
    }
  };

  const handleDownloadVodHls = async () => {
    if (!parsedMediaPlaylist || parsedMediaPlaylist.segments.length === 0) return;
    const abort = new AbortController();
    vodAbortRef.current = abort;

    setVodDownloading(true);
    setHlsError(null);
    setVodSegmentIndex(0);
    setVodSegmentTotal(parsedMediaPlaylist.segments.length);
    setVodBytesDownloaded(0);

    try {
      let initSeg: Uint8Array | null = null;
      if (parsedMediaPlaylist.initSegmentUrl) {
        const initRes = await fetchWithProxyFallback(
          parsedMediaPlaylist.initSegmentUrl,
          'binary',
          abort.signal,
        );
        initSeg = initRes.bytes ?? null;
      }

      const downloadedChunks: Uint8Array[] = [];
      let totalBytes = 0;

      for (let i = 0; i < parsedMediaPlaylist.segments.length; i += 1) {
        const seg = parsedMediaPlaylist.segments[i];
        const segRes = await fetchWithProxyFallback(seg.url, 'binary', abort.signal);
        if (segRes.bytes) {
          downloadedChunks.push(segRes.bytes);
          totalBytes += segRes.bytes.byteLength;
        }
        setVodSegmentIndex(i + 1);
        setVodBytesDownloaded(totalBytes);
      }

      const remuxed = remuxHlsSegmentsToMp4(downloadedChunks, initSeg);
      triggerBlobDownload(remuxed.blob, `biswas-hls-stream.${remuxed.extension}`);
      showToast(
        remuxed.remuxed
          ? 'HLS stream remuxed & saved as MP4!'
          : 'Saved stream as .ts (codec fallback)',
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showToast('Download cancelled');
      } else {
        setHlsError(
          err instanceof Error ? err.message : 'Failed while downloading HLS segments.',
        );
      }
    } finally {
      setVodDownloading(false);
      vodAbortRef.current = null;
    }
  };

  const handleStartLiveRecording = async () => {
    const streamUrl = selectedVariantUrl || hlsPlaylistUrl;
    if (!streamUrl) return;

    liveChunksRef.current = [];
    liveSeenUrlsRef.current = new Set();
    setIsRecordingLive(true);
    setLiveElapsedSec(0);
    setLiveCapturedCount(0);
    setLiveCapturedBytes(0);
    setHlsError(null);

    const pollOnce = async () => {
      try {
        const { text } = await fetchWithProxyFallback(streamUrl, 'text');
        if (!text) return;
        const parsed = parseM3u8Playlist(text, streamUrl);
        for (const seg of parsed.segments) {
          if (liveSeenUrlsRef.current.has(seg.url)) continue;
          liveSeenUrlsRef.current.add(seg.url);
          const { bytes } = await fetchWithProxyFallback(seg.url, 'binary');
          if (bytes) {
            liveChunksRef.current.push(bytes);
            setLiveCapturedCount((c) => c + 1);
            setLiveCapturedBytes((b) => b + bytes.byteLength);
          }
        }
      } catch {
        // Keep polling on transient network hiccups
      }
    };

    await pollOnce();
    liveTimerRef.current = setInterval(() => {
      setLiveElapsedSec((s) => s + 1);
    }, 1000);
    livePollRef.current = setInterval(() => {
      void pollOnce();
    }, 3000);
  };

  const handleStopAndSaveLive = () => {
    if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    if (livePollRef.current) clearInterval(livePollRef.current);
    liveTimerRef.current = null;
    livePollRef.current = null;
    setIsRecordingLive(false);

    if (liveChunksRef.current.length === 0) {
      setHlsError('No live segments were captured yet.');
      return;
    }

    const remuxed = remuxHlsSegmentsToMp4(liveChunksRef.current, null);
    triggerBlobDownload(remuxed.blob, `biswas-live-recording.${remuxed.extension}`);
    showToast(`Saved live recording (${remuxed.extension.toUpperCase()})`);
  };

  const handlePasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrlInput(text.trim());
      }
    } catch {
      showToast('Clipboard permission denied. Paste manually.');
    }
  };

  const handleDownloadThumbnail = async () => {
    if (!mediaInfo?.thumbnail) return;
    try {
      const { bytes } = await fetchWithProxyFallback(mediaInfo.thumbnail, 'binary');
      if (!bytes) return;
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      triggerBlobDownload(new Blob([buffer], { type: 'image/jpeg' }), 'thumbnail.jpg');
      showToast('Thumbnail saved');
    } catch {
      window.open(mediaInfo.thumbnail, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <ToolPageContainer>
      <ToolPageHeader
        title="Media & Stream Downloader"
        description="Download social video links (via yt-dlp) or convert .m3u8 / HLS & Live Streams to MP4 locally in your browser."
        guideSteps={[
          {
            title: '1. Social & Platform Links',
            body: 'Paste a YouTube, Facebook, Instagram, Reddit, TikTok, or X link and click Fetch Media. Uses yt-dlp on your local host to inspect formats and stream MP4/M4A.',
          },
          {
            title: '2. HLS / .m3u8 & Live Stream → MP4',
            body: 'Paste any public non-DRM .m3u8 playlist URL. Preview the stream, download VOD segments with a live progress bar, or record an ongoing live stream and save as MP4.',
          },
        ]}
      />

      {/* Top URL Input Hero Card */}
      <ToolCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Media or Stream URL
            </span>
            {urlInput.trim() && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  detected.kind === 'hls'
                    ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/25'
                    : detected.kind === 'direct'
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25'
                    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                }`}
              >
                {detected.label}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Globe className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleFetchMedia();
                }
              }}
              placeholder="Paste YouTube, Facebook, TikTok, Instagram, or .m3u8 stream URL..."
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 pl-10 pr-20 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/35 focus:border-emerald-500 transition"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {urlInput && (
                <button
                  type="button"
                  onClick={() => setUrlInput('')}
                  title="Clear URL"
                  aria-label="Clear URL"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void handlePasteUrl()}
                title="Paste from clipboard"
                aria-label="Paste from clipboard"
                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <ToolButton
            variant="primary"
            className="h-11 px-5"
            disabled={!urlInput.trim() || fetchingSocial || fetchingHls}
            onClick={() => void handleFetchMedia()}
          >
            {fetchingSocial || fetchingHls ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Fetching...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Fetch Media</span>
              </>
            )}
          </ToolButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500 mr-1">
            Supported:
          </span>
          {SUPPORTED_PLATFORMS.map((platform) => (
            <span
              key={platform}
              className="rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-zinc-400"
            >
              {platform}
            </span>
          ))}
        </div>
      </ToolCard>

      {/* Workflow Tab Switcher */}
      <nav
        aria-label="Media Downloader Workflows"
        className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/90 p-1.5 shadow-xs"
      >
        <button
          type="button"
          onClick={() => setActiveTab('social')}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === 'social'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80'
          }`}
        >
          <Video className="w-4 h-4 shrink-0" />
          <span className="truncate">Video &amp; Social Links</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('hls')}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === 'hls'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80'
          }`}
        >
          <Tv className="w-4 h-4 shrink-0" />
          <span className="truncate">HLS / .m3u8 &amp; Live → MP4</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === 'history'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80'
          }`}
        >
          <History className="w-4 h-4 shrink-0" />
          <span className="truncate">
            Download History {mounted && history.length > 0 ? `(${history.length})` : ''}
          </span>
        </button>
      </nav>

      {/* TAB 1: Video & Social Links */}
      {activeTab === 'social' && (
        <div className="space-y-4">
          {!sessionPending && !isSignedIn && (
            <ToolCard className="border-amber-500/35 bg-amber-500/5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Sign in required for server-side media downloads
                </h3>
                <p className="text-xs text-slate-600 dark:text-zinc-300">
                  Sign in with Google to inspect and download social video links or use the CORS proxy. Public non-CORS <span className="font-mono">.m3u8</span> streams still work in your browser.
                </p>
              </div>
              <ToolButton
                variant="primary"
                disabled={signingIn}
                onClick={async () => {
                  setSigningIn(true);
                  try {
                    await signIn.social({
                      provider: 'google',
                      callbackURL: '/tools/media-downloader',
                    });
                  } catch {
                    setSigningIn(false);
                  }
                }}
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'Redirecting...' : 'Sign in with Google'}</span>
              </ToolButton>
            </ToolCard>
          )}

          {socialError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-300/80 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{socialError}</span>
            </div>
          )}

          {ytDlpMissingHint && (
            <ToolCard className="border-amber-500/35 bg-amber-500/5 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    yt-dlp Not Detected on Host
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                    {ytDlpMissingHint}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <ToolButton
                  variant="secondary"
                  onClick={() => {
                    void navigator.clipboard.writeText('winget install yt-dlp.yt-dlp');
                    showToast('Copied Windows install command');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy: winget install yt-dlp.yt-dlp</span>
                </ToolButton>
                <ToolButton variant="active" onClick={() => setActiveTab('hls')}>
                  <Tv className="w-3.5 h-3.5" />
                  <span>Open Browser HLS / .m3u8 Tool</span>
                </ToolButton>
              </div>
            </ToolCard>
          )}

          {detected.kind === 'direct' && urlInput.trim() && !mediaInfo && (
            <ToolCard className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Direct Media File Detected
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Download this direct file immediately via the local proxy without yt-dlp.
                </p>
              </div>
              <ToolButton
                variant="primary"
                disabled={downloadingSocial}
                onClick={() => void handleDirectMediaDownload()}
              >
                {downloadingSocial ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Download Direct File</span>
              </ToolButton>
            </ToolCard>
          )}

          {mediaInfo && mediaInfo.available !== false ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Thumbnail & Metadata */}
              <ToolCard className="lg:col-span-5 space-y-3">
                {mediaInfo.thumbnail ? (
                  <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mediaInfo.thumbnail}
                      alt={mediaInfo.title || 'Media thumbnail'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="aspect-video w-full rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-950 flex items-center justify-center text-slate-400">
                    <Film className="w-10 h-10" />
                  </div>
                )}

                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-zinc-100 line-clamp-2">
                    {mediaInfo.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
                    <span>{mediaInfo.uploader}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDurationSeconds(mediaInfo.duration)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {mediaInfo.thumbnail && (
                    <ToolButton
                      variant="secondary"
                      onClick={() => void handleDownloadThumbnail()}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Download Thumbnail</span>
                    </ToolButton>
                  )}
                  {mediaInfo.directUrl && (
                    <ToolButton
                      variant="secondary"
                      onClick={() => {
                        void navigator.clipboard.writeText(mediaInfo.directUrl || '');
                        showToast('Copied direct stream URL');
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Direct Link</span>
                    </ToolButton>
                  )}
                </div>
              </ToolCard>

              {/* Quality & Format Picker */}
              <ToolCard className="lg:col-span-7 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                    Select Quality &amp; Format
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Choose a video resolution or extract audio-only M4A.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(mediaInfo.formats ?? []).map((fmt) => {
                    const active = selectedQuality === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setSelectedQuality(fmt.id)}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/50 text-slate-700 dark:text-zinc-300 hover:border-emerald-400/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {fmt.id === 'audio' ? (
                            <Music className="w-4 h-4 shrink-0" />
                          ) : (
                            <Film className="w-4 h-4 shrink-0" />
                          )}
                          <span className="text-xs font-semibold truncate">{fmt.label}</span>
                        </div>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Streams directly through your local server without storing files.
                  </span>
                  <ToolButton
                    variant="primary"
                    className="h-11 px-6"
                    disabled={downloadingSocial}
                    onClick={() => void handleSocialDownload()}
                  >
                    {downloadingSocial ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Streaming Download...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download Now</span>
                      </>
                    )}
                  </ToolButton>
                </div>
              </ToolCard>
            </div>
          ) : (
            !fetchingSocial &&
            !ytDlpMissingHint && (
              <ToolCard className="py-10 text-center space-y-2">
                <Video className="w-9 h-9 mx-auto text-emerald-600/70 dark:text-emerald-400/70" />
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Paste any supported video link above
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                  Supports YouTube, Facebook, Instagram, Reddit, TikTok, X/Twitter, Vimeo, and direct media links.
                </p>
              </ToolCard>
            )
          )}
        </div>
      )}

      {/* TAB 2: HLS / .m3u8 & Live Stream -> MP4 */}
      {activeTab === 'hls' && (
        <div className="space-y-4">
          {hlsError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-300/80 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{hlsError}</span>
            </div>
          )}

          {parsedMediaPlaylist ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Stream Details, Variant Selector & Downloader */}
              <ToolCard className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        parsedMediaPlaylist.isLive
                          ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                          : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      {parsedMediaPlaylist.isLive ? 'Live Stream (No ENDLIST)' : 'VOD Playlist'}
                    </span>
                    {parsedMediaPlaylist.isEncrypted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-xs font-semibold">
                        Encrypted / DRM
                      </span>
                    )}
                  </div>

                  <ToolButton
                    variant="secondary"
                    onClick={() => setShowPreviewPlayer((p) => !p)}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{showPreviewPlayer ? 'Hide Preview' : 'Preview Stream'}</span>
                  </ToolButton>
                </div>

                {masterVariants.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      Stream Quality / Variant ({masterVariants.length} available)
                    </label>
                    <select
                      value={selectedVariantUrl}
                      onChange={(e) => void handleVariantChange(e.target.value)}
                      disabled={vodDownloading || isRecordingLive}
                      className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/35"
                    >
                      {masterVariants.map((v) => (
                        <option key={v.id} value={v.url}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">Segments</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      {parsedMediaPlaylist.segments.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">Duration</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      {formatDurationSeconds(parsedMediaPlaylist.totalDuration)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">Encryption</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {parsedMediaPlaylist.isEncrypted ? 'Yes' : 'None'}
                    </div>
                  </div>
                </div>

                {/* Live Stream Recorder vs VOD Batch Downloader */}
                {parsedMediaPlaylist.isLive ? (
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100">
                          Live Stream Recorder Mode
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Captures incoming segments in real time and remuxes to MP4 when you stop.
                        </p>
                      </div>
                      {isRecordingLive && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                          REC {formatDurationSeconds(liveElapsedSec)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-600 dark:text-zinc-300 tabular-nums">
                        Captured: <strong>{liveCapturedCount}</strong> segments ·{' '}
                        <strong>{formatBytesCompact(liveCapturedBytes)}</strong>
                      </div>
                      {!isRecordingLive ? (
                        <ToolButton
                          variant="primary"
                          disabled={parsedMediaPlaylist.isEncrypted}
                          onClick={() => void handleStartLiveRecording()}
                        >
                          <Radio className="w-4 h-4" />
                          <span>Start Recording</span>
                        </ToolButton>
                      ) : (
                        <ToolButton
                          variant="danger"
                          onClick={handleStopAndSaveLive}
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>Stop &amp; Save MP4</span>
                        </ToolButton>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {vodDownloading && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-300 tabular-nums">
                          <span>
                            Segment {vodSegmentIndex} / {vodSegmentTotal}
                          </span>
                          <span>{formatBytesCompact(vodBytesDownloaded)}</span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 transition-all duration-150"
                            style={{
                              width: `${
                                vodSegmentTotal > 0
                                  ? Math.round((vodSegmentIndex / vodSegmentTotal) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {vodDownloading ? (
                        <ToolButton
                          variant="danger"
                          onClick={() => vodAbortRef.current?.abort()}
                        >
                          <X className="w-4 h-4" />
                          <span>Cancel</span>
                        </ToolButton>
                      ) : (
                        <ToolButton
                          variant="primary"
                          className="h-11 px-6"
                          disabled={
                            parsedMediaPlaylist.isEncrypted ||
                            parsedMediaPlaylist.segments.length === 0
                          }
                          onClick={() => void handleDownloadVodHls()}
                        >
                          <Download className="w-4 h-4" />
                          <span>Download &amp; Convert to MP4</span>
                        </ToolButton>
                      )}
                    </div>
                  </div>
                )}
              </ToolCard>

              {/* Right: Embedded HLS Preview Player */}
              <ToolCard className="lg:col-span-5 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Stream Preview
                </div>
                {showPreviewPlayer ? (
                  <div className="space-y-2">
                    <video
                      ref={videoRef}
                      controls
                      playsInline
                      className="w-full aspect-video rounded-xl bg-black border border-slate-200 dark:border-zinc-800"
                    />
                    {previewNote && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        {previewNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="aspect-video rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950/50 flex flex-col items-center justify-center gap-2 p-4 text-center">
                    <Play className="w-8 h-8 text-slate-400" />
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Click <strong>Preview Stream</strong> to verify the video feed before downloading.
                    </p>
                  </div>
                )}
              </ToolCard>
            </div>
          ) : (
            !fetchingHls && (
              <ToolCard className="py-10 text-center space-y-2">
                <Tv className="w-9 h-9 mx-auto text-emerald-600/70 dark:text-emerald-400/70" />
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
                  100% Browser-Based .m3u8 / HLS → MP4 Converter
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                  Paste any non-DRM <span className="font-mono">.m3u8</span> master or media playlist URL above to inspect variants, preview, record live streams, or convert VOD playlists to MP4.
                </p>
              </ToolCard>
            )
          )}
        </div>
      )}

      {/* TAB 3: Download History */}
      {activeTab === 'history' && (
        <ToolCard className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              Recent Media Links
            </h3>
            {mounted && history.length > 0 && (
              <ToolButton variant="danger" onClick={() => setHistory([])}>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </ToolButton>
            )}
          </div>

          {!mounted || history.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
              No recent downloads yet. Fetched media &amp; stream URLs will appear here locally.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-zinc-800/80">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {item.title}
                      </span>
                      <span className="rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                        {item.platform}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {item.url} · {item.timestamp}
                    </div>
                  </div>
                  <ToolButton
                    variant="secondary"
                    onClick={() => {
                      setUrlInput(item.url);
                      void handleFetchMedia(item.url);
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Re-fetch</span>
                  </ToolButton>
                </div>
              ))}
            </div>
          )}
        </ToolCard>
      )}

      {/* Legal & Safety Guardrail Note */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-900/50 px-4 py-3 flex items-start gap-2.5 text-[11px] text-slate-500 dark:text-zinc-400">
        <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <span>
          Only public, non-DRM media streams are supported. Private/authenticated content and DRM-protected streams cannot be processed. Please download only content you own or have permission to save.
        </span>
      </div>

      <ToolToast message={toast} />
    </ToolPageContainer>
  );
}
