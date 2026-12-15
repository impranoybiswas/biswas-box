'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  LayoutGrid,
  List,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { signIn, useSession } from '@/lib/auth-client';

interface CloudBookmarkRecord {
  id: string;
  userId?: string;
  title: string;
  url: string;
  icon: string;
  order: number;
  createdAt?: string;
}

const COLOR_PALETTE = [
  {
    id: 'emerald',
    label: 'Emerald',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  {
    id: 'blue',
    label: 'Blue',
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20',
    dot: 'bg-blue-500',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
    dot: 'bg-indigo-500',
  },
  {
    id: 'amber',
    label: 'Amber',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
    dot: 'bg-amber-500',
  },
  {
    id: 'rose',
    label: 'Rose',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/20',
    dot: 'bg-rose-500',
  },
  {
    id: 'teal',
    label: 'Teal',
    badge: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/20',
    dot: 'bg-teal-500',
  },
] as const;

const CATEGORIES = [
  'General',
  'Work',
  'Dev',
  'Study',
  'Tools',
  'Finance',
  'Media',
] as const;

const STARTER_BOOKMARKS = [
  { title: 'Google Drive', url: 'https://drive.google.com', color: 'blue', category: 'Work', pinned: true },
  { title: 'GitHub', url: 'https://github.com', color: 'indigo', category: 'Dev', pinned: true },
  { title: 'ChatGPT', url: 'https://chatgpt.com', color: 'emerald', category: 'Tools', pinned: false },
  { title: 'YouTube', url: 'https://www.youtube.com', color: 'rose', category: 'Media', pinned: false },
] as const;

interface ParsedBookmarkMeta {
  color: string;
  category: string;
  pinned: boolean;
}

function parseBookmarkIconMeta(rawIcon: string | undefined): ParsedBookmarkMeta {
  if (!rawIcon) return { color: 'emerald', category: 'General', pinned: false };
  const parts = rawIcon.split('|');
  const validColors = new Set<string>(COLOR_PALETTE.map((c) => c.id));
  const color = validColors.has(parts[0]) ? parts[0] : 'emerald';
  const category = parts[1]?.trim() || 'General';
  const pinned = parts[2] === '1';
  return { color, category, pinned };
}

function encodeBookmarkIconMeta(meta: ParsedBookmarkMeta): string {
  return `${meta.color}|${meta.category.trim() || 'General'}|${meta.pinned ? '1' : '0'}`;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getColorMeta(colorId: string) {
  return COLOR_PALETTE.find((c) => c.id === colorId) ?? COLOR_PALETTE[0];
}

function FaviconAvatar({
  url,
  title,
  colorId,
}: {
  url: string;
  title: string;
  colorId: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const host = getHostname(url);
  const colorMeta = getColorMeta(colorId);
  const initial = (title.trim()[0] || host[0] || 'B').toUpperCase();

  return (
    <div
      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 overflow-hidden ${colorMeta.badge}`}
    >
      {!imgFailed && host ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`}
          alt=""
          width={20}
          height={20}
          onError={() => setImgFailed(true)}
          className="w-5 h-5 rounded-xs object-contain"
        />
      ) : (
        <span className="text-sm font-bold">{initial}</span>
      )}
    </div>
  );
}

