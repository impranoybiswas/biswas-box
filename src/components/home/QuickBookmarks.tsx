'use client';

import React, { useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useLocalStorageState, useMounted } from '@/hooks/useClientStorage';

export interface QuickBookmark {
  id: string;
  title: string;
  url: string;
  accent: string;
}

const BOOKMARKS_STORAGE_KEY = 'biswas-box-bookmarks-v1';

const ACCENT_PALETTE = [
  { id: 'emerald', bg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { id: 'blue', bg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300' },
  { id: 'amber', bg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  { id: 'rose', bg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
  { id: 'indigo', bg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
  { id: 'teal', bg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300' },
] as const;

const DEFAULT_BOOKMARKS: QuickBookmark[] = [
  { id: 'gmail', title: 'Gmail', url: 'https://mail.google.com', accent: 'rose' },
  { id: 'github', title: 'GitHub', url: 'https://github.com', accent: 'indigo' },
  { id: 'youtube', title: 'YouTube', url: 'https://www.youtube.com', accent: 'amber' },
  { id: 'drive', title: 'Google Drive', url: 'https://drive.google.com', accent: 'blue' },
  { id: 'chatgpt', title: 'ChatGPT', url: 'https://chatgpt.com', accent: 'emerald' },
  { id: 'calendar', title: 'Calendar', url: 'https://calendar.google.com', accent: 'teal' },
];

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
  const mounted = useMounted();
  const [bookmarks, setBookmarks] = useLocalStorageState<QuickBookmark[]>(
    BOOKMARKS_STORAGE_KEY,
    DEFAULT_BOOKMARKS
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [accentInput, setAccentInput] = useState<string>('emerald');

  const persistBookmarks = (next: QuickBookmark[]) => {
    setBookmarks(next);
  };

  const openAddForm = () => {
    setEditingId(null);
    setTitleInput('');
    setUrlInput('');
    setAccentInput(ACCENT_PALETTE[bookmarks.length % ACCENT_PALETTE.length].id);
    setIsFormOpen(true);
  };

  const openEditForm = (item: QuickBookmark, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingId(item.id);
    setTitleInput(item.title);
    setUrlInput(item.url);
    setAccentInput(item.accent);
    setIsFormOpen(true);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    persistBookmarks(bookmarks.filter((b) => b.id !== id));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = titleInput.trim();
    const cleanUrl = normalizeUrl(urlInput);
    if (!cleanTitle || !cleanUrl) return;

    if (editingId) {
      persistBookmarks(
        bookmarks.map((b) =>
          b.id === editingId
            ? { ...b, title: cleanTitle, url: cleanUrl, accent: accentInput }
            : b
        )
      );
    } else {
      const newItem: QuickBookmark = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        url: cleanUrl,
        accent: accentInput,
      };
      persistBookmarks([...bookmarks, newItem]);
    }

    setIsFormOpen(false);
    setEditingId(null);
  };

  const handleResetDefaults = () => {
    persistBookmarks(DEFAULT_BOOKMARKS);
    setIsFormOpen(false);
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-5 sm:p-6 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Bookmark className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100">
              Speed Dial
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Quick daily bookmarks
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            title="Restore default bookmarks"
            className="p-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Inline Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSave}
          className="mb-4 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              {editingId ? 'Edit Bookmark' : 'New Bookmark'}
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
              placeholder="Title (e.g. Notion)"
              required
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="URL (e.g. notion.so)"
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
      {!mounted ? (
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
          No bookmarks yet. Click <strong>Add</strong> to pin your favorite websites.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {bookmarks.map((item) => (
            <a
              key={item.id}
              href={item.url}
              className="group relative flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/40 hover:bg-white dark:hover:bg-zinc-800/70 hover:border-emerald-500/40 hover:shadow-xs transition"
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center font-semibold text-sm shrink-0 ${getAccentClass(
                  item.accent
                )}`}
              >
                {item.title.charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-100 truncate flex items-center gap-1">
                  <span className="truncate">{item.title}</span>
                  <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-60 shrink-0 transition" />
                </div>
                <div className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">
                  {getHostname(item.url)}
                </div>
              </div>

              <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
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
