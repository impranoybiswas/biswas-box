'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FileJson,
  Film,
  FlipHorizontal2,
  MessageSquare,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ToolButton, ToolCard, ToolPageContainer, ToolPageHeader } from '@/components/ui/ToolUI';
import { CARTOON_STORIES, createBlankStory } from '@/data/cartoonStories';
import type {
  BackgroundId,
  CartoonScene,
  CharacterAction,
  CharacterExpression,
  CharacterPresetId,
  SceneCharacter,
  StoryFormat,
  StoryGenre,
  StoryLanguage,
  StoryTemplate,
  SubtitleStyle,
} from '@/types/cartoon';
import {
  BACKGROUND_OPTIONS,
  CHARACTER_PRESETS,
  getStoryDimensions,
  getTotalStoryDuration,
  hitTestCartoonCharacter,
  renderStoryFrameAtTime,
  resolveSceneAtGlobalTime,
} from '@/utils/cartoonEngine';
import { CartoonThumbnail } from './CartoonThumbnail';
import { CartoonWatchModal } from './CartoonWatchModal';
import { CartoonExportModal } from './CartoonExportModal';

const DRAFT_STORAGE_KEY = 'biswas-box-cartoon-studio-draft-v1';

const LANGUAGES: Array<'All' | StoryLanguage> = ['All', 'English', 'Bangla'];
const GENRES: Array<'All' | StoryGenre> = [
  'All',
  'Animal fables',
  'Life drama',
  'Tech comedy',
  'Kindness & karma',
  'Horror & ghosts',
  'Comedy skit',
  'Fairy tales',
];

type InspectorTab = 'scene' | 'characters' | 'dialogue';

