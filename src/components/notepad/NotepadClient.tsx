'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror, {
  EditorState,
  EditorView,
  keymap,
  type ReactCodeMirrorRef,
  type Statistics,
} from '@uiw/react-codemirror';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Copy,
  Download,
  Eraser,
  FileCode2,
  FolderOpen,
  HardDrive,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  Plus,
  Replace,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Type,
  WrapText,
  X,
} from 'lucide-react';
import { signIn, useSession } from '@/lib/auth-client';
import {
  useDarkTheme,
  useLocalStorageState,
  useMounted,
} from '@/hooks/useClientStorage';
import {
  applyTextTransform,
  computeEditorMetrics,
  detectLanguageFromFilename,
  formatCode,
  getLanguageMeta,
  minifyCode,
  normalizeLanguage,
  NOTEPAD_LANGUAGES,
  type NotepadLanguage,
  type TextTransformMode,
} from '@/utils/codeFormatter';
import { NotepadTerminal } from '@/components/notepad/NotepadTerminal';
import {
  terminateJsWorker,
  type VirtualWorkspaceFile,
} from '@/utils/codeRunner';
import {
  ToolPageContainer,
  ToolPageHeader,
} from '@/components/ui/ToolUI';

type NotepadThemeMode = 'auto' | 'light' | 'dark';

const NOTEPAD_THEME_STORAGE_KEY = 'biswas_box_notepad_theme';

interface NotepadFileItem {
  fileId: string;
  fileName: string;
  language: NotepadLanguage;
  content: string;
  updatedAt: string;
  createdAt?: string;
}

interface GuestNotepadDraft {
  fileName: string;
  language: NotepadLanguage;
  content: string;
  updatedAt: string;
}

const GUEST_STORAGE_KEY = 'biswas_box_guest_notepad';
const ACCEPTED_FILE_EXTENSIONS =
  '.txt,.json,.html,.css,.js,.jsx,.ts,.tsx,.py,.sql,.xml,.md,.csv,.log';

function createLanguageExtension(language: NotepadLanguage) {
  switch (language) {
    case 'json':
      return [json()];
    case 'html':
      return [html()];
    case 'xml':
      return [xml()];
    case 'css':
      return [css()];
    case 'javascript':
      return [javascript({ jsx: false, typescript: false })];
    case 'jsx':
      return [javascript({ jsx: true, typescript: false })];
    case 'typescript':
      return [javascript({ jsx: false, typescript: true })];
    case 'tsx':
      return [javascript({ jsx: true, typescript: true })];
    case 'python':
      return [python()];
    case 'sql':
      return [sql()];
    case 'markdown':
      return [markdown()];
    default:
      return [];
  }
}

function formatRelativeTime(iso: string): string {
  if (!iso) return 'Just now';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Saved';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function findMatches(
  text: string,
  query: string,
  caseSensitive: boolean
): Array<{ from: number; to: number }> {
  if (!query) return [];
  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  const results: Array<{ from: number; to: number }> = [];
  let idx = 0;
  while (idx <= haystack.length - needle.length) {
    const found = haystack.indexOf(needle, idx);
    if (found === -1) break;
    results.push({ from: found, to: found + needle.length });
    idx = found + Math.max(1, needle.length);
  }
  return results;
}

