'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Cloud,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

export interface CloudSpeedDialItem {
  id: string;
  userId?: string;
  title: string;
  url: string;
  icon: string;
  order: number;
  createdAt?: string;
}

const ACCENT_PALETTE = [
  { id: 'emerald', bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { id: 'blue', bg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300' },
  { id: 'amber', bg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  { id: 'rose', bg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
  { id: 'indigo', bg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
  { id: 'teal', bg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300' },
] as const;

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

function getAccentClass(accentId: string): string {
  return ACCENT_PALETTE.find((a) => a.id === accentId)?.bg ?? ACCENT_PALETTE[0].bg;
}

export function QuickBookmarks() {
  const [bookmarks, setBookmarks] = useState<CloudSpeedDialItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [accentInput, setAccentInput] = useState<string>('emerald');

  useEffect(() => {
    let cancelled = false;

    fetch('/api/speed-dial', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load bookmarks from Google Sheets.');
        }
        return (await res.json()) as { items?: CloudSpeedDialItem[] };
      })
      .then((data) => {
        if (!cancelled) {
          setBookmarks(Array.isArray(data.items) ? data.items : []);
          setErrorMsg(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load speed dials.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openAddForm = () => {
    setEditingId(null);
    setTitleInput('');
    setUrlInput('');
    setAccentInput(ACCENT_PALETTE[bookmarks.length % ACCENT_PALETTE.length].id);
    setIsFormOpen(true);
  };

  const openEditForm = (item: CloudSpeedDialItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingId(item.id);
    setTitleInput(item.title);
    setUrlInput(item.url);
    setAccentInput(item.icon || 'emerald');
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.SubmitEvent) => {
    e.preventDefault();
    const cleanTitle = titleInput.trim();
    const cleanUrl = normalizeUrl(urlInput);
    if (!cleanTitle || !cleanUrl) return;

    setErrorMsg(null);
    setIsFormOpen(false);

    if (editingId) {
      const previous = bookmarks;
      setBookmarks((prev) =>
        prev.map((b) =>
          b.id === editingId
            ? { ...b, title: cleanTitle, url: cleanUrl, icon: accentInput }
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
            icon: accentInput,
          }),
        });
        if (!res.ok) throw new Error('Failed to update bookmark.');
        const data = (await res.json()) as { item?: CloudSpeedDialItem };
        if (data.item) {
          setBookmarks((prev) =>
            prev.map((b) => (b.id === editingId ? data.item! : b))
          );
        }
      } catch {
        setBookmarks(previous);
        setErrorMsg('Could not save bookmark edit to Google Sheets.');
      }
      setEditingId(null);
      return;
    }

    // Optimistic create
    const tempId = `temp-${Date.now()}`;
    const optimisticItem: CloudSpeedDialItem = {
      id: tempId,
      title: cleanTitle,
      url: cleanUrl,
      icon: accentInput,
      order: bookmarks.length,
    };
    setBookmarks((prev) => [...prev, optimisticItem]);

    try {
      const res = await fetch('/api/speed-dial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          url: cleanUrl,
          icon: accentInput,
        }),
      });
      if (!res.ok) throw new Error('Failed to create bookmark.');
      const data = (await res.json()) as { item?: CloudSpeedDialItem };
      if (data.item) {
        setBookmarks((prev) =>
          prev.map((b) => (b.id === tempId ? data.item! : b))
        );
      }
    } catch {
      setBookmarks((prev) => prev.filter((b) => b.id !== tempId));
      setErrorMsg('Could not save new bookmark to Google Sheets.');
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const previous = bookmarks;
    setErrorMsg(null);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));

    try {
      const res = await fetch(`/api/speed-dial?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
    } catch {
      setBookmarks(previous);
      setErrorMsg('Could not delete bookmark from Google Sheets.');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= bookmarks.length) return;

    const previous = bookmarks;
    const reordered = [...bookmarks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const updatedOrder = reordered.map((item, idx) => ({ ...item, order: idx }));

    setErrorMsg(null);
    setBookmarks(updatedOrder);

    try {
      const res = await fetch('/api/speed-dial', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: updatedOrder.map((b) => b.id) }),
      });
      if (!res.ok) throw new Error('Reorder failed');
    } catch {
      setBookmarks(previous);
      setErrorMsg('Could not sync bookmark order to Google Sheets.');
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Bookmark className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
                Speed Dial
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <Cloud className="w-2.5 h-2.5" />
                Sheet Synced
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Cloud-synced bookmarks across your devices
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>

      {errorMsg && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Add / Edit Inline Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSave}
          className="mb-4 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              {editingId ? 'Edit Bookmark' : 'New Cloud Bookmark'}
            </span>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Title (e.g. Gmail)"
              required
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="URL (e.g. mail.google.com)"
              required
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {ACCENT_PALETTE.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAccentInput(c.id)}
                  aria-label={`Color ${c.id}`}
                  className={`w-6 h-6 rounded-lg ${c.bg} flex items-center justify-center text-[10px] font-bold cursor-pointer ${
                    accentInput === c.id
                      ? 'ring-2 ring-slate-900 dark:ring-zinc-100 ring-offset-1 dark:ring-offset-zinc-950'
                      : ''
                  }`}
                >
                  {c.id[0].toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition cursor-pointer"
            >
              {editingId ? 'Update' : 'Save Tile'}
            </button>
          </div>
        </form>
      )}

      {/* Bookmarks Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
          Your cloud Speed Dial is empty. Click <strong>Add</strong> to save bookmarks to your Google Sheet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {bookmarks.map((item, idx) => (
            <a
              key={item.id}
              href={item.url}
              className="group relative flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/40 hover:bg-white dark:hover:bg-zinc-800/70 hover:border-emerald-500/40 hover:shadow-xs transition"
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center font-semibold text-sm shrink-0 ${getAccentClass(
                  item.icon
                )}`}
              >
                {item.title.charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0 flex-1 pr-6">
                <div className="text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-100 truncate flex items-center gap-1">
                  <span className="truncate">{item.title}</span>
                  <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-60 shrink-0 transition" />
                </div>
                <div className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">
                  {getHostname(item.url)}
                </div>
              </div>

              <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={(e) => handleMove(idx, -1, e)}
                    title="Move earlier"
                    aria-label={`Move ${item.title} earlier`}
                    className="p-1 rounded-md bg-white/90 dark:bg-zinc-900/90 text-slate-500 hover:text-slate-800 dark:hover:text-zinc-100 border border-slate-200/80 dark:border-zinc-700 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                )}
                {idx < bookmarks.length - 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleMove(idx, 1, e)}
                    title="Move later"
                    aria-label={`Move ${item.title} later`}
                    className="p-1 rounded-md bg-white/90 dark:bg-zinc-900/90 text-slate-500 hover:text-slate-800 dark:hover:text-zinc-100 border border-slate-200/80 dark:border-zinc-700 cursor-pointer"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => openEditForm(item, e)}
                  title="Edit"
                  aria-label={`Edit ${item.title}`}
                  className="p-1 rounded-md bg-white/90 dark:bg-zinc-900/90 text-slate-500 hover:text-slate-800 dark:hover:text-zinc-100 border border-slate-200/80 dark:border-zinc-700 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDelete(item.id, e)}
                  title="Delete"
                  aria-label={`Delete ${item.title}`}
                  className="p-1 rounded-md bg-white/90 dark:bg-zinc-900/90 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200/80 dark:border-zinc-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