export function CartoonStudioClient() {
  // View state: 'gallery' vs 'editor'
  const [view, setView] = useState<'gallery' | 'editor'>('gallery');

  // Gallery filters
  const [langFilter, setLangFilter] = useState<'All' | StoryLanguage>('All');
  const [formatFilter, setFormatFilter] = useState<'All' | StoryFormat>('All');
  const [genreFilter, setGenreFilter] = useState<'All' | StoryGenre>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [watchStory, setWatchStory] = useState<StoryTemplate | null>(null);

  // Active editor story state
  const [story, setStory] = useState<StoryTemplate>(CARTOON_STORIES[0]);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>('bubble');
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('scene');

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [globalTime, setGlobalTime] = useState(0);
  const [showExportModal, setShowExportModal] = useState(false);

  // Per-scene audio track & voice recorder
  const [recordingSceneId, setRecordingSceneId] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [uploadTargetSceneId, setUploadTargetSceneId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const audioUrlsRef = useRef<Set<string>>(new Set());
  const lastAudioSceneIdRef = useRef<string | null>(null);
  const recordSecondsRef = useRef(0);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    charId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const idCounterRef = useRef(0);

  const nextUid = useCallback((prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current}`;
  }, []);

  // Check if a saved draft exists on mount (hydration-safe)
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (localStorage.getItem(DRAFT_STORAGE_KEY)) {
          setHasSavedDraft(true);
        }
      } catch {
        // Ignore
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Auto-save story draft when in editor
  useEffect(() => {
    if (view !== 'editor') return;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(story));
    } catch {
      // Ignore
    }
  }, [story, view]);

  // Cleanup audio URLs & active mic stream on unmount
  useEffect(() => {
    const urls = audioUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Recording elapsed timer
  useEffect(() => {
    if (!recordingSceneId) return;
    recordSecondsRef.current = 0;
    const interval = setInterval(() => {
      recordSecondsRef.current += 1;
      setRecordSeconds(recordSecondsRef.current);
    }, 1000);
    return () => clearInterval(interval);
  }, [recordingSceneId]);

  const handleStartRecording = async (sceneId: string) => {
    setRecordError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setRecordError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const elapsedSec = Math.max(1, recordSecondsRef.current);
        const blob = new Blob(recordChunksRef.current, {
          type: mimeType || 'audio/webm',
        });
        const nextUrl = URL.createObjectURL(blob);
        audioUrlsRef.current.add(nextUrl);

        setStory((prev) => ({
          ...prev,
          scenes: prev.scenes.map((sc) => {
            if (sc.id !== sceneId) return sc;
            if (sc.audioUrl) {
              URL.revokeObjectURL(sc.audioUrl);
              audioUrlsRef.current.delete(sc.audioUrl);
            }
            return {
              ...sc,
              audioUrl: nextUrl,
              audioName: `Voice (${elapsedSec}s)`,
            };
          }),
        }));

        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setRecordingSceneId(null);
      };

      mediaRecorderRef.current = recorder;
      setRecordSeconds(0);
      setRecordingSceneId(sceneId);
      recorder.start();
    } catch {
      setRecordError('Microphone permission denied or no mic found.');
      setRecordingSceneId(null);
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleClearSceneAudio = (sceneId: string) => {
    if (audioRef.current) audioRef.current.pause();
    setStory((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc) => {
        if (sc.id !== sceneId) return sc;
        if (sc.audioUrl) {
          URL.revokeObjectURL(sc.audioUrl);
          audioUrlsRef.current.delete(sc.audioUrl);
        }
        return { ...sc, audioUrl: undefined, audioName: undefined };
      }),
    }));
  };

  const totalDuration = useMemo(() => getTotalStoryDuration(story), [story]);

  // Spacebar Play/Pause in editor
  useEffect(() => {
    if (view !== 'editor') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setIsPlaying((p) => !p);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

  // Keep selectedSceneIdx synced with playback
  const activeSceneInfo = useMemo(
    () => resolveSceneAtGlobalTime(story, globalTime),
    [story, globalTime]
  );

  // Sync per-scene audio playback with activeSceneInfo & isPlaying
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const sc = activeSceneInfo?.scene;

    if (!isPlaying || !activeSceneInfo || !sc?.audioUrl) {
      audio.pause();
      if (!isPlaying) lastAudioSceneIdRef.current = null;
      return;
    }

    if (lastAudioSceneIdRef.current !== sc.id || audio.src !== sc.audioUrl) {
      lastAudioSceneIdRef.current = sc.id;
      audio.src = sc.audioUrl;
      audio.currentTime = activeSceneInfo.localTime;
      void audio.play().catch(() => {});
    } else if (audio.paused) {
      void audio.play().catch(() => {});
    }
  }, [isPlaying, activeSceneInfo]);

  // Animation playback loop
  useEffect(() => {
    if (view !== 'editor' || !isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setGlobalTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          if (loop) {
            lastAudioSceneIdRef.current = null;
            return 0;
          }
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [view, isPlaying, loop, totalDuration]);

  // Render canvas stage
  useEffect(() => {
    if (view !== 'editor') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dims = getStoryDimensions(story.format, '720p');
    const maxStage = 720;
    const scale = Math.min(maxStage / dims.width, maxStage / dims.height);
    const w = Math.round(dims.width * scale);
    const h = Math.round(dims.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderStoryFrameAtTime(
      ctx,
      w,
      h,
      story,
      globalTime,
      subtitleStyle,
      isPlaying ? null : selectedCharId
    );
  }, [view, story, globalTime, subtitleStyle, isPlaying, selectedCharId]);

  const activeScene = story.scenes[selectedSceneIdx] ?? story.scenes[0];

  const jumpToScene = (idx: number) => {
    setIsPlaying(false);
    setSelectedSceneIdx(idx);
    let t = 0;
    for (let i = 0; i < idx; i += 1) {
      t += story.scenes[i]?.duration ?? 0;
    }
    setGlobalTime(Number((t + 0.5).toFixed(2)));
    const firstChar = story.scenes[idx]?.characters[0]?.id ?? null;
    setSelectedCharId(firstChar);
  };

  const handleUseStory = (tpl: StoryTemplate) => {
    const cloned = JSON.parse(JSON.stringify(tpl)) as StoryTemplate;
    setStory(cloned);
    setSubtitleStyle(cloned.subtitleStyle ?? 'bubble');
    setSelectedSceneIdx(0);
    setSelectedCharId(cloned.scenes[0]?.characters[0]?.id ?? null);
    setGlobalTime(0.6);
    setIsPlaying(false);
    setWatchStory(null);
    setHasSavedDraft(true);
    setView('editor');
  };

  const handleResumeDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoryTemplate;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        setStory(parsed);
        setSubtitleStyle(parsed.subtitleStyle ?? 'bubble');
        setSelectedSceneIdx(0);
        setSelectedCharId(parsed.scenes[0]?.characters[0]?.id ?? null);
        setGlobalTime(0.6);
        setView('editor');
      }
    } catch {
      // Ignore
    }
  };

  const updateActiveScene = useCallback(
    (patch: Partial<CartoonScene>) => {
      setStory((prev) => ({
        ...prev,
        scenes: prev.scenes.map((sc, idx) =>
          idx === selectedSceneIdx ? { ...sc, ...patch } : sc
        ),
      }));
    },
    [selectedSceneIdx]
  );

  const updateCharacter = useCallback(
    (charId: string, patch: Partial<SceneCharacter>) => {
      setStory((prev) => ({
        ...prev,
        scenes: prev.scenes.map((sc, idx) =>
          idx === selectedSceneIdx
            ? {
                ...sc,
                characters: sc.characters.map((ch) =>
                  ch.id === charId ? { ...ch, ...patch } : ch
                ),
              }
            : sc
        ),
      }));
    },
    [selectedSceneIdx]
  );

  // Canvas pointer dragging
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeScene) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const hit = hitTestCartoonCharacter(activeScene, normX, normY);
    if (!hit) {
      setSelectedCharId(null);
      return;
    }

    setSelectedCharId(hit.id);
    canvas.setPointerCapture(e.pointerId);
    dragRef.current = {
      charId: hit.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: hit.x,
      origY: hit.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    updateCharacter(drag.charId, {
      x: Number(Math.max(0.08, Math.min(0.92, drag.origX + dx)).toFixed(3)),
      y: Number(Math.max(0.35, Math.min(0.92, drag.origY + dy)).toFixed(3)),
    });
  };

  const handleCanvasPointerUp = () => {
    dragRef.current = null;
  };

  // Scene timeline actions
  const handleAddScene = () => {
    const newId = nextUid('scene');
    const newScene: CartoonScene = {
      id: newId,
      title: `Scene ${story.scenes.length + 1}`,
      duration: 4,
      backgroundId: activeScene?.backgroundId ?? 'city',
      cameraZoom: 1.0,
      transition: 'fade',
      characters: activeScene
        ? activeScene.characters.map((c) => ({ ...c, id: nextUid('char') }))
        : [],
      dialogue: {
        speakerId: '',
        text: 'New scene dialogue...',
        startTime: 0.3,
        duration: 3.2,
      },
    };
    const nextIdx = story.scenes.length;
    setStory((prev) => ({ ...prev, scenes: [...prev.scenes, newScene] }));
    setTimeout(() => jumpToScene(nextIdx), 0);
  };

  const handleDuplicateScene = (idx: number) => {
    const orig = story.scenes[idx];
    if (!orig) return;
    const copy: CartoonScene = {
      ...JSON.parse(JSON.stringify(orig)),
      id: nextUid('scene'),
      title: `${orig.title} (Copy)`,
    };
    const nextScenes = [...story.scenes];
    nextScenes.splice(idx + 1, 0, copy);
    setStory((prev) => ({ ...prev, scenes: nextScenes }));
    setSelectedSceneIdx(idx + 1);
  };

  const handleDeleteScene = (idx: number) => {
    if (story.scenes.length <= 1) return;
    const nextScenes = story.scenes.filter((_, i) => i !== idx);
    setStory((prev) => ({ ...prev, scenes: nextScenes }));
    setSelectedSceneIdx(Math.max(0, idx - 1));
  };

  const handleMoveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= story.scenes.length) return;
    const copy = [...story.scenes];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setStory((prev) => ({ ...prev, scenes: copy }));
    setSelectedSceneIdx(target);
  };

  const handleAddCharacter = () => {
    if (!activeScene) return;
    const id = nextUid('char');
    const newChar: SceneCharacter = {
      id,
      name: `Character ${activeScene.characters.length + 1}`,
      presetId: 'boy',
      x: 0.5,
      y: 0.75,
      scale: 1.0,
      flipX: false,
      expression: 'happy',
      action: 'wave',
    };
    updateActiveScene({ characters: [...activeScene.characters, newChar] });
    setSelectedCharId(id);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(story, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${story.id || 'cartoon-story'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as StoryTemplate;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        handleUseStory(parsed);
      }
    } catch {
      // Ignore invalid JSON
    }
  };

  // Filtered stories for Gallery
  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CARTOON_STORIES.filter((s) => {
      if (langFilter !== 'All' && s.language !== langFilter) return false;
      if (formatFilter !== 'All' && s.format !== formatFilter) return false;
      if (genreFilter !== 'All' && s.genre !== genreFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.description} ${s.genre} ${s.language}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [langFilter, formatFilter, genreFilter, searchQuery]);

  const genreCounts = useMemo(() => {
    const counts: Record<string, number> = { All: CARTOON_STORIES.length };
    for (const s of CARTOON_STORIES) {
      counts[s.genre] = (counts[s.genre] ?? 0) + 1;
    }
    return counts;
  }, []);

  const selectedChar =
    activeScene?.characters.find((c) => c.id === selectedCharId) ?? null;

  // =========================================================================
  // VIEW 1: STORY TEMPLATE GALLERY
  // =========================================================================
  if (view === 'gallery') {
    return (
      <ToolPageContainer className="max-w-7xl space-y-5">
        <ToolPageHeader
          title="2D Cartoon Studio"
          description="100% browser-based 2D animated story studio — pick a Bangla or English template, customize scenes & characters, and export MP4/WebM."
          guideSteps={[
            {
              title: '1. Choose a Story or Start Blank',
              body: 'Browse starter templates by language, genre, or format (Shorts 9:16 / Wide 16:9), preview with Watch, or click Use this story to open the Scene Editor.',
            },
            {
              title: '2. Customize Scenes & Characters',
              body: 'Drag characters directly on the canvas, switch expressions & actions (idle, talk, wave, walk), and edit Bangla/English dialogue with automatic lip-sync.',
            },
            {
              title: '3. Export MP4 / WebM Locally',
              body: 'All rendering and H.264 MP4 encoding run 100% in your browser with zero uploads.',
            },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {hasSavedDraft && (
                <ToolButton variant="secondary" onClick={handleResumeDraft}>
                  <Video className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Resume Draft</span>
                </ToolButton>
              )}
              <ToolButton
                variant="primary"
                onClick={() => handleUseStory(createBlankStory('Wide'))}
              >
                <Plus className="w-4 h-4" />
                <span>Start Blank Story</span>
              </ToolButton>
            </div>
          }
        />

        {/* Filter Controls Bar */}
        <ToolCard className="space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Language Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLangFilter(lang)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    langFilter === lang
                      ? 'border-emerald-500 bg-emerald-600 text-white shadow-2xs'
                      : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>

            {/* Search + Format Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-48">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search stories..."
                  aria-label="Search cartoon stories"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 pl-9 pr-3 text-xs text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-1 text-xs">
                {(
                  [
                    { value: 'All', label: 'All' },
                    { value: 'Shorts', label: 'Shorts (9:16)' },
                    { value: 'Wide', label: 'Wide (16:9)' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.value}
                    type="button"
                    onClick={() => setFormatFilter(fmt.value)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                      formatFilter === fmt.value
                        ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Genre Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {GENRES.map((genre) => {
              const count = genreCounts[genre] ?? 0;
              const active = genreFilter === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setGenreFilter(genre)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                  }`}
                >
                  <span>{genre}</span>
                  <span className="rounded-md bg-slate-200/70 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-mono">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </ToolCard>

        {/* Story Card Grid */}
        {filteredStories.length === 0 ? (
          <ToolCard className="py-14 text-center text-sm text-slate-500 dark:text-zinc-400">
            No stories match your current filters. Try clearing your search or selecting &ldquo;All&rdquo;.
          </ToolCard>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredStories.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 shadow-xs flex flex-col overflow-hidden hover:border-emerald-400/70 transition"
              >
                <CartoonThumbnail
                  story={tpl}
                  onWatch={() => setWatchStory(tpl)}
                />

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100 leading-snug">
                      {tpl.title}
                    </h2>
                    <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      {tpl.language} · {tpl.genre} · {tpl.format}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUseStory(tpl)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Use this story</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <CartoonWatchModal
          key={watchStory?.id ?? 'closed'}
          story={watchStory}
          onClose={() => setWatchStory(null)}
          onUseStory={handleUseStory}
        />
      </ToolPageContainer>
    );
  }

  // =========================================================================
  // VIEW 2: INTERACTIVE 2D CARTOON SCENE EDITOR
  // =========================================================================
  const dims = getStoryDimensions(story.format, '720p');

  return (
    <ToolPageContainer className="max-w-7xl space-y-4">
      <ToolPageHeader
        title={story.title}
        description="Edit scenes, drag characters, customize expressions/lip-sync dialogue, and export MP4/WebM locally."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="secondary"
              onClick={() => {
                setIsPlaying(false);
                setView('gallery');
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Stories</span>
            </ToolButton>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              <span className="hidden sm:inline">Save JSON</span>
            </button>

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400/70 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">Load JSON</span>
            </button>

            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportJson(f);
                e.target.value = '';
              }}
            />

            <ToolButton variant="primary" onClick={() => setShowExportModal(true)}>
              <Download className="w-4 h-4" />
              <span>Export Video</span>
            </ToolButton>
          </div>
        }
      />

      <audio ref={audioRef} className="hidden" />

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* CENTER STAGE */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-3.5 sm:p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                {story.format === 'Shorts' ? 'Shorts 9:16' : 'Wide 16:9'} · Scene{' '}
                {(activeSceneInfo?.sceneIndex ?? 0) + 1}/{story.scenes.length}
              </span>
            </span>
            <span>Drag characters to position</span>
          </div>

          <div className="w-full min-h-64 sm:min-h-96 rounded-xl bg-slate-950 border border-slate-200/60 dark:border-zinc-800 p-3 flex items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              style={{
                touchAction: 'none',
                aspectRatio: `${dims.width} / ${dims.height}`,
              }}
              className="max-w-full max-h-72 sm:max-h-96 w-auto h-auto rounded-lg shadow-lg cursor-grab active:cursor-grabbing"
            />
          </div>
        </section>

        {/* RIGHT INSPECTOR */}
        <aside className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 p-4 shadow-xs space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60">
            {(
              [
                { id: 'scene', label: 'Scene', icon: Film },
                { id: 'characters', label: 'Characters', icon: Users },
                { id: 'dialogue', label: 'Dialogue', icon: MessageSquare },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    inspectorTab === tab.id
                      ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeScene && inspectorTab === 'scene' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Story Format
                  </span>
                  <select
                    value={story.format}
                    onChange={(e) =>
                      setStory((prev) => ({
                        ...prev,
                        format: e.target.value as StoryFormat,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-2 cursor-pointer"
                  >
                    <option value="Wide">Wide (16:9)</option>
                    <option value="Shorts">Shorts (9:16)</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Background
                  </span>
                  <select
                    value={activeScene.backgroundId}
                    onChange={(e) =>
                      updateActiveScene({
                        backgroundId: e.target.value as BackgroundId,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-2 cursor-pointer"
                  >
                    {BACKGROUND_OPTIONS.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Duration ({activeScene.duration}s)
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    step={0.5}
                    value={activeScene.duration}
                    onChange={(e) =>
                      updateActiveScene({ duration: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 cursor-pointer mt-2"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Camera Zoom ({activeScene.cameraZoom.toFixed(2)}×)
                  </span>
                  <input
                    type="range"
                    min={1.0}
                    max={1.3}
                    step={0.02}
                    value={activeScene.cameraZoom}
                    onChange={(e) =>
                      updateActiveScene({ cameraZoom: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 cursor-pointer mt-2"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Transition
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['cut', 'fade'] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => updateActiveScene({ transition: tr })}
                      className={`rounded-lg border py-1.5 capitalize font-semibold cursor-pointer ${
                        activeScene.transition === tr
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-zinc-800'
                      }`}
                    >
                      {tr}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeScene && inspectorTab === 'characters' && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Scene Characters ({activeScene.characters.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddCharacter}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeScene.characters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedCharId(ch.id)}
                    className={`rounded-lg border px-2.5 py-1 font-medium cursor-pointer ${
                      ch.id === selectedCharId
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {ch.name}
                  </button>
                ))}
              </div>

              {selectedChar ? (
                <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={selectedChar.name}
                      onChange={(e) =>
                        updateCharacter(selectedChar.id, { name: e.target.value })
                      }
                      className="flex-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCharacter(selectedChar.id, { flipX: !selectedChar.flipX })
                      }
                      title="Flip Horizontal"
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        selectedChar.flipX
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600'
                          : 'border-slate-200 dark:border-zinc-800'
                      }`}
                    >
                      <FlipHorizontal2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateActiveScene({
                          characters: activeScene.characters.filter(
                            (c) => c.id !== selectedChar.id
                          ),
                        });
                        setSelectedCharId(null);
                      }}
                      title="Remove Character"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Preset</span>
                      <select
                        value={selectedChar.presetId}
                        onChange={(e) =>
                          updateCharacter(selectedChar.id, {
                            presetId: e.target.value as CharacterPresetId,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-1.5 py-1 cursor-pointer"
                      >
                        {CHARACTER_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Expression</span>
                      <select
                        value={selectedChar.expression}
                        onChange={(e) =>
                          updateCharacter(selectedChar.id, {
                            expression: e.target.value as CharacterExpression,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-1.5 py-1 capitalize cursor-pointer"
                      >
                        {(['neutral', 'happy', 'sad', 'surprised', 'angry'] as const).map(
                          (ex) => (
                            <option key={ex} value={ex}>
                              {ex}
                            </option>
                          )
                        )}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Action</span>
                      <select
                        value={selectedChar.action}
                        onChange={(e) =>
                          updateCharacter(selectedChar.id, {
                            action: e.target.value as CharacterAction,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-1.5 py-1 capitalize cursor-pointer"
                      >
                        {(['idle', 'talk', 'wave', 'walk'] as const).map((act) => (
                          <option key={act} value={act}>
                            {act}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Scale</span>
                      <span className="font-mono">{selectedChar.scale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={selectedChar.scale}
                      onChange={(e) =>
                        updateCharacter(selectedChar.id, {
                          scale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </label>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center">
                  Select a character above or click on the canvas.
                </p>
              )}
            </div>
          )}

          {activeScene && inspectorTab === 'dialogue' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Speaker
                  </span>
                  <select
                    value={activeScene.dialogue.speakerId}
                    onChange={(e) =>
                      updateActiveScene({
                        dialogue: {
                          ...activeScene.dialogue,
                          speakerId: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1.5 cursor-pointer"
                  >
                    <option value="">Narrator / None</option>
                    {activeScene.characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Subtitle Style
                  </span>
                  <select
                    value={subtitleStyle}
                    onChange={(e) =>
                      setSubtitleStyle(e.target.value as SubtitleStyle)
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2 py-1.5 cursor-pointer"
                  >
                    <option value="bubble">Speech Bubble</option>
                    <option value="caption">Bottom Caption Bar</option>
                  </select>
                </label>
              </div>

              <textarea
                rows={3}
                value={activeScene.dialogue.text}
                onChange={(e) =>
                  updateActiveScene({
                    dialogue: { ...activeScene.dialogue, text: e.target.value },
                  })
                }
                placeholder="Enter dialogue in Bangla, English, Hindi or Urdu..."
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-2.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM SCENE TIMELINE STRIP */}
      <ToolCard className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-zinc-800/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLoop((l) => !l)}
              title="Loop"
              className={`p-2 rounded-xl border cursor-pointer ${
                loop
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-zinc-800 text-slate-500'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>

            <span className="font-mono text-xs font-semibold text-slate-700 dark:text-zinc-200">
              {globalTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                const targetId = uploadTargetSceneId ?? activeScene?.id;
                if (f && targetId) {
                  const nextUrl = URL.createObjectURL(f);
                  audioUrlsRef.current.add(nextUrl);
                  setStory((prev) => ({
                    ...prev,
                    scenes: prev.scenes.map((sc) => {
                      if (sc.id !== targetId) return sc;
                      if (sc.audioUrl) {
                        URL.revokeObjectURL(sc.audioUrl);
                        audioUrlsRef.current.delete(sc.audioUrl);
                      }
                      return { ...sc, audioUrl: nextUrl, audioName: f.name };
                    }),
                  }));
                  setRecordError(null);
                }
                setUploadTargetSceneId(null);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={handleAddScene}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Scene</span>
            </button>
          </div>
        </div>

        {recordError && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {recordError}
          </div>
        )}

        {/* 2-Track Timeline Strip (Video Scenes + Per-Scene Audio Track) */}
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-stretch gap-2.5 min-w-full">
            {story.scenes.map((sc, idx) => {
              const active = idx === selectedSceneIdx;
              const isRecThis = recordingSceneId === sc.id;
              return (
                <div
                  key={sc.id}
                  style={{ minWidth: `${Math.max(185, sc.duration * 36)}px` }}
                  className="flex flex-col gap-1.5 shrink-0"
                >
                  {/* Track 1: Scene Video Block */}
                  <div
                    onClick={() => jumpToScene(idx)}
                    className={`rounded-xl border p-2.5 space-y-1.5 transition cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 shadow-2xs'
                        : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800 dark:text-zinc-100 truncate">
                        Scene {idx + 1}
                      </span>
                      <span className="font-mono text-[10px] rounded bg-slate-200/70 dark:bg-zinc-800 px-1.5 py-0.5 text-slate-600 dark:text-zinc-300">
                        {sc.duration}s
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                      {sc.dialogue.text || sc.backgroundId}
                    </div>
                    <div
                      className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/70 dark:border-zinc-800"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleMoveScene(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveScene(idx, 1)}
                          disabled={idx === story.scenes.length - 1}
                          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleDuplicateScene(idx)}
                          title="Duplicate Scene"
                          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {story.scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteScene(idx)}
                            title="Delete Scene"
                            className="p-1 rounded text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Track 2: Per-Scene Audio Track */}
                  <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-950/70 px-2 py-1.5 flex items-center justify-between gap-1.5 text-[11px]">
                    {isRecThis ? (
                      <button
                        type="button"
                        onClick={handleStopRecording}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white py-1 px-2 font-semibold animate-pulse cursor-pointer"
                      >
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span className="font-mono">
                          REC {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                          {String(recordSeconds % 60).padStart(2, '0')} · Stop
                        </span>
                      </button>
                    ) : sc.audioUrl ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium truncate">
                          <Music className="w-3 h-3 shrink-0" />
                          <span className="truncate">{sc.audioName || 'Audio'}</span>
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleStartRecording(sc.id)}
                            title="Re-record voice"
                            className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950/40 text-rose-500 cursor-pointer"
                          >
                            <Mic className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClearSceneAudio(sc.id)}
                            title="Remove audio"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="w-full flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => void handleStartRecording(sc.id)}
                          disabled={Boolean(recordingSceneId)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 py-1 px-1.5 font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-40 cursor-pointer"
                        >
                          <Mic className="w-3 h-3" />
                          <span>Record</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadTargetSceneId(sc.id);
                            audioInputRef.current?.click();
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 py-1 px-1.5 font-medium text-slate-600 dark:text-zinc-300 hover:border-emerald-400 cursor-pointer"
                        >
                          <Music className="w-3 h-3 text-emerald-500" />
                          <span>Upload</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </ToolCard>

      <CartoonExportModal
        open={showExportModal}
        story={story}
        subtitleStyle={subtitleStyle}
        onClose={() => setShowExportModal(false)}
      />
    </ToolPageContainer>
  );
}