export function NotepadClient() {
  const mounted = useMounted();
  const [isAppDark] = useDarkTheme();
  const [notepadTheme, setNotepadTheme] = useLocalStorageState<NotepadThemeMode>(
    NOTEPAD_THEME_STORAGE_KEY,
    'auto'
  );
  const isEditorDark =
    notepadTheme === 'dark' ? true : notepadTheme === 'light' ? false : isAppDark;
  const { data: session, isPending: isAuthPending } = useSession();
  const isLoggedIn = Boolean(session?.user?.id);

  // Active editor buffer state
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('untitled.txt');
  const [language, setLanguage] = useState<NotepadLanguage>('plaintext');
  const [content, setContent] = useState<string>('');
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<{
    fileName: string;
    language: NotepadLanguage;
    content: string;
  }>({
    fileName: 'untitled.txt',
    language: 'plaintext',
    content: '',
  });
  const [lastSavedAt, setLastSavedAt] = useState<string>('');

  // Saved cloud files (for logged-in users)
  const [cloudFiles, setCloudFiles] = useState<NotepadFileItem[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState<boolean>(false);

  // Editor preferences
  const [wordWrap, setWordWrap] = useState<boolean>(true);
  const [fontSize, setFontSize] = useState<number>(14);
  const [tabSize, setTabSize] = useState<2 | 4>(2);

  // UI & dropdown menus
  const [filesMenuOpen, setFilesMenuOpen] = useState<boolean>(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [terminalOpen, setTerminalOpen] = useState<boolean>(false);
  const [terminalRunSignal, setTerminalRunSignal] = useState<number>(0);

  // Find & Replace
  const [findOpen, setFindOpen] = useState<boolean>(false);
  const [showReplaceRow, setShowReplaceRow] = useState<boolean>(false);
  const [findQuery, setFindQuery] = useState<string>('');
  const [replaceQuery, setReplaceQuery] = useState<string>('');
  const [caseSensitive, setCaseSensitive] = useState<boolean>(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState<number>(0);

  // Cursor & line metrics
  const [cursorStats, setCursorStats] = useState<{
    line: number;
    col: number;
    lineCount: number;
  }>({ line: 1, col: 1, lineCount: 1 });

  // Toast feedback
  const [toast, setToast] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);

  const editorRef = useRef<ReactCodeMirrorRef | null>(null);
  const openFileInputRef = useRef<HTMLInputElement | null>(null);
  const filesDropdownRef = useRef<HTMLDivElement | null>(null);
  const moreDropdownRef = useRef<HTMLDivElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guestHydratedRef = useRef<boolean>(false);

  const showToast = useCallback(
    (kind: 'success' | 'error' | 'info', text: string) => {
      setToast({ kind, text });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 3200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Close dropdown menus on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        filesMenuOpen &&
        filesDropdownRef.current &&
        !filesDropdownRef.current.contains(target)
      ) {
        setFilesMenuOpen(false);
      }
      if (
        moreMenuOpen &&
        moreDropdownRef.current &&
        !moreDropdownRef.current.contains(target)
      ) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [filesMenuOpen, moreMenuOpen]);

  const hasUnsavedChanges = useMemo(
    () =>
      fileName !== lastSavedSnapshot.fileName ||
      language !== lastSavedSnapshot.language ||
      content !== lastSavedSnapshot.content,
    [fileName, language, content, lastSavedSnapshot]
  );

  // Warn before closing tab if logged-in user has unsaved edits
  useEffect(() => {
    if (!isLoggedIn || !hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isLoggedIn, hasUnsavedChanges]);

  // Load persisted files depending on auth state
  const loadCloudFiles = useCallback(async () => {
    setIsLoadingFiles(true);
    try {
      const res = await fetch('/api/notepad', { cache: 'no-store' });
      const data = (await res.json()) as {
        files?: Array<{
          fileId: string;
          fileName: string;
          language: string;
          content: string;
          updatedAt: string;
          createdAt?: string;
        }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load cloud files.');
      }
      const parsed: NotepadFileItem[] = (data.files ?? []).map((f) => ({
        fileId: f.fileId,
        fileName: f.fileName || 'untitled.txt',
        language: normalizeLanguage(f.language),
        content: typeof f.content === 'string' ? f.content : '',
        updatedAt: f.updatedAt || '',
        createdAt: f.createdAt,
      }));
      setCloudFiles(parsed);
      if (parsed.length > 0) {
        const first = parsed[0];
        setActiveFileId(first.fileId);
        setFileName(first.fileName);
        setLanguage(first.language);
        setContent(first.content);
        setLastSavedSnapshot({
          fileName: first.fileName,
          language: first.language,
          content: first.content,
        });
        setLastSavedAt(first.updatedAt);
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to fetch cloud files.'
      );
    } finally {
      setIsLoadingFiles(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!mounted || isAuthPending) return;
    let cancelled = false;

    if (isLoggedIn) {
      guestHydratedRef.current = false;
      void Promise.resolve().then(() => {
        if (!cancelled) {
          void loadCloudFiles();
        }
      });
      return () => {
        cancelled = true;
      };
    }

    // Guest mode: restore single draft from localStorage once
    if (!guestHydratedRef.current) {
      guestHydratedRef.current = true;
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setActiveFileId(null);
        setCloudFiles([]);
        try {
          const raw = localStorage.getItem(GUEST_STORAGE_KEY);
          if (raw) {
            const draft = JSON.parse(raw) as Partial<GuestNotepadDraft>;
            const nextName =
              typeof draft.fileName === 'string' && draft.fileName.trim()
                ? draft.fileName
                : 'untitled.txt';
            const nextLang = draft.language
              ? normalizeLanguage(draft.language)
              : detectLanguageFromFilename(nextName);
            const nextContent = typeof draft.content === 'string' ? draft.content : '';
            setFileName(nextName);
            setLanguage(nextLang);
            setContent(nextContent);
            setLastSavedSnapshot({
              fileName: nextName,
              language: nextLang,
              content: nextContent,
            });
            setLastSavedAt(typeof draft.updatedAt === 'string' ? draft.updatedAt : '');
          }
        } catch {
          // Ignore corrupt guest draft
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [mounted, isAuthPending, isLoggedIn, loadCloudFiles]);

  // Guest auto-save debounce so reload preserves single local draft smoothly
  useEffect(() => {
    if (!mounted || isAuthPending || isLoggedIn) return;
    if (!hasUnsavedChanges) return;

    const timer = setTimeout(() => {
      const now = new Date().toISOString();
      const draft: GuestNotepadDraft = {
        fileName: fileName.trim() || 'untitled.txt',
        language,
        content,
        updatedAt: now,
      };
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(draft));
        setLastSavedSnapshot({
          fileName: draft.fileName,
          language: draft.language,
          content: draft.content,
        });
        setLastSavedAt(now);
      } catch {
        // Ignore quota errors
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [mounted, isAuthPending, isLoggedIn, hasUnsavedChanges, fileName, language, content]);

  const confirmDiscardIfNeeded = useCallback((): boolean => {
    if (!isLoggedIn || !hasUnsavedChanges) return true;
    return window.confirm(
      `You have unsaved changes in "${fileName}". Switch without saving?`
    );
  }, [isLoggedIn, hasUnsavedChanges, fileName]);

  const handleSave = useCallback(async () => {
    const cleanName = fileName.trim() || 'untitled.txt';

    if (!isLoggedIn) {
      const now = new Date().toISOString();
      const draft: GuestNotepadDraft = {
        fileName: cleanName,
        language,
        content,
        updatedAt: now,
      };
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(draft));
        setFileName(cleanName);
        setLastSavedSnapshot({ fileName: cleanName, language, content });
        setLastSavedAt(now);
        showToast('success', 'Saved local draft in browser.');
      } catch {
        showToast('error', 'Failed to save draft in localStorage.');
      }
      return;
    }

    setIsSaving(true);
    try {
      const isUpdate = Boolean(activeFileId);
      const endpoint = isUpdate ? `/api/notepad/${activeFileId}` : '/api/notepad';
      const method = isUpdate ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: cleanName,
          language,
          content,
        }),
      });

      const data = (await res.json()) as { file?: NotepadFileItem; error?: string };
      if (!res.ok || !data.file) {
        throw new Error(data.error || 'Failed to save file.');
      }

      const savedFile: NotepadFileItem = {
        ...data.file,
        language: normalizeLanguage(data.file.language),
      };

      setActiveFileId(savedFile.fileId);
      setFileName(savedFile.fileName);
      setLastSavedSnapshot({
        fileName: savedFile.fileName,
        language: savedFile.language,
        content: savedFile.content,
      });
      setLastSavedAt(savedFile.updatedAt);

      setCloudFiles((prev) => {
        const filtered = prev.filter((f) => f.fileId !== savedFile.fileId);
        return [savedFile, ...filtered];
      });

      showToast('success', `Saved "${savedFile.fileName}" to Google Sheets.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to save to cloud.'
      );
    } finally {
      setIsSaving(false);
    }
  }, [activeFileId, content, fileName, isLoggedIn, language, showToast]);

  const handleSelectCloudFile = useCallback(
    (file: NotepadFileItem) => {
      if (file.fileId === activeFileId) {
        setFilesMenuOpen(false);
        return;
      }
      if (!confirmDiscardIfNeeded()) return;
      setActiveFileId(file.fileId);
      setFileName(file.fileName);
      setLanguage(file.language);
      setContent(file.content);
      setLastSavedSnapshot({
        fileName: file.fileName,
        language: file.language,
        content: file.content,
      });
      setLastSavedAt(file.updatedAt);
      setFilesMenuOpen(false);
    },
    [activeFileId, confirmDiscardIfNeeded]
  );

  const handleNewFile = useCallback(() => {
    if (!confirmDiscardIfNeeded()) return;
    setActiveFileId(null);
    setFileName('untitled.txt');
    setLanguage('plaintext');
    setContent('');
    setLastSavedSnapshot({
      fileName: 'untitled.txt',
      language: 'plaintext',
      content: '',
    });
    setLastSavedAt('');
    setFilesMenuOpen(false);
  }, [confirmDiscardIfNeeded]);

  const handleDeleteCloudFile = useCallback(
    async (e: React.MouseEvent, target: NotepadFileItem) => {
      e.stopPropagation();
      if (!window.confirm(`Delete "${target.fileName}" from Google Sheets?`)) {
        return;
      }
      setDeletingFileId(target.fileId);
      try {
        const res = await fetch(`/api/notepad/${target.fileId}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          const errBody = (await res.json()) as { error?: string };
          throw new Error(errBody.error || 'Delete failed.');
        }

        const remaining = cloudFiles.filter((f) => f.fileId !== target.fileId);
        setCloudFiles(remaining);

        if (activeFileId === target.fileId) {
          if (remaining.length > 0) {
            const next = remaining[0];
            setActiveFileId(next.fileId);
            setFileName(next.fileName);
            setLanguage(next.language);
            setContent(next.content);
            setLastSavedSnapshot({
              fileName: next.fileName,
              language: next.language,
              content: next.content,
            });
            setLastSavedAt(next.updatedAt);
          } else {
            setActiveFileId(null);
            setFileName('untitled.txt');
            setLanguage('plaintext');
            setContent('');
            setLastSavedSnapshot({
              fileName: 'untitled.txt',
              language: 'plaintext',
              content: '',
            });
            setLastSavedAt('');
          }
        }
        showToast('info', `Deleted "${target.fileName}".`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Unable to delete file.'
        );
      } finally {
        setDeletingFileId(null);
      }
    },
    [activeFileId, cloudFiles, showToast]
  );

  const handleFileNameChange = (nextName: string) => {
    setFileName(nextName);
    if (nextName.includes('.')) {
      const detected = detectLanguageFromFilename(nextName);
      setLanguage(detected);
    }
  };

  const handleLoadLocalFile = useCallback(
    async (file: File) => {
      if (!confirmDiscardIfNeeded()) return;
      try {
        const text = await file.text();
        const detectedLang = detectLanguageFromFilename(file.name);
        setFileName(file.name);
        setLanguage(detectedLang);
        setContent(text);
        if (isLoggedIn) {
          // Keep current activeFileId? Loading an external file starts an unsaved buffer or new file safely
          setActiveFileId(null);
          setLastSavedSnapshot({
            fileName: file.name,
            language: detectedLang,
            content: '',
          });
        }
        showToast('success', `Opened "${file.name}".`);
      } catch {
        showToast('error', 'Failed to read local file.');
      }
    },
    [confirmDiscardIfNeeded, isLoggedIn, showToast]
  );

  const handleFormat = useCallback(
    (sortJsonKeys = false) => {
      const res = formatCode(content, language, { tabSize, sortJsonKeys });
      if (!res.ok) {
        const loc =
          res.line && res.column ? ` (Ln ${res.line}, Col ${res.column})` : '';
        showToast('error', `${res.message}${loc}`);
        return;
      }
      setContent(res.output);
      showToast('success', res.message);
    },
    [content, language, tabSize, showToast]
  );

  const handleMinify = useCallback(() => {
    const res = minifyCode(content, language);
    if (!res.ok) {
      const loc =
        res.line && res.column ? ` (Ln ${res.line}, Col ${res.column})` : '';
      showToast('error', `${res.message}${loc}`);
      return;
    }
    setContent(res.output);
    showToast('success', res.message);
  }, [content, language, showToast]);

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1600);
      showToast('success', 'Copied editor content to clipboard.');
    } catch {
      showToast('error', 'Clipboard permission denied.');
    }
  };

  const handleDownloadFile = () => {
    const targetName = fileName.trim() || `untitled.${getLanguageMeta(language).defaultExt}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = targetName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Find & Replace matching logic
  const matches = useMemo(
    () => findMatches(content, findQuery, caseSensitive),
    [content, findQuery, caseSensitive]
  );

  const clampedMatchIdx =
    matches.length === 0 ? 0 : Math.min(activeMatchIdx, matches.length - 1);

  const jumpToMatch = useCallback(
    (index: number) => {
      if (matches.length === 0) return;
      const safeIdx = ((index % matches.length) + matches.length) % matches.length;
      setActiveMatchIdx(safeIdx);
      const target = matches[safeIdx];
      const view = editorRef.current?.view;
      if (view && target) {
        view.dispatch({
          selection: { anchor: target.from, head: target.to },
          scrollIntoView: true,
        });
      }
    },
    [matches]
  );

  const handleReplaceCurrent = () => {
    if (matches.length === 0) return;
    const target = matches[clampedMatchIdx];
    const view = editorRef.current?.view;
    if (view && target) {
      view.dispatch({
        changes: { from: target.from, to: target.to, insert: replaceQuery },
        selection: {
          anchor: target.from,
          head: target.from + replaceQuery.length,
        },
        scrollIntoView: true,
      });
    } else if (target) {
      setContent(
        content.slice(0, target.from) + replaceQuery + content.slice(target.to)
      );
    }
  };

  const handleReplaceAll = () => {
    if (matches.length === 0 || !findQuery) return;
    let updated = '';
    let cursor = 0;
    for (const m of matches) {
      updated += content.slice(cursor, m.from) + replaceQuery;
      cursor = m.to;
    }
    updated += content.slice(cursor);
    setContent(updated);
    showToast('info', `Replaced ${matches.length} occurrence(s).`);
  };

  const triggerRunInTerminal = useCallback(() => {
    setTerminalOpen(true);
    setTerminalRunSignal((prev) => prev + 1);
  }, []);

  const handleOpenFromTerminal = useCallback(
    (targetName: string): boolean => {
      const match = cloudFiles.find(
        (f) => f.fileName.toLowerCase() === targetName.toLowerCase()
      );
      if (!match) return false;
      handleSelectCloudFile(match);
      return true;
    },
    [cloudFiles, handleSelectCloudFile]
  );

  const handleCreateFromTerminal = useCallback(
    (newFileName: string) => {
      if (!confirmDiscardIfNeeded()) return;
      const cleanName = newFileName.trim() || 'untitled.txt';
      const detectedLang = detectLanguageFromFilename(cleanName);
      setActiveFileId(null);
      setFileName(cleanName);
      setLanguage(detectedLang);
      setContent('');
      setLastSavedSnapshot({
        fileName: cleanName,
        language: detectedLang,
        content: '',
      });
      setLastSavedAt('');
    },
    [confirmDiscardIfNeeded]
  );

  const workspaceFilesForTerminal = useMemo<VirtualWorkspaceFile[]>(
    () =>
      cloudFiles.map((f) => ({
        fileName: f.fileName,
        language: f.language,
        content: f.content,
      })),
    [cloudFiles]
  );

  // Global Notepad++ style keyboard shortcuts
  useEffect(() => {
    return () => {
      terminateJsWorker();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        triggerRunInTerminal();
        return;
      }
      if (mod && (e.key === '`' || e.code === 'Backquote')) {
        e.preventDefault();
        setTerminalOpen((prev) => !prev);
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleFormat(false);
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        openFileInputRef.current?.click();
        return;
      }
      if (mod && e.key.toLowerCase() === 'f' && !e.shiftKey) {
        e.preventDefault();
        setFindOpen(true);
        setShowReplaceRow(false);
        setTimeout(() => findInputRef.current?.focus(), 20);
        return;
      }
      if (mod && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setFindOpen(true);
        setShowReplaceRow(true);
        setTimeout(() => findInputRef.current?.focus(), 20);
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setWordWrap((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        if (findOpen) {
          setFindOpen(false);
          return;
        }
        if (isFullscreen) {
          setIsFullscreen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [findOpen, isFullscreen, handleFormat, handleSave, triggerRunInTerminal]);

  // Lock background scroll while Notepad is in fullscreen mode
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const editorExtensions = useMemo(() => {
    const langExts = createLanguageExtension(language);
    const tabSpaces = ' '.repeat(tabSize);
    const customTabKeymap = keymap.of([
      {
        key: 'Tab',
        run: (view) => {
          const { state } = view;
          const range = state.selection.main;
          view.dispatch({
            changes: { from: range.from, to: range.to, insert: tabSpaces },
            selection: { anchor: range.from + tabSpaces.length },
          });
          return true;
        },
      },
    ]);

    const fontTheme = EditorView.theme({
      '&': {
        fontSize: `${fontSize}px`,
        height: '100%',
      },
      '.cm-scroller': {
        fontFamily:
          'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
        lineHeight: '1.6',
      },
      '.cm-content, .cm-gutters': {
        fontSize: `${fontSize}px`,
      },
    });

    const exts = [
      ...langExts,
      EditorState.tabSize.of(tabSize),
      customTabKeymap,
      fontTheme,
    ];
    if (wordWrap) {
      exts.push(EditorView.lineWrapping);
    }
    return exts;
  }, [language, tabSize, fontSize, wordWrap]);

  const editorBasicSetup = useMemo(
    () => ({
      lineNumbers: true,
      highlightActiveLineGutter: true,
      highlightSpecialChars: true,
      foldGutter: true,
      drawSelection: true,
      dropCursor: true,
      allowMultipleSelections: true,
      indentOnInput: true,
      bracketMatching: true,
      closeBrackets: true,
      autocompletion: false,
      rectangularSelection: true,
      crosshairCursor: false,
      highlightActiveLine: true,
      highlightSelectionMatches: true,
      searchKeymap: false,
      tabSize,
    }),
    [tabSize]
  );

  const metrics = useMemo(() => computeEditorMetrics(content), [content]);
  const langMeta = getLanguageMeta(language);

  const handleStatistics = useCallback((stats: Statistics) => {
    const lineNum = stats.line.number;
    const colNum = Math.max(1, stats.selectionAsSingle.head - stats.line.from + 1);
    const nextLineCount = stats.lineCount;
    setCursorStats((prev) =>
      prev.line === lineNum &&
      prev.col === colNum &&
      prev.lineCount === nextLineCount
        ? prev
        : { line: lineNum, col: colNum, lineCount: nextLineCount }
    );
  }, []);

  const handleTextTransform = useCallback(
    (mode: TextTransformMode, label: string) => {
      const view = editorRef.current?.view;
      if (view) {
        const range = view.state.selection.main;
        if (!range.empty) {
          const selected = view.state.sliceDoc(range.from, range.to);
          const transformed = applyTextTransform(selected, mode);
          view.dispatch({
            changes: { from: range.from, to: range.to, insert: transformed },
            selection: { anchor: range.from, head: range.from + transformed.length },
          });
          showToast('success', `Applied ${label} to selection.`);
          return;
        }
      }
      setContent((prev) => applyTextTransform(prev, mode));
      showToast('success', `Applied ${label} to file.`);
    },
    [showToast]
  );

  const handleSignIn = async () => {
    try {
      setSigningIn(true);
      await signIn.social({ provider: 'google', callbackURL: '/tools/notepad' });
    } catch {
      setSigningIn(false);
    }
  };

  const ui = useMemo(
    () =>
      isEditorDark
        ? {
            shell: 'border-zinc-800/85 bg-zinc-900 text-zinc-100',
            toolbar: 'border-zinc-800/80 bg-zinc-950/75',
            input:
              'border-zinc-800 bg-zinc-900 text-zinc-100 placeholder:text-zinc-500',
            subInput:
              'border-zinc-700 bg-zinc-950 text-zinc-100 placeholder:text-zinc-500',
            btn: 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-emerald-500/60 hover:bg-zinc-800/80',
            btnActive:
              'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
            popover: 'border-zinc-800 bg-zinc-900 text-zinc-100',
            rowHover: 'hover:bg-zinc-800/70 text-zinc-200',
            subBtn:
              'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-emerald-500/60',
            subBtnSecondary:
              'border-zinc-800 text-zinc-300 hover:border-emerald-500/60',
            pillInactive: 'bg-zinc-800 text-zinc-300',
            divider: 'border-zinc-800',
            divideY: 'divide-zinc-800/70',
            muted: 'text-zinc-400',
            dim: 'text-zinc-500',
            canvas: 'bg-[#282c34]',
            skeleton: 'bg-zinc-900',
            footer: 'border-zinc-800/80 bg-zinc-950/90 text-zinc-400',
            footerStrong: 'text-zinc-200',
            draftBox: 'bg-zinc-800/80 text-zinc-100',
          }
        : {
            shell: 'border-slate-200/85 bg-white text-slate-900',
            toolbar: 'border-slate-200/80 bg-slate-50/85',
            input:
              'border-slate-200 bg-white text-slate-800 placeholder:text-slate-400',
            subInput:
              'border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400',
            btn: 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400/70 hover:bg-slate-50',
            btnActive:
              'border-emerald-500/40 bg-emerald-500/10 text-emerald-700',
            popover: 'border-slate-200 bg-white text-slate-800',
            rowHover: 'hover:bg-slate-100/80 text-slate-700',
            subBtn:
              'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-emerald-500/60',
            subBtnSecondary:
              'border-slate-200 text-slate-600 hover:border-emerald-500/60',
            pillInactive: 'bg-slate-100 text-slate-600',
            divider: 'border-slate-100',
            divideY: 'divide-slate-100',
            muted: 'text-slate-500',
            dim: 'text-slate-400',
            canvas: 'bg-white',
            skeleton: 'bg-slate-100/70',
            footer: 'border-slate-200/80 bg-slate-50/90 text-slate-600',
            footerStrong: 'text-slate-800',
            draftBox: 'bg-slate-100/80 text-slate-800',
          },
    [isEditorDark]
  );

  return (
    <ToolPageContainer>
      <ToolPageHeader
        title="Notepad"
        description="Simple Notepad with multi-language code editor, formatter, terminal & cloud-synced notes"
        actions={
          !isAuthPending && !isLoggedIn ? (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={signingIn}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
            >
              <HardDrive className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="hidden sm:inline">
                Local Draft (1 file) — Sign in to save unlimited files to Google Sheets
              </span>
              <span className="sm:hidden">Local Draft · Sign in for Cloud</span>
            </button>
          ) : undefined
        }
      />

      {/* Hidden Local File Input */}
      <input
        ref={openFileInputRef}
        type="file"
        accept={ACCEPTED_FILE_EXTENSIONS}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadLocalFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Floating Toast Notification (works in both windowed & fullscreen modes) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-4 sm:right-6 z-60 max-w-sm rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md flex items-center gap-2.5 transition-all ${
            toast.kind === 'error'
              ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50/95 dark:bg-rose-950/90 text-rose-700 dark:text-rose-200'
              : toast.kind === 'info'
                ? 'border-blue-200 dark:border-blue-900/70 bg-blue-50/95 dark:bg-blue-950/90 text-blue-700 dark:text-blue-200'
                : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/95 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-200'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : toast.kind === 'info' ? (
            <Info className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Notepad Shell */}
      <section
        className={`${ui.shell} ${
          isFullscreen
            ? 'fixed inset-0 z-50 h-dvh w-screen flex flex-col'
            : 'rounded-2xl border shadow-xs flex flex-col transition-colors duration-200'
        }`}
      >
        {/* TOP TOOLBAR */}
        <div
          className={`${ui.toolbar} ${
            isFullscreen ? '' : 'rounded-t-2xl'
          } border-b p-2.5 sm:p-3 flex flex-col gap-2 transition-colors duration-200`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            {/* Left Group: Files + File Name + Language */}
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {/* Saved Files Dropdown */}
              <div ref={filesDropdownRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setFilesMenuOpen((prev) => !prev)}
                  title="Saved files"
                  className={`inline-flex h-9 px-2.5 sm:px-3 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                    filesMenuOpen ? ui.btnActive : ui.btn
                  }`}
                >
                  {isLoadingFiles ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                  ) : isLoggedIn ? (
                    <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <HardDrive className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span className="truncate">
                    {isLoggedIn ? `Files (${cloudFiles.length})` : 'Draft (1)'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
                </button>

                {filesMenuOpen && (
                  <div
                    className={`absolute left-0 top-10 z-40 w-72 sm:w-80 rounded-2xl border shadow-xl p-2 space-y-1 ${ui.popover}`}
                  >
                    {isLoggedIn ? (
                      <>
                        <button
                          type="button"
                          onClick={handleNewFile}
                          className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/15 transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>New Cloud File</span>
                        </button>

                        <div className={`max-h-64 overflow-y-auto divide-y ${ui.divideY}`}>
                          {cloudFiles.length === 0 ? (
                            <p className={`px-3 py-4 text-center text-xs ${ui.muted}`}>
                              No saved cloud files yet. Click Save to create your first file.
                            </p>
                          ) : (
                            cloudFiles.map((f) => {
                              const active = f.fileId === activeFileId;
                              return (
                                <div
                                  key={f.fileId}
                                  onClick={() => handleSelectCloudFile(f)}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSelectCloudFile(f);
                                  }}
                                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition ${
                                    active
                                      ? 'bg-emerald-500/10 text-emerald-500'
                                      : ui.rowHover
                                  }`}
                                >
                                  <div className="min-w-0 flex items-center gap-2">
                                    <FileCode2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold truncate">
                                        {f.fileName}
                                      </div>
                                      <div className={`text-[10px] ${ui.dim} flex items-center gap-1.5`}>
                                        <span>{getLanguageMeta(f.language).shortLabel}</span>
                                        <span>·</span>
                                        <span>{formatRelativeTime(f.updatedAt)}</span>
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${f.fileName}`}
                                    disabled={deletingFileId === f.fileId}
                                    onClick={(e) => void handleDeleteCloudFile(e, f)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                                  >
                                    {deletingFileId === f.fileId ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="p-2 space-y-2">
                        <div className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${ui.draftBox}`}>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {fileName || 'untitled.txt'}
                            </div>
                            <div className={`text-[10px] ${ui.muted}`}>
                              {langMeta.shortLabel} · Browser localStorage
                            </div>
                          </div>
                          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500">
                            Draft
                          </span>
                        </div>
                        <p className={`text-[11px] ${ui.muted} px-1`}>
                          Guest mode keeps 1 local draft. Sign in with Google to save unlimited files in Google Sheets.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Editable File Name */}
              <input
                type="text"
                aria-label="File name"
                value={fileName}
                onChange={(e) => handleFileNameChange(e.target.value)}
                placeholder="untitled.txt"
                className={`h-9 min-w-0 flex-1 lg:max-w-48 rounded-xl border px-2.5 text-xs font-medium focus:outline-none focus:border-emerald-500 ${ui.input}`}
              />

              {/* Language Selector */}
              <select
                aria-label="Syntax language"
                value={language}
                onChange={(e) => setLanguage(normalizeLanguage(e.target.value))}
                className={`h-9 w-26 sm:w-32 shrink-0 rounded-xl border px-2 text-xs font-medium focus:outline-none focus:border-emerald-500 cursor-pointer ${ui.input}`}
              >
                {NOTEPAD_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Right Group: Compact Icon-Only Actions (zero overlap on desktop & mobile) */}
            <div className="flex items-center justify-between lg:justify-end gap-1.5 shrink-0">
              <div className="flex items-center flex-wrap gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={triggerRunInTerminal}
                  title="Run code in Terminal (Ctrl+Enter)"
                  aria-label="Run code in Terminal"
                  className="inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-all active:scale-[0.98] cursor-pointer shrink-0"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setTerminalOpen((prev) => !prev)}
                  title="Toggle Terminal (Ctrl+`)"
                  aria-label="Toggle Terminal"
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${
                    terminalOpen ? ui.btnActive : ui.btn
                  }`}
                >
                  <Terminal className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => openFileInputRef.current?.click()}
                  title="Open local file (Ctrl+O)"
                  aria-label="Open local file"
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${ui.btn}`}
                >
                  <FolderOpen className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFindOpen((prev) => !prev);
                    setTimeout(() => findInputRef.current?.focus(), 20);
                  }}
                  title="Find & Replace (Ctrl+F / Ctrl+H)"
                  aria-label="Find and Replace"
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${
                    findOpen ? ui.btnActive : ui.btn
                  }`}
                >
                  <Search className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyAll()}
                  title={copiedAll ? 'Copied!' : 'Copy all text'}
                  aria-label="Copy all text"
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${ui.btn}`}
                >
                  {copiedAll ? (
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Copy className="w-4 h-4 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadFile}
                  title="Download file"
                  aria-label="Download file"
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${ui.btn}`}
                >
                  <Download className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNotepadTheme(isEditorDark ? 'light' : 'dark')
                  }
                  title={
                    isEditorDark
                      ? 'Switch Notepad to Light Theme'
                      : 'Switch Notepad to Dark Theme'
                  }
                  aria-label="Toggle Notepad editor theme"
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${ui.btn}`}
                >
                  {isEditorDark ? (
                    <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-600 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreen((prev) => !prev)}
                  title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${
                    isFullscreen ? ui.btnActive : ui.btn
                  }`}
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Maximize2 className="w-4 h-4 shrink-0" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {/* Edit Menu (Format, Case Transform, Line Tools, Theme, Word Wrap, Font & Tab Settings) */}
                <div ref={moreDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                    title="Edit, Format & Settings"
                    aria-label="Edit, Format and Settings"
                    className={`inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border transition-all active:scale-[0.98] cursor-pointer ${
                      moreMenuOpen ? ui.btnActive : ui.btn
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  </button>

                  {moreMenuOpen && (
                    <div
                      className={`absolute right-0 top-10 z-40 w-72 rounded-2xl border shadow-xl p-3 space-y-3 ${ui.popover}`}
                    >
                      {/* Code Formatting */}
                      <div className="space-y-1">
                        <div className={`px-1 text-[10px] font-semibold uppercase tracking-wider ${ui.dim}`}>
                          Code Formatting
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            handleFormat(false);
                            setMoreMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/15 transition cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Format {langMeta.shortLabel}</span>
                          </span>
                          <span className="text-[10px] opacity-75 font-mono">
                            Ctrl+Shift+F
                          </span>
                        </button>

                        {langMeta.supportsMinify && (
                          <button
                            type="button"
                            onClick={() => {
                              handleMinify();
                              setMoreMenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium cursor-pointer ${ui.rowHover}`}
                          >
                            <Minimize2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Minify {langMeta.shortLabel}</span>
                          </button>
                        )}

                        {langMeta.supportsSortKeys && (
                          <button
                            type="button"
                            onClick={() => {
                              handleFormat(true);
                              setMoreMenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium cursor-pointer ${ui.rowHover}`}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Format & Sort JSON Keys</span>
                          </button>
                        )}
                      </div>

                      {/* Text Case & Line Transforms */}
                      <div className={`pt-2 border-t ${ui.divider} space-y-1.5`}>
                        <div className={`px-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider ${ui.dim}`}>
                          <span className="inline-flex items-center gap-1">
                            <Type className="w-3 h-3" />
                            Text Transform
                          </span>
                          <span className="normal-case font-normal">Selection / All</span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleTextTransform('uppercase', 'UPPERCASE');
                              setMoreMenuOpen(false);
                            }}
                            className={`h-8 rounded-lg border px-2 text-xs font-medium cursor-pointer ${ui.subBtn}`}
                          >
                            UPPERCASE
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleTextTransform('lowercase', 'lowercase');
                              setMoreMenuOpen(false);
                            }}
                            className={`h-8 rounded-lg border px-2 text-xs font-medium cursor-pointer ${ui.subBtn}`}
                          >
                            lowercase
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleTextTransform('capitalize', 'Capitalize Words');
                              setMoreMenuOpen(false);
                            }}
                            className={`h-8 rounded-lg border px-2 text-xs font-medium cursor-pointer ${ui.subBtn}`}
                          >
                            Capitalize Words
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleTextTransform('sentence', 'Sentence case');
                              setMoreMenuOpen(false);
                            }}
                            className={`h-8 rounded-lg border px-2 text-xs font-medium cursor-pointer ${ui.subBtn}`}
                          >
                            Sentence case
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleTextTransform('trim-spaces', 'Trim Trailing Spaces');
                              setMoreMenuOpen(false);
                            }}
                            className={`h-8 rounded-lg border px-2 text-[11px] font-medium cursor-pointer inline-flex items-center justify-center gap-1 ${ui.subBtnSecondary}`}
                          >
                            <Eraser className="w-3 h-3" />
                            <span>Trim Spaces</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleTextTransform('sort-lines', 'Sort Lines (A→Z)');
                              setMoreMenuOpen(false);
                            }}
                            className={`h-8 rounded-lg border px-2 text-[11px] font-medium cursor-pointer ${ui.subBtnSecondary}`}
                          >
                            Sort Lines A→Z
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            handleTextTransform('remove-empty-lines', 'Remove Empty Lines');
                            setMoreMenuOpen(false);
                          }}
                          className={`w-full h-8 rounded-lg border px-2 text-[11px] font-medium cursor-pointer ${ui.subBtnSecondary}`}
                        >
                          Remove Empty Lines
                        </button>
                      </div>

                      {/* Editor Settings */}
                      <div className={`pt-2 border-t ${ui.divider} space-y-2.5`}>
                        {/* Independent Notepad Theme Mode */}
                        <div className="flex items-center justify-between px-1">
                          <span className={`text-[11px] font-medium ${ui.muted}`}>
                            Editor Theme
                          </span>
                          <div className="flex gap-1">
                            {(
                              [
                                { id: 'auto', label: 'Auto' },
                                { id: 'light', label: 'Light' },
                                { id: 'dark', label: 'Dark' },
                              ] as Array<{ id: NotepadThemeMode; label: string }>
                            ).map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setNotepadTheme(t.id)}
                                className={`h-7 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  notepadTheme === t.id
                                    ? 'bg-emerald-600 text-white'
                                    : ui.pillInactive
                                }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setWordWrap((prev) => !prev)}
                          className={`w-full flex items-center justify-between rounded-xl px-2 py-1.5 text-xs font-medium cursor-pointer ${ui.rowHover}`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <WrapText className="w-3.5 h-3.5 text-emerald-500" />
                            Word Wrap (Alt+Z)
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              wordWrap
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : ui.pillInactive
                            }`}
                          >
                            {wordWrap ? 'ON' : 'OFF'}
                          </span>
                        </button>

                        <div className="space-y-1 px-1">
                          <div className={`flex justify-between text-[11px] font-medium ${ui.muted}`}>
                            <span>Font Size</span>
                            <span>{fontSize}px</span>
                          </div>
                          <input
                            type="range"
                            min={12}
                            max={22}
                            step={1}
                            value={fontSize}
                            onChange={(e) => setFontSize(Number(e.target.value))}
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between px-1">
                          <span className={`text-[11px] font-medium ${ui.muted}`}>
                            Tab Size
                          </span>
                          <div className="flex gap-1">
                            {([2, 4] as const).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setTabSize(sz)}
                                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  tabSize === sz
                                    ? 'bg-emerald-600 text-white'
                                    : ui.pillInactive
                                }`}
                              >
                                {sz} spaces
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSave()}
                  title={isSaving ? 'Saving...' : 'Save (Ctrl+S)'}
                  aria-label="Save file"
                  className="inline-flex h-9 w-8 sm:w-9 items-center justify-center rounded-xl border border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Save className="w-4 h-4 shrink-0" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* FIND & REPLACE BAR */}
          {findOpen && (
            <div className={`rounded-xl border p-2.5 space-y-2 ${ui.popover}`}>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-45">
                  <Search className={`w-3.5 h-3.5 ${ui.dim} absolute left-2.5 top-1/2 -translate-y-1/2`} />
                  <input
                    ref={findInputRef}
                    type="text"
                    value={findQuery}
                    onChange={(e) => {
                      setFindQuery(e.target.value);
                      setActiveMatchIdx(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        jumpToMatch(e.shiftKey ? clampedMatchIdx - 1 : clampedMatchIdx + 1);
                      }
                    }}
                    placeholder="Find in file..."
                    className={`w-full h-8 rounded-lg border pl-8 pr-3 text-xs focus:outline-none focus:border-emerald-500 ${ui.subInput}`}
                  />
                </div>

                <span className={`text-[11px] font-mono ${ui.muted} min-w-16 text-center`}>
                  {findQuery
                    ? matches.length > 0
                      ? `${clampedMatchIdx + 1} / ${matches.length}`
                      : '0 / 0'
                    : 'Find'}
                </span>

                <button
                  type="button"
                  onClick={() => setCaseSensitive((prev) => !prev)}
                  title="Case sensitive"
                  className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    caseSensitive ? ui.btnActive : ui.subBtnSecondary
                  }`}
                >
                  Aa
                </button>

                <button
                  type="button"
                  disabled={matches.length === 0}
                  onClick={() => jumpToMatch(clampedMatchIdx - 1)}
                  title="Previous match"
                  className={`h-8 w-8 rounded-lg border flex items-center justify-center disabled:opacity-40 cursor-pointer ${ui.subBtnSecondary}`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={matches.length === 0}
                  onClick={() => jumpToMatch(clampedMatchIdx + 1)}
                  title="Next match"
                  className={`h-8 w-8 rounded-lg border flex items-center justify-center disabled:opacity-40 cursor-pointer ${ui.subBtnSecondary}`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowReplaceRow((prev) => !prev)}
                  title="Toggle replace"
                  className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    showReplaceRow ? ui.btnActive : ui.subBtnSecondary
                  }`}
                >
                  <Replace className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Replace</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFindOpen(false)}
                  aria-label="Close find bar"
                  className={`h-8 w-8 rounded-lg ${ui.dim} hover:text-emerald-500 flex items-center justify-center cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {showReplaceRow && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={replaceQuery}
                    onChange={(e) => setReplaceQuery(e.target.value)}
                    placeholder="Replace with..."
                    className={`flex-1 min-w-45 h-8 rounded-lg border px-3 text-xs focus:outline-none focus:border-emerald-500 ${ui.subInput}`}
                  />
                  <button
                    type="button"
                    disabled={matches.length === 0}
                    onClick={handleReplaceCurrent}
                    className={`h-8 px-3 rounded-lg border text-xs font-semibold hover:border-emerald-500 disabled:opacity-40 cursor-pointer ${ui.btn}`}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={matches.length === 0}
                    onClick={handleReplaceAll}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                  >
                    Replace All
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* CODEMIRROR EDITOR CANVAS (with Drag-and-Drop File Support) */}
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setIsDraggingFile(true);
            }
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const droppedFile = e.dataTransfer.files?.[0];
            if (droppedFile) void handleLoadLocalFile(droppedFile);
          }}
          className={`relative w-full overflow-hidden ${ui.canvas} ${
            isFullscreen
              ? 'flex-1 min-h-0'
              : terminalOpen
                ? 'min-h-65 sm:min-h-80 h-[42vh] max-h-130'
                : 'min-h-107.5 sm:min-h-135 h-[62vh] max-h-190'
          }`}
        >
          {!mounted ? (
            <div className={`w-full h-full ${ui.skeleton} animate-pulse`} />
          ) : (
            <CodeMirror
              ref={editorRef}
              value={content}
              height="100%"
              theme={isEditorDark ? 'dark' : 'light'}
              extensions={editorExtensions}
              onChange={(val) => setContent(val)}
              onStatistics={handleStatistics}
              placeholder="Start typing code or notes, open a local file (Ctrl+O), or drag & drop a file here..."
              basicSetup={editorBasicSetup}
              className="h-full text-sm [&>.cm-editor]:h-full [&>.cm-editor]:outline-none"
            />
          )}

          {isDraggingFile && (
            <div className="absolute inset-0 z-30 bg-emerald-500/15 backdrop-blur-[1px] border-2 border-dashed border-emerald-500 flex items-center justify-center pointer-events-none">
              <div className={`rounded-2xl border border-emerald-500/40 px-6 py-4 shadow-lg text-center ${ui.popover}`}>
                <p className="text-sm font-semibold text-emerald-500">
                  Drop file to open in Notepad
                </p>
                <p className={`text-xs ${ui.muted} mt-0.5`}>
                  Auto-detects language from file extension
                </p>
              </div>
            </div>
          )}
        </div>

        {/* MODERN INTERACTIVE TERMINAL DRAWER */}
        <NotepadTerminal
          isOpen={terminalOpen}
          isEditorDark={isEditorDark}
          isFullscreen={isFullscreen}
          activeFileName={fileName}
          activeLanguage={language}
          activeContent={content}
          workspaceFiles={workspaceFilesForTerminal}
          runSignal={terminalRunSignal}
          onClose={() => setTerminalOpen(false)}
          onOpenWorkspaceFile={handleOpenFromTerminal}
          onCreateWorkspaceFile={handleCreateFromTerminal}
          onFormatActiveFile={() => handleFormat(false)}
          onSetTheme={(t) => setNotepadTheme(t)}
        />

        {/* CLASSIC NOTEPAD++ STATUS BAR */}
        <footer
          className={`${ui.footer} ${
            isFullscreen ? '' : 'rounded-b-2xl'
          } border-t px-3 sm:px-4 py-2 text-[11px] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 transition-colors duration-200`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`font-semibold ${ui.footerStrong}`}>
              {langMeta.shortLabel}
            </span>
            <span className="opacity-40">|</span>
            <span className="font-mono">
              Ln {cursorStats.line}, Col {cursorStats.col}
            </span>
            <span className="opacity-40">|</span>
            <span>Lines: {cursorStats.lineCount}</span>
            <span className="opacity-40 hidden sm:inline">|</span>
            <span className="hidden sm:inline">
              Words: {metrics.words} · Chars: {metrics.chars}
            </span>
            <span className="opacity-40 hidden md:inline">|</span>
            <span className="hidden md:inline font-mono">{metrics.formattedSize}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                hasUnsavedChanges
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hasUnsavedChanges ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
              {isSaving
                ? 'Saving...'
                : hasUnsavedChanges
                  ? 'Unsaved Changes'
                  : lastSavedAt
                    ? `Saved (${formatRelativeTime(lastSavedAt)})`
                    : 'Saved'}
            </span>
            <span className="opacity-40">|</span>
            <span className="inline-flex items-center gap-1">
              {isLoggedIn ? (
                <>
                  <Cloud className="w-3 h-3 text-emerald-500" />
                  <span>Cloud: Google Sheet</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3 h-3 text-amber-500" />
                  <span>Local: Browser</span>
                </>
              )}
            </span>
          </div>
        </footer>
      </section>
    </ToolPageContainer>
  );
}