export default function BookmarksPage() {
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id ?? null;

  const [signingIn, setSigningIn] = useState(false);
  const [bookmarks, setBookmarks] = useState<CloudBookmarkRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit Modal / Drawer Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<string>('General');
  const [colorInput, setColorInput] = useState<string>('emerald');
  const [pinnedInput, setPinnedInput] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showTempBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 2500);
  };

  const fetchBookmarks = useCallback(async () => {
    const res = await fetch('/api/speed-dial', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('Failed to load bookmarks from Google Sheets.');
    }
    const data = (await res.json()) as { items?: CloudBookmarkRecord[] };
    return Array.isArray(data.items) ? data.items : [];
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) setIsLoading(true);
        return fetchBookmarks();
      })
      .then((items) => {
        if (!cancelled) {
          setBookmarks(items);
          setErrorMsg(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load bookmarks.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, fetchBookmarks]);

  const handleSignIn = async () => {
    try {
      setSigningIn(true);
      await signIn.social({ provider: 'google', callbackURL: '/tools/bookmarks' });
    } catch {
      setSigningIn(false);
    }
  };

  const handleRefresh = async () => {
    if (!userId || isRefreshing) return;
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      const items = await fetchBookmarks();
      setBookmarks(items);
      showTempBanner('Synced from Google Sheets');
    } catch {
      setErrorMsg('Could not refresh bookmarks.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setTitleInput('');
    setUrlInput('');
    setCategoryInput(
      selectedFilter !== 'All' && selectedFilter !== 'Pinned'
        ? selectedFilter
        : 'General'
    );
    setColorInput(COLOR_PALETTE[bookmarks.length % COLOR_PALETTE.length].id);
    setPinnedInput(false);
    setIsFormOpen(true);
  };

  const openEditForm = (item: CloudBookmarkRecord) => {
    const meta = parseBookmarkIconMeta(item.icon);
    setEditingId(item.id);
    setTitleInput(item.title);
    setUrlInput(item.url);
    setCategoryInput(meta.category);
    setColorInput(meta.color);
    setPinnedInput(meta.pinned);
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = titleInput.trim();
    const cleanUrl = normalizeUrl(urlInput);
    if (!cleanTitle || !cleanUrl) return;

    const encodedIcon = encodeBookmarkIconMeta({
      color: colorInput,
      category: categoryInput,
      pinned: pinnedInput,
    });

    setErrorMsg(null);
    setIsFormOpen(false);

    if (editingId) {
      const previous = bookmarks;
      setBookmarks((prev) =>
        prev.map((b) =>
          b.id === editingId
            ? { ...b, title: cleanTitle, url: cleanUrl, icon: encodedIcon }
            : b
        )
      );

      try {
        const res = await fetch('/api/speed-dial', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingId,
            title: cleanTitle,
            url: cleanUrl,
            icon: encodedIcon,
          }),
        });
        if (!res.ok) throw new Error('Update failed');
        const data = (await res.json()) as { item?: CloudBookmarkRecord };
        if (data.item) {
          setBookmarks((prev) =>
            prev.map((b) => (b.id === editingId ? data.item! : b))
          );
        }
        showTempBanner('Bookmark updated');
      } catch {
        setBookmarks(previous);
        setErrorMsg('Failed to update bookmark in Google Sheets.');
      }
      setEditingId(null);
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic: CloudBookmarkRecord = {
      id: tempId,
      title: cleanTitle,
      url: cleanUrl,
      icon: encodedIcon,
      order: bookmarks.length,
    };
    setBookmarks((prev) => [...prev, optimistic]);

    try {
      const res = await fetch('/api/speed-dial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          url: cleanUrl,
          icon: encodedIcon,
        }),
      });
      if (!res.ok) throw new Error('Create failed');
      const data = (await res.json()) as { item?: CloudBookmarkRecord };
      if (data.item) {
        setBookmarks((prev) =>
          prev.map((b) => (b.id === tempId ? data.item! : b))
        );
      }
      showTempBanner('Bookmark added');
    } catch {
      setBookmarks((prev) => prev.filter((b) => b.id !== tempId));
      setErrorMsg('Could not save bookmark to Google Sheets.');
    }
  };

  const handleTogglePin = async (item: CloudBookmarkRecord) => {
    const meta = parseBookmarkIconMeta(item.icon);
    const nextIcon = encodeBookmarkIconMeta({ ...meta, pinned: !meta.pinned });
    const previous = bookmarks;

    setBookmarks((prev) =>
      prev.map((b) => (b.id === item.id ? { ...b, icon: nextIcon } : b))
    );

    try {
      const res = await fetch('/api/speed-dial', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, icon: nextIcon }),
      });
      if (!res.ok) throw new Error('Pin failed');
    } catch {
      setBookmarks(previous);
      setErrorMsg('Could not update pin state.');
    }
  };

  const handleDelete = async (id: string) => {
    const previous = bookmarks;
    setErrorMsg(null);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));

    try {
      const res = await fetch(`/api/speed-dial?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      showTempBanner('Bookmark removed');
    } catch {
      setBookmarks(previous);
      setErrorMsg('Could not delete bookmark.');
    }
  };

  const handleMove = async (itemId: string, direction: -1 | 1) => {
    const index = bookmarks.findIndex((b) => b.id === itemId);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= bookmarks.length) return;

    const previous = bookmarks;
    const reordered = [...bookmarks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const updated = reordered.map((b, idx) => ({ ...b, order: idx }));

    setBookmarks(updated);
    try {
      const res = await fetch('/api/speed-dial', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: updated.map((b) => b.id) }),
      });
      if (!res.ok) throw new Error('Reorder failed');
    } catch {
      setBookmarks(previous);
      setErrorMsg('Could not save bookmark order.');
    }
  };

  const handleCopyUrl = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddStarterPack = async () => {
    if (isBulkImporting) return;
    setIsBulkImporting(true);
    setErrorMsg(null);
    try {
      for (const item of STARTER_BOOKMARKS) {
        const res = await fetch('/api/speed-dial', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: item.title,
            url: item.url,
            icon: encodeBookmarkIconMeta({
              color: item.color,
              category: item.category,
              pinned: item.pinned,
            }),
          }),
        });
        if (!res.ok) throw new Error('Starter import failed');
      }
      const fresh = await fetchBookmarks();
      setBookmarks(fresh);
      showTempBanner('Starter bookmarks added');
    } catch {
      setErrorMsg('Could not add starter bookmarks.');
    } finally {
      setIsBulkImporting(false);
    }
  };

  const handleExportJson = () => {
    const payload = bookmarks.map((b) => {
      const meta = parseBookmarkIconMeta(b.icon);
      return {
        title: b.title,
        url: b.url,
        category: meta.category,
        color: meta.color,
        pinned: meta.pinned,
      };
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `biswas-box-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsBulkImporting(true);
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error('JSON must be an array of bookmarks.');
      }

      const validItems = parsed
        .filter(
          (entry): entry is { title?: string; url?: string; category?: string; color?: string; pinned?: boolean } =>
            Boolean(entry && typeof entry === 'object')
        )
        .map((entry) => ({
          title: String(entry.title ?? '').trim(),
          url: normalizeUrl(String(entry.url ?? '')),
          category: String(entry.category ?? 'General').trim() || 'General',
          color: String(entry.color ?? 'emerald').trim() || 'emerald',
          pinned: Boolean(entry.pinned),
        }))
        .filter((entry) => entry.title && entry.url)
        .slice(0, 30);

      if (validItems.length === 0) {
        throw new Error('No valid bookmarks found in JSON file.');
      }

      for (const item of validItems) {
        const res = await fetch('/api/speed-dial', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: item.title,
            url: item.url,
            icon: encodeBookmarkIconMeta({
              color: item.color,
              category: item.category,
              pinned: item.pinned,
            }),
          }),
        });
        if (!res.ok) throw new Error('Import failed midway.');
      }

      const fresh = await fetchBookmarks();
      setBookmarks(fresh);
      showTempBanner(`Imported ${validItems.length} bookmarks`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to import bookmarks JSON.'
      );
    } finally {
      setIsBulkImporting(false);
    }
  };

  // Enriched & Filtered Bookmarks (pinned sorted first when viewing All)
  const enrichedBookmarks = useMemo(() => {
    return bookmarks.map((item) => ({
      ...item,
      meta: parseBookmarkIconMeta(item.icon),
      hostname: getHostname(item.url),
    }));
  }, [bookmarks]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    let pinnedCount = 0;
    for (const item of enrichedBookmarks) {
      if (item.meta.pinned) pinnedCount += 1;
      map.set(item.meta.category, (map.get(item.meta.category) ?? 0) + 1);
    }
    return { map, pinnedCount };
  }, [enrichedBookmarks]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(CATEGORIES);
    for (const item of enrichedBookmarks) {
      set.add(item.meta.category);
    }
    return Array.from(set);
  }, [enrichedBookmarks]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedBookmarks
      .filter((item) => {
        if (selectedFilter === 'Pinned' && !item.meta.pinned) return false;
        if (
          selectedFilter !== 'All' &&
          selectedFilter !== 'Pinned' &&
          item.meta.category !== selectedFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          item.hostname.toLowerCase().includes(q) ||
          item.meta.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.meta.pinned !== b.meta.pinned) return a.meta.pinned ? -1 : 1;
        return Number(a.order ?? 0) - Number(b.order ?? 0);
      });
  }, [enrichedBookmarks, searchQuery, selectedFilter]);

  // 1. Session Loading Skeleton
  if (isPending) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
        <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse" />
      </div>
    );
  }

  // 2. Strict Auth Gate — Logged-In Users Only
  if (!userId) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="rounded-3xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-8 sm:p-10 text-center shadow-sm space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-zinc-300">
              <Cloud className="w-3.5 h-3.5 text-emerald-500" />
              Google Account Required
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
              Cloud Bookmarks Manager
            </h1>
            <p className="mx-auto max-w-md text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">
              Sign in with Google to access your private cloud-synced bookmarks with folders, favorites, search, JSON backup, and multi-device Google Sheets sync.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span>{signingIn ? 'Redirecting to Google...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Header */}
      <header className="flex items-start gap-3.5">
        <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Bookmark className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-3xl">
            Bookmarks Manager
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Organize favorite sites with categories, pinned stars, instant search, and JSON import/export.
          </p>
        </div>
      </header>

      {/* Action Buttons Row Below Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 text-xs font-semibold text-white shadow-xs transition-all duration-200 active:scale-[0.98] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Bookmark</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            title="Refresh from Google Sheets"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBulkImporting}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJson}
            disabled={bookmarks.length === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Banners */}
      {statusBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Search & Category Filter Toolbar */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs space-y-3.5 transition-all duration-200">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter bookmarks by title, domain, URL, or category..."
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 pl-10 pr-9 text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-emerald-500/10 transition-all duration-200"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Clear filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Grid / List View Toggle (Exact h-11 match with Search Input) */}
          <div className="inline-flex h-11 shrink-0 items-center self-start sm:self-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex h-full items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex h-full items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setSelectedFilter('All')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              selectedFilter === 'All'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 hover:bg-slate-200/80 dark:hover:bg-zinc-800'
            }`}
          >
            <span>All</span>
            <span className="opacity-75">({bookmarks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedFilter('Pinned')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              selectedFilter === 'Pinned'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 hover:bg-slate-200/80 dark:hover:bg-zinc-800'
            }`}
          >
            <Star className="h-3 w-3 fill-current" />
            <span>Pinned</span>
            <span className="opacity-75">({categoryCounts.pinnedCount})</span>
          </button>

          {availableCategories.map((cat) => {
            const count = categoryCounts.map.get(cat) ?? 0;
            if (count === 0 && selectedFilter !== cat) return null;
            const active = selectedFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFilter(cat)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 hover:bg-slate-200/80 dark:hover:bg-zinc-800'
                }`}
              >
                <FolderOpen className="h-3 w-3 opacity-75" />
                <span>{cat}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bookmarks Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 animate-pulse"
            />
          ))}
        </div>
      ) : filteredBookmarks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/50 p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Bookmark className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              {bookmarks.length === 0
                ? 'No bookmarks saved yet'
                : 'No bookmarks match your filter'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              {bookmarks.length === 0
                ? 'Add your first site or populate starter links in one click.'
                : 'Try clearing the search query or switching category filters.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {bookmarks.length === 0 && (
              <button
                type="button"
                onClick={handleAddStarterPack}
                disabled={isBulkImporting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isBulkImporting ? 'Adding...' : 'Add Starter Pack'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Bookmark</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredBookmarks.map((item) => {
            const colorMeta = getColorMeta(item.meta.color);
            return (
              <article
                key={item.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs hover:border-emerald-300/80 dark:hover:border-emerald-800/80 hover:shadow-md transition-all duration-200"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 min-w-0"
                >
                  <FaviconAvatar
                    url={item.url}
                    title={item.title}
                    colorId={item.meta.color}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                        {item.title}
                      </h3>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400 opacity-0 group-hover:opacity-100 transition" />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400 truncate">
                      {item.hostname}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${colorMeta.badge}`}
                      >
                        {item.meta.category}
                      </span>
                      {item.meta.pinned && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          Pinned
                        </span>
                      )}
                    </div>
                  </div>
                </a>

                {/* Card Controls */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(item)}
                      title={item.meta.pinned ? 'Unpin bookmark' : 'Pin bookmark'}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        item.meta.pinned
                          ? 'text-amber-500 bg-amber-500/10'
                          : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${item.meta.pinned ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item.url, item.id)}
                      title="Copy URL"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMove(item.id, -1)}
                      title="Move up"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(item.id, 1)}
                      title="Move down"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      title="Edit bookmark"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      title="Delete bookmark"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="divide-y divide-slate-200/70 dark:divide-zinc-800/80 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 shadow-xs overflow-hidden">
          {filteredBookmarks.map((item) => {
            const colorMeta = getColorMeta(item.meta.color);
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-950/40 transition"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <FaviconAvatar
                    url={item.url}
                    title={item.title}
                    colorId={item.meta.color}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate hover:text-emerald-600">
                        {item.title}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${colorMeta.badge}`}
                      >
                        {item.meta.category}
                      </span>
                      {item.meta.pinned && (
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-current shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                      {item.url}
                    </p>
                  </div>
                </a>

                <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(item)}
                    title={item.meta.pinned ? 'Unpin' : 'Pin'}
                    className={`p-1.5 rounded-lg transition cursor-pointer ${
                      item.meta.pinned
                        ? 'text-amber-500 bg-amber-500/10'
                        : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${item.meta.pinned ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(item.url, item.id)}
                    title="Copy URL"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(item)}
                    title="Edit"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    title="Delete"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => setIsFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                {editingId ? 'Edit Bookmark' : 'Add Bookmark'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="e.g. GitHub Dashboard"
                  autoFocus
                  className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Website URL
                </label>
                <input
                  type="text"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://github.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Category
                  </label>
                  <select
                    value={categoryInput}
                    onChange={(e) => setCategoryInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 outline-none focus:border-emerald-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                    Badge Color
                  </label>
                  <div className="flex items-center gap-2 pt-1.5">
                    {COLOR_PALETTE.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setColorInput(c.id)}
                        title={c.label}
                        className={`w-6 h-6 rounded-full ${c.dot} transition cursor-pointer ${
                          colorInput === c.id
                            ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-zinc-900 scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinnedInput}
                  onChange={(e) => setPinnedInput(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                />
                <span>Pin this bookmark to the top</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-zinc-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
                >
                  {editingId ? 'Save Changes' : 'Add Bookmark'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
