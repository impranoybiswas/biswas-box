'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronsUpDown,
  Copy,
  Play,
  Square,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  detectLanguageFromFilename,
  getLanguageMeta,
  type NotepadLanguage,
} from '@/utils/codeFormatter';
import {
  executeNotepadCode,
  type RunningHandle,
  type VirtualWorkspaceFile,
} from '@/utils/codeRunner';

export type TerminalReplMode = 'shell' | 'python' | 'js' | 'ts';

export interface TerminalLogEntry {
  id: number;
  kind: 'cmd' | 'stdout' | 'stderr' | 'info' | 'return' | 'html';
  prompt?: string;
  text: string;
}

export interface NotepadTerminalProps {
  isOpen: boolean;
  isEditorDark: boolean;
  isFullscreen: boolean;
  activeFileName: string;
  activeLanguage: NotepadLanguage;
  activeContent: string;
  workspaceFiles: VirtualWorkspaceFile[];
  runSignal: number;
  onClose: () => void;
  onOpenWorkspaceFile: (fileName: string) => boolean;
  onCreateWorkspaceFile: (fileName: string) => void;
  onFormatActiveFile: () => void;
  onSetTheme: (theme: 'auto' | 'light' | 'dark') => void;
}

const SHELL_COMMANDS = [
  'run',
  'python',
  'py',
  'node',
  'js',
  'ts',
  'ls',
  'cat',
  'open',
  'touch',
  'calc',
  'format',
  'theme',
  'echo',
  'date',
  'pwd',
  'whoami',
  'history',
  'clear',
  'help',
];

function stripMatchingQuotes(val: string): string {
  const t = val.trim();
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    return t.slice(1, -1);
  }
  return t;
}

function getPromptLabel(mode: TerminalReplMode): string {
  switch (mode) {
    case 'python':
      return 'py >>>';
    case 'js':
      return 'node >';
    case 'ts':
      return 'ts >';
    default:
      return '~/box $';
  }
}

export function NotepadTerminal({
  isOpen,
  isEditorDark,
  isFullscreen,
  activeFileName,
  activeLanguage,
  activeContent,
  workspaceFiles,
  runSignal,
  onClose,
  onOpenWorkspaceFile,
  onCreateWorkspaceFile,
  onFormatActiveFile,
  onSetTheme,
}: NotepadTerminalProps) {
  const [replMode, setReplMode] = useState<TerminalReplMode>('shell');
  const [expanded, setExpanded] = useState<boolean>(false);
  const [inputVal, setInputVal] = useState<string>('');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [copiedLog, setCopiedLog] = useState<boolean>(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);

  const entryCounterRef = useRef(2);
  const [entries, setEntries] = useState<TerminalLogEntry[]>([
    {
      id: 1,
      kind: 'info',
      text: 'Biswas Box Terminal · Browser Sandbox (Python 3 WASM · JS Worker · TypeScript)',
    },
    {
      id: 2,
      kind: 'info',
      text: 'Type "help" for commands, "run" to run active file, or "python" / "node" / "ts" for interactive REPL.',
    },
  ]);

  const activeHandleRef = useRef<RunningHandle | null>(null);
  const outputEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevRunSignalRef = useRef<number>(runSignal);

  const appendEntry = useCallback(
    (entry: Omit<TerminalLogEntry, 'id'>) => {
      entryCounterRef.current += 1;
      const next: TerminalLogEntry = {
        ...entry,
        id: entryCounterRef.current,
      };
      setEntries((prev) => [...prev.slice(-400), next]);
    },
    []
  );

  useEffect(() => {
    outputEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const runCodeAndLog = useCallback(
    async (
      code: string,
      language: NotepadLanguage,
      fileName: string,
      isRepl = false
    ) => {
      if (activeHandleRef.current) {
        activeHandleRef.current.cancel();
      }
      setIsRunning(true);

      const safeActiveName = activeFileName.trim() || 'untitled.txt';
      const activeExt = getLanguageMeta(activeLanguage).defaultExt;
      const mergedWorkspace: VirtualWorkspaceFile[] = [
        { fileName: safeActiveName, language: activeLanguage, content: activeContent },
        ...(!safeActiveName.includes('.')
          ? [
              {
                fileName: `${safeActiveName}.${activeExt}`,
                language: activeLanguage,
                content: activeContent,
              },
            ]
          : []),
        ...workspaceFiles.flatMap((f) => {
          if (f.fileName === safeActiveName) return [];
          const ext = getLanguageMeta(f.language).defaultExt;
          return !f.fileName.includes('.')
            ? [f, { ...f, fileName: `${f.fileName}.${ext}` }]
            : [f];
        }),
      ];

      const handle = executeNotepadCode({
        code,
        language,
        fileName,
        workspaceFiles: mergedWorkspace,
        isRepl,
        onStream: (line) => {
          appendEntry({
            kind: line.stream,
            text: line.text,
          });
        },
        onClear: () => {
          setEntries([]);
        },
      });

      activeHandleRef.current = handle;
      const result = await handle.promise;
      if (activeHandleRef.current === handle) {
        activeHandleRef.current = null;
        setIsRunning(false);
      }

      if (result.htmlPreview !== undefined) {
        appendEntry({
          kind: 'html',
          text: result.htmlPreview,
        });
      }

      if (!isRepl && result.durationMs > 0) {
        appendEntry({
          kind: 'info',
          text: result.ok
            ? `[Done in ${result.durationMs}ms]`
            : `[Exited with errors in ${result.durationMs}ms]`,
        });
      }
    },
    [activeContent, activeFileName, activeLanguage, appendEntry, workspaceFiles]
  );

  const resolveWorkspaceFile = useCallback(
    (rawTarget: string): VirtualWorkspaceFile | null => {
      const cleaned = stripMatchingQuotes(rawTarget).replace(/^\.\//, '');
      if (!cleaned) return null;
      const targetLower = cleaned.toLowerCase();

      const liveName = activeFileName.trim() || 'untitled.txt';
      const liveExt = getLanguageMeta(activeLanguage).defaultExt;
      const liveAlias = liveName.includes('.') ? liveName : `${liveName}.${liveExt}`;

      if (
        cleaned === '.' ||
        liveName.toLowerCase() === targetLower ||
        liveAlias.toLowerCase() === targetLower
      ) {
        return {
          fileName: liveName,
          language: activeLanguage,
          content: activeContent,
        };
      }

      const found = workspaceFiles.find((f) => {
        const fExt = getLanguageMeta(f.language).defaultExt;
        const fAlias = f.fileName.includes('.') ? f.fileName : `${f.fileName}.${fExt}`;
        return (
          f.fileName.toLowerCase() === targetLower ||
          fAlias.toLowerCase() === targetLower
        );
      });

      if (!found) return null;
      const resolvedLang =
        found.language !== 'plaintext'
          ? found.language
          : detectLanguageFromFilename(found.fileName);
      return {
        ...found,
        language: resolvedLang,
      };
    },
    [activeContent, activeFileName, activeLanguage, workspaceFiles]
  );

  const handleRunActiveEditorFile = useCallback(() => {
    const labelName = activeFileName.trim() || 'untitled';
    appendEntry({
      kind: 'cmd',
      prompt: getPromptLabel('shell'),
      text: `run ${labelName}`,
    });
    void runCodeAndLog(activeContent, activeLanguage, labelName, false);
  }, [activeContent, activeFileName, activeLanguage, appendEntry, runCodeAndLog]);

  // Triggered when parent clicks Play / presses Ctrl+Enter
  useEffect(() => {
    if (runSignal === prevRunSignalRef.current) return;
    prevRunSignalRef.current = runSignal;

    const timer = setTimeout(() => {
      handleRunActiveEditorFile();
    }, 0);

    return () => clearTimeout(timer);
  }, [runSignal, handleRunActiveEditorFile]);

  const handleStopExecution = useCallback(() => {
    if (activeHandleRef.current) {
      activeHandleRef.current.cancel();
      activeHandleRef.current = null;
      setIsRunning(false);
    }
  }, []);

  const executeTerminalLine = useCallback(
    async (rawLine: string) => {
      const trimmed = rawLine.trim();
      const currentPrompt = getPromptLabel(replMode);

      appendEntry({
        kind: 'cmd',
        prompt: currentPrompt,
        text: rawLine,
      });

      if (!trimmed) return;

      setHistory((prev) =>
        prev[prev.length - 1] === rawLine ? prev : [...prev.slice(-99), rawLine]
      );
      setHistoryIdx(-1);

      // Handle REPL mode exit & evaluation
      if (replMode !== 'shell') {
        if (
          trimmed === 'exit' ||
          trimmed === 'exit()' ||
          trimmed === 'quit' ||
          trimmed === 'quit()' ||
          trimmed === '.exit'
        ) {
          setReplMode('shell');
          appendEntry({ kind: 'info', text: 'Exited to shell.' });
          return;
        }
        if (trimmed === 'clear' || trimmed === 'cls') {
          setEntries([]);
          return;
        }
        if (trimmed === 'run' || trimmed === '.run' || trimmed === '%run') {
          await runCodeAndLog(
            activeContent,
            activeLanguage,
            activeFileName || 'untitled',
            false
          );
          return;
        }
        if (trimmed.startsWith('run ')) {
          const target = resolveWorkspaceFile(trimmed.slice(4).trim());
          if (!target) {
            appendEntry({
              kind: 'stderr',
              text: `run: "${trimmed.slice(4).trim()}" not found in workspace.`,
            });
            return;
          }
          await runCodeAndLog(target.content, target.language, target.fileName, false);
          return;
        }

        const targetLang: NotepadLanguage =
          replMode === 'python'
            ? 'python'
            : replMode === 'ts'
              ? 'typescript'
              : 'javascript';
        await runCodeAndLog(rawLine, targetLang, `repl.${replMode}`, true);
        return;
      }

      // Shell command parsing
      const spaceIdx = trimmed.search(/\s/);
      const cmd = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
      const rest = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

      switch (cmd) {
        case 'help':
        case '?': {
          appendEntry({
            kind: 'stdout',
            text: [
              'Available Commands:',
              '  run                  Run the active Notepad file',
              '  python | py [args]   Enter Python 3 REPL, or run <file> / -c "code"',
              '  node | js [args]     Enter Node/JS REPL, or run <file> / -e "code"',
              '  ts [args]            Enter TypeScript REPL, or run <file> / -e "code"',
              '  ls                   List active & saved workspace files',
              '  cat <file>           Print file contents in terminal',
              '  open <file>          Switch active file in Notepad',
              '  touch <file>         Create a new file in Notepad',
              '  calc <expr>          Evaluate math expression (e.g. calc sqrt(144)*5)',
              '  format               Format the active Notepad file',
              '  theme <light|dark|auto>  Change Notepad theme',
              '  clear | cls          Clear terminal output',
            ].join('\n'),
          });
          return;
        }

        case 'clear':
        case 'cls':
          setEntries([]);
          return;

        case 'pwd':
          appendEntry({ kind: 'stdout', text: '/home/biswas/notepad' });
          return;

        case 'whoami':
          appendEntry({ kind: 'stdout', text: 'biswas-box-user' });
          return;

        case 'date':
          appendEntry({ kind: 'stdout', text: new Date().toString() });
          return;

        case 'echo':
          appendEntry({ kind: 'stdout', text: stripMatchingQuotes(rest) });
          return;

        case 'history':
          appendEntry({
            kind: 'stdout',
            text:
              history.length === 0
                ? '(no history yet)'
                : history.map((h, idx) => `  ${idx + 1}  ${h}`).join('\n'),
          });
          return;

        case 'ls': {
          const all: VirtualWorkspaceFile[] = [
            {
              fileName: activeFileName || 'untitled.txt',
              language: activeLanguage,
              content: activeContent,
            },
            ...workspaceFiles.filter((f) => f.fileName !== activeFileName),
          ];
          const formatted = all
            .map((f) => {
              const marker = f.fileName === activeFileName ? '*' : ' ';
              return `${marker} ${f.fileName.padEnd(24, ' ')} ${String(f.content.length).padStart(6, ' ')} B   (${f.language})`;
            })
            .join('\n');
          appendEntry({ kind: 'stdout', text: formatted });
          return;
        }

        case 'cat': {
          if (!rest) {
            appendEntry({ kind: 'stderr', text: 'Usage: cat <filename>' });
            return;
          }
          const found = resolveWorkspaceFile(rest);
          if (!found) {
            appendEntry({
              kind: 'stderr',
              text: `cat: ${stripMatchingQuotes(rest)}: No such file in workspace`,
            });
            return;
          }
          appendEntry({ kind: 'stdout', text: found.content || '(empty file)' });
          return;
        }

        case 'open': {
          if (!rest) {
            appendEntry({ kind: 'stderr', text: 'Usage: open <filename>' });
            return;
          }
          const targetName = stripMatchingQuotes(rest);
          if (targetName === activeFileName) {
            appendEntry({ kind: 'info', text: `"${targetName}" is already active.` });
            return;
          }
          const switched = onOpenWorkspaceFile(targetName);
          if (switched) {
            appendEntry({ kind: 'info', text: `Opened "${targetName}" in editor.` });
          } else {
            appendEntry({
              kind: 'stderr',
              text: `File "${targetName}" not found in saved workspace.`,
            });
          }
          return;
        }

        case 'touch': {
          if (!rest) {
            appendEntry({ kind: 'stderr', text: 'Usage: touch <filename>' });
            return;
          }
          const targetName = stripMatchingQuotes(rest);
          onCreateWorkspaceFile(targetName);
          appendEntry({ kind: 'info', text: `Created "${targetName}" in editor.` });
          return;
        }

        case 'format':
          onFormatActiveFile();
          appendEntry({
            kind: 'info',
            text: `Formatted "${activeFileName || 'untitled'}".`,
          });
          return;

        case 'theme': {
          const next = rest.toLowerCase();
          if (next === 'light' || next === 'dark' || next === 'auto') {
            onSetTheme(next);
            appendEntry({ kind: 'info', text: `Notepad theme set to ${next}.` });
          } else {
            appendEntry({
              kind: 'stderr',
              text: 'Usage: theme <light | dark | auto>',
            });
          }
          return;
        }

        case 'calc': {
          if (!rest) {
            appendEntry({ kind: 'stderr', text: 'Usage: calc <expression>' });
            return;
          }
          const expr = `with (Math) { return (${rest}); }`;
          await runCodeAndLog(expr, 'javascript', 'calc.js', false);
          return;
        }

        case 'run': {
          if (!rest) {
            await runCodeAndLog(activeContent, activeLanguage, activeFileName, false);
            return;
          }
          const target = resolveWorkspaceFile(rest);
          if (!target) {
            appendEntry({
              kind: 'stderr',
              text: `run: "${stripMatchingQuotes(rest)}" not found in workspace.`,
            });
            return;
          }
          await runCodeAndLog(target.content, target.language, target.fileName, false);
          return;
        }

        case 'python':
        case 'py': {
          if (!rest) {
            setReplMode('python');
            appendEntry({
              kind: 'info',
              text: `Entered Python 3 REPL · Type "run" to execute "${activeFileName || 'untitled'}", or "exit" for shell.`,
            });
            return;
          }
          if (rest.startsWith('-c ')) {
            const inline = stripMatchingQuotes(rest.slice(3));
            await runCodeAndLog(inline, 'python', 'inline.py', true);
            return;
          }
          const resolved = resolveWorkspaceFile(rest);
          if (resolved) {
            await runCodeAndLog(resolved.content, 'python', resolved.fileName, false);
            return;
          }
          // Treat as inline python statement/expression
          await runCodeAndLog(rest, 'python', 'inline.py', true);
          return;
        }

        case 'node':
        case 'js': {
          if (!rest) {
            setReplMode('js');
            appendEntry({
              kind: 'info',
              text: `Entered Node / JS REPL · Type "run" to execute "${activeFileName || 'untitled'}", or ".exit" for shell.`,
            });
            return;
          }
          if (rest.startsWith('-e ')) {
            const inline = stripMatchingQuotes(rest.slice(3));
            await runCodeAndLog(inline, 'javascript', 'inline.js', true);
            return;
          }
          const resolved = resolveWorkspaceFile(rest);
          if (resolved) {
            await runCodeAndLog(resolved.content, 'javascript', resolved.fileName, false);
            return;
          }
          await runCodeAndLog(rest, 'javascript', 'inline.js', true);
          return;
        }

        case 'ts': {
          if (!rest) {
            setReplMode('ts');
            appendEntry({
              kind: 'info',
              text: `Entered TypeScript REPL · Type "run" to execute "${activeFileName || 'untitled'}", or ".exit" for shell.`,
            });
            return;
          }
          if (rest.startsWith('-e ')) {
            const inline = stripMatchingQuotes(rest.slice(3));
            await runCodeAndLog(inline, 'typescript', 'inline.ts', true);
            return;
          }
          const resolved = resolveWorkspaceFile(rest);
          if (resolved) {
            await runCodeAndLog(resolved.content, 'typescript', resolved.fileName, false);
            return;
          }
          await runCodeAndLog(rest, 'typescript', 'inline.ts', true);
          return;
        }

        default: {
          appendEntry({
            kind: 'stderr',
            text: `Unknown command: "${cmd}". Type "help" to see supported commands.`,
          });
        }
      }
    },
    [
      activeContent,
      activeFileName,
      activeLanguage,
      appendEntry,
      history,
      onCreateWorkspaceFile,
      onFormatActiveFile,
      onOpenWorkspaceFile,
      onSetTheme,
      replMode,
      resolveWorkspaceFile,
      runCodeAndLog,
      workspaceFiles,
    ]
  );

  const handleHistoryStep = (dir: 'up' | 'down') => {
    if (history.length === 0) return;
    if (dir === 'up') {
      const nextIdx =
        historyIdx === -1 ? history.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInputVal(history[nextIdx] ?? '');
    } else {
      if (historyIdx === -1) return;
      if (historyIdx >= history.length - 1) {
        setHistoryIdx(-1);
        setInputVal('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInputVal(history[nextIdx] ?? '');
      }
    }
  };

  const handleAutocomplete = () => {
    const trimmed = inputVal.trimStart();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    if (parts.length === 1) {
      const match = SHELL_COMMANDS.find((c) => c.startsWith(parts[0].toLowerCase()));
      if (match) setInputVal(`${match} `);
      return;
    }
    const last = parts[parts.length - 1];
    const allNames = [
      activeFileName,
      ...workspaceFiles.map((f) => f.fileName),
    ].filter(Boolean);
    const fileMatch = allNames.find((name) =>
      name.toLowerCase().startsWith(last.toLowerCase())
    );
    if (fileMatch) {
      parts[parts.length - 1] = fileMatch;
      setInputVal(parts.join(' '));
    }
  };

  const handleCopyTerminalLog = async () => {
    const dump = entries
      .filter((e) => e.kind !== 'html')
      .map((e) => (e.kind === 'cmd' ? `${e.prompt ?? ''} ${e.text}` : e.text))
      .join('\n');
    try {
      await navigator.clipboard.writeText(dump);
      setCopiedLog(true);
      setTimeout(() => setCopiedLog(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!isOpen) return null;

  const surface = isEditorDark
    ? {
        root: 'border-zinc-800 bg-[#14171d] text-zinc-200',
        header: 'border-zinc-800/90 bg-[#1b1f27]',
        headerBtn:
          'border-zinc-700/70 bg-zinc-800/70 text-zinc-300 hover:text-white hover:border-emerald-500/50',
        chip: 'border-zinc-800 bg-zinc-900/90 text-zinc-300 hover:border-emerald-500/60 hover:text-emerald-300',
        inputBar: 'border-zinc-800/90 bg-[#181c23]',
        inputText: 'text-zinc-100 placeholder:text-zinc-500',
        stderr: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
        info: 'text-cyan-300',
        ret: 'text-emerald-300',
      }
    : {
        root: 'border-slate-200 bg-slate-50 text-slate-800',
        header: 'border-slate-200 bg-slate-100/90',
        headerBtn:
          'border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-emerald-400',
        chip: 'border-slate-200 bg-white text-slate-700 hover:border-emerald-500/60 hover:text-emerald-700',
        inputBar: 'border-slate-200 bg-white',
        inputText: 'text-slate-900 placeholder:text-slate-400',
        stderr: 'text-rose-700 bg-rose-50 border-rose-200',
        info: 'text-sky-700',
        ret: 'text-emerald-700',
      };

  const heightClass = isFullscreen
    ? expanded
      ? 'h-[52vh]'
      : 'h-[34vh] min-h-[220px]'
    : expanded
      ? 'h-[400px]'
      : 'h-[260px] sm:h-[280px]';

  return (
    <div
      className={`border-t flex flex-col shrink-0 transition-all duration-200 ${surface.root} ${heightClass}`}
    >
      {/* Terminal Header */}
      <div
        className={`flex items-center justify-between gap-2 px-3 py-1.5 border-b ${surface.header}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="text-xs font-semibold tracking-tight">Terminal</span>
          <span className="rounded-md bg-emerald-500/15 text-emerald-500 px-1.5 py-0.5 text-[10px] font-mono font-semibold">
            {replMode === 'shell' ? 'Shell' : replMode.toUpperCase()}
          </span>
          {isRunning && (
            <span className="text-[10px] font-medium text-amber-500 animate-pulse">
              Running...
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isRunning ? (
            <button
              type="button"
              onClick={handleStopExecution}
              title="Stop execution (Ctrl+C)"
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-500 px-2 text-[11px] font-semibold text-white cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunActiveEditorFile}
              title={`Run ${activeFileName || 'active file'} (Ctrl+Enter)`}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2 text-[11px] font-semibold text-white cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span className="max-w-28 truncate">
                Run {activeFileName || 'file'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyTerminalLog()}
            title="Copy terminal output"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${surface.headerBtn}`}
          >
            {copiedLog ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            title={expanded ? 'Compact terminal height' : 'Expand terminal height'}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${surface.headerBtn}`}
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setEntries([])}
            title="Clear terminal (Ctrl+L)"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${surface.headerBtn}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Close terminal (Ctrl+`)"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${surface.headerBtn}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Output Buffer */}
      <div
        onClick={() => {
          const sel = window.getSelection()?.toString();
          if (!sel) inputRef.current?.focus();
        }}
        className="flex-1 overflow-y-auto px-3 py-2 font-mono text-xs leading-relaxed space-y-1 cursor-text"
      >
        {entries.map((entry) => {
          if (entry.kind === 'cmd') {
            return (
              <div key={entry.id} className="flex items-start gap-2 pt-0.5">
                <span className="text-emerald-500 font-semibold shrink-0 select-none">
                  {entry.prompt}
                </span>
                <span className="whitespace-pre-wrap break-all font-medium">
                  {entry.text}
                </span>
              </div>
            );
          }

          if (entry.kind === 'stderr') {
            return (
              <pre
                key={entry.id}
                className={`rounded-lg border px-2.5 py-1.5 whitespace-pre-wrap wrap-break-word text-[11.5px] font-mono ${surface.stderr}`}
              >
                {entry.text}
              </pre>
            );
          }

          if (entry.kind === 'info') {
            return (
              <div
                key={entry.id}
                className={`whitespace-pre-wrap wrap-break-word text-[11.5px] ${surface.info}`}
              >
                {entry.text}
              </div>
            );
          }

          if (entry.kind === 'return') {
            return (
              <div
                key={entry.id}
                className={`whitespace-pre-wrap wrap-break-word pl-2 ${surface.ret}`}
              >
                ← {entry.text}
              </div>
            );
          }

          if (entry.kind === 'html') {
            return (
              <div
                key={entry.id}
                className="my-1.5 rounded-xl border border-emerald-500/30 bg-white overflow-hidden"
              >
                <div className="bg-slate-100 text-slate-600 px-2.5 py-1 text-[10px] font-sans font-semibold border-b border-slate-200">
                  HTML Live Output (Sandboxed)
                </div>
                <iframe
                  title={`HTML Preview ${entry.id}`}
                  sandbox="allow-scripts"
                  srcDoc={entry.text}
                  className="w-full h-44 bg-white"
                />
              </div>
            );
          }

          return (
            <pre
              key={entry.id}
              className="whitespace-pre-wrap wrap-break-word font-mono text-xs"
            >
              {entry.text}
            </pre>
          );
        })}
        <div ref={outputEndRef} />
      </div>

      {/* Quick Mobile/Touch Action Chips + Prompt Input */}
      <div className={`border-t ${surface.inputBar}`}>
        <div className="flex items-center gap-1.5 overflow-x-auto px-2.5 pt-1.5 pb-1 no-scrollbar">
          <button
            type="button"
            onClick={handleRunActiveEditorFile}
            title={`Run ${activeFileName || 'active file'}`}
            className="shrink-0 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 px-2 py-0.5 text-[10.5px] font-mono font-semibold cursor-pointer hover:bg-emerald-500/25 transition inline-flex items-center gap-1"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
            <span>run {activeFileName || 'file'}</span>
          </button>

          {(
            [
              { label: 'py repl', cmd: 'python' },
              { label: 'node repl', cmd: 'node' },
              { label: 'ts repl', cmd: 'ts' },
              { label: 'ls', cmd: 'ls' },
              { label: 'clear', cmd: 'clear' },
              { label: 'help', cmd: 'help' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                if (chip.cmd === 'clear') {
                  setEntries([]);
                  return;
                }
                if (
                  replMode !== 'shell' &&
                  (chip.cmd === 'python' || chip.cmd === 'node' || chip.cmd === 'ts')
                ) {
                  setReplMode(
                    chip.cmd === 'python'
                      ? 'python'
                      : chip.cmd === 'ts'
                        ? 'ts'
                        : 'js'
                  );
                  return;
                }
                void executeTerminalLine(chip.cmd);
              }}
              className={`shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] font-mono font-semibold cursor-pointer transition ${surface.chip}`}
            >
              {chip.label}
            </button>
          ))}

          {replMode !== 'shell' && (
            <button
              type="button"
              onClick={() => {
                setReplMode('shell');
                appendEntry({ kind: 'info', text: 'Exited REPL to shell.' });
              }}
              className="shrink-0 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-500 px-2 py-0.5 text-[10.5px] font-mono font-semibold cursor-pointer"
            >
              exit repl
            </button>
          )}

          <div className="ml-auto flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleAutocomplete}
              title="Autocomplete (Tab)"
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-semibold cursor-pointer ${surface.chip}`}
            >
              Tab
            </button>
            <button
              type="button"
              onClick={() => handleHistoryStep('up')}
              title="Previous command"
              aria-label="Previous command"
              className={`rounded-md border p-1 cursor-pointer ${surface.chip}`}
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleHistoryStep('down')}
              title="Next command"
              aria-label="Next command"
              className={`rounded-md border p-1 cursor-pointer ${surface.chip}`}
            >
              <ArrowDown className="w-3 h-3" />
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const line = inputVal;
            setInputVal('');
            void executeTerminalLine(line);
          }}
          className="flex items-center gap-2 px-3 py-2"
        >
          <span className="font-mono text-xs font-semibold text-emerald-500 shrink-0 select-none">
            {getPromptLabel(replMode)}
          </span>
          <input
            ref={inputRef}
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                handleHistoryStep('up');
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                handleHistoryStep('down');
              } else if (e.key === 'Tab') {
                e.preventDefault();
                handleAutocomplete();
              } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
                e.preventDefault();
                setEntries([]);
              } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
                if (isRunning) {
                  e.preventDefault();
                  handleStopExecution();
                }
              }
            }}
            placeholder={
              replMode === 'shell'
                ? 'Type a command (run, python, node, ts, calc, help)...'
                : `Enter ${replMode.toUpperCase()} expression or "exit"...`
            }
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className={`flex-1 min-w-0 bg-transparent font-mono text-xs focus:outline-none ${surface.inputText}`}
          />
        </form>
      </div>
    </div>
  );
}
