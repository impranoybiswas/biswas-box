/**
 * 100% browser-based code execution & terminal runtime engine for Notepad:
 * - JavaScript / JSX via isolated Blob Web Worker with timeout & Stop support
 * - TypeScript / TSX via lazy-loaded official TS compiler (+ offline type-stripper fallback)
 * - Python 3 via lazy-loaded Pyodide WebAssembly with virtual FS sync & input() support
 */

import type { NotepadLanguage } from '@/utils/codeFormatter';

export interface VirtualWorkspaceFile {
  fileName: string;
  language: NotepadLanguage;
  content: string;
}

export interface RunnerOutputLine {
  stream: 'stdout' | 'stderr' | 'info' | 'return';
  text: string;
}

export interface CodeRunResult {
  ok: boolean;
  durationMs: number;
  outputs: RunnerOutputLine[];
  htmlPreview?: string;
}

export interface RunningHandle {
  cancel: () => void;
  promise: Promise<CodeRunResult>;
}

const EXECUTION_TIMEOUT_MS = 8000;
const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.4/full/';
const TS_CDN_URL = 'https://cdn.jsdelivr.net/npm/typescript@5.8.2/lib/typescript.js';

interface WindowWithRuntimes extends Window {
  loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideInstance>;
  ts?: {
    transpileModule: (
      input: string,
      opts: { compilerOptions: Record<string, unknown> }
    ) => { outputText: string };
  };
}

interface PyodideInstance {
  FS: {
    writeFile: (path: string, data: string, opts?: { encoding?: string }) => void;
  };
  setStdout: (opts: { batched: (line: string) => void }) => void;
  setStderr: (opts: { batched: (line: string) => void }) => void;
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (name: string, val: unknown) => void;
  };
}

// ---------- Script Loader Helper ----------

const loadedScripts = new Map<string, Promise<void>>();

function loadExternalScript(src: string, timeoutMs = 15000): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Browser runtime required.'));
  }
  const existing = loadedScripts.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;

    const timer = setTimeout(() => {
      loadedScripts.delete(src);
      script.remove();
      reject(new Error(`Timed out loading runtime from ${src}`));
    }, timeoutMs);

    script.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      loadedScripts.delete(src);
      script.remove();
      reject(new Error(`Network error loading runtime from ${src}`));
    };

    document.head.appendChild(script);
  });

  loadedScripts.set(src, promise);
  return promise;
}

// ---------- Offline TypeScript Stripper Fallback + Official TS Loader ----------

function stripTypeScriptFallback(source: string): string {
  // Remove multi-line interface / type declaration blocks cleanly at top level
  let out = source
    .replace(/^\s*(?:export\s+)?interface\s+[A-Za-z_$][\w$]*(?:<[^>{}]*>)?(?:\s+extends\s+[^{}]+)?\s*\{[\s\S]*?^\}/gm, '')
    .replace(/^\s*(?:export\s+)?type\s+[A-Za-z_$][\w$]*(?:<[^=;\n]*>)?\s*=\s*[^;]+;/gm, '')
    .replace(/^\s*import\s+type\s+[\s\S]*?from\s+['"][^'"]+['"];?/gm, '');

  // Strip simple parameter/variable/return type annotations outside strings where practical
  out = out
    .replace(/\b(const|let|var)\s+([A-Za-z_$][\w$]*)\s*:\s*[A-Za-z_$][\w$<>\[\]|&\s.,?]*(\s*=)/g, '$1 $2$3')
    .replace(/(\b[A-Za-z_$][\w$]*)\??\s*:\s*(?:string|number|boolean|any|unknown|void|never|object|Record<[^>\n]+>|Array<[^>\n]+>|[A-Z][\w$]*(?:\[\])?)(?=\s*[,)=])/g, '$1')
    .replace(/\)\s*:\s*(?:string|number|boolean|any|unknown|void|never|object|Promise<[^>\n]+>|[A-Z][\w$]*(?:\[\])?)\s*(?=\{|=>)/g, ') ')
    .replace(/\s+as\s+(?:const|[A-Za-z_$][\w$<>\[\]|&\s]*)/g, '')
    .replace(/\s+satisfies\s+[A-Za-z_$][\w$<>\[\]|&\s]*/g, '');

  return out;
}

async function transpileJsOrTs(
  code: string,
  language: 'javascript' | 'typescript' | 'jsx' | 'tsx'
): Promise<{ jsCode: string; usedOfflineFallback?: boolean }> {
  if (language === 'javascript') {
    return { jsCode: code };
  }

  const win = window as WindowWithRuntimes;
  try {
    if (!win.ts) {
      await loadExternalScript(TS_CDN_URL, 6000);
    }
    if (win.ts) {
      const result = win.ts.transpileModule(code, {
        compilerOptions: {
          target: 99, // ESNext
          module: 1, // CommonJS / simple wrapper friendly
          jsx: language === 'jsx' || language === 'tsx' ? 2 : 0, // React emit
          esModuleInterop: true,
          allowJs: true,
        },
      });
      return { jsCode: result.outputText };
    }
  } catch {
    // Fall back gracefully offline
  }

  if (language === 'typescript') {
    return {
      jsCode: stripTypeScriptFallback(code),
      usedOfflineFallback: true,
    };
  }

  return {
    jsCode: stripTypeScriptFallback(code),
    usedOfflineFallback: true,
  };
}

// ---------- Persistent Sandboxed Web Worker for JS / TS ----------

const WORKER_SCRIPT = `
function formatArg(val, depth) {
  if (depth === undefined) depth = 0;
  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  if (typeof val === 'string') return depth === 0 ? val : JSON.stringify(val);
  if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'bigint') {
    return String(val);
  }
  if (typeof val === 'symbol') return val.toString();
  if (typeof val === 'function') return '[Function: ' + (val.name || 'anonymous') + ']';
  if (val instanceof Error) return val.name + ': ' + val.message;
  if (depth > 3) return '[Object]';
  try {
    if (Array.isArray(val)) {
      return '[ ' + val.map(function(v) { return formatArg(v, depth + 1); }).join(', ') + ' ]';
    }
    var keys = Object.keys(val);
    if (keys.length === 0) return '{}';
    var pairs = keys.slice(0, 30).map(function(k) {
      return k + ': ' + formatArg(val[k], depth + 1);
    });
    if (keys.length > 30) pairs.push('...');
    return '{ ' + pairs.join(', ') + ' }';
  } catch (e) {
    return String(val);
  }
}

var timers = {};
var virtualFiles = {};

self.onmessage = async function(event) {
  var msg = event.data || {};
  if (msg.type !== 'exec') return;

  var runId = msg.runId;
  virtualFiles = msg.files || {};

  var postOut = function(stream, args) {
    var line = Array.prototype.map.call(args, function(a) { return formatArg(a, 0); }).join(' ');
    self.postMessage({ type: 'output', runId: runId, stream: stream, text: line });
  };

  var scopedConsole = {
    log: function() { postOut('stdout', arguments); },
    info: function() { postOut('stdout', arguments); },
    debug: function() { postOut('stdout', arguments); },
    warn: function() { postOut('stderr', arguments); },
    error: function() { postOut('stderr', arguments); },
    dir: function(obj) { postOut('stdout', [obj]); },
    table: function(data) {
      try {
        postOut('stdout', [JSON.stringify(data, null, 2)]);
      } catch (e) {
        postOut('stdout', [data]);
      }
    },
    time: function(label) {
      timers[label || 'default'] = performance.now();
    },
    timeEnd: function(label) {
      var key = label || 'default';
      var start = timers[key];
      if (start !== undefined) {
        var elapsed = (performance.now() - start).toFixed(2);
        delete timers[key];
        postOut('info', [key + ': ' + elapsed + 'ms']);
      }
    },
    clear: function() {
      self.postMessage({ type: 'clear', runId: runId });
    }
  };

  var readFile = function(name) {
    if (Object.prototype.hasOwnProperty.call(virtualFiles, name)) {
      return virtualFiles[name];
    }
    throw new Error('File not found in workspace: ' + name);
  };

  var listFiles = function() {
    return Object.keys(virtualFiles);
  };

  // Expose helpers in worker global scope for REPL persistence
  self.console = scopedConsole;
  self.readFile = readFile;
  self.listFiles = listFiles;
  self.exports = {};
  self.module = { exports: self.exports };

  var startMs = performance.now();
  try {
    var AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
    if (msg.isRepl) {
      // REPL mode: try evaluating expression cleanly in global scope or statements
      var code = String(msg.code || '').trim();
      var res;
      try {
        res = (0, eval)('(' + code + ')');
      } catch (syntaxErr) {
        // Rewrite top-level const/let into global assignments for stateful REPL convenience
        var replCode = code
          .replace(/^\\s*(?:const|let)\\s+([A-Za-z_$][\\w$]*)\\s*=/gm, 'globalThis.$1 =')
          .replace(/^\\s*function\\s+([A-Za-z_$][\\w$]*)\\s*\\(/gm, 'globalThis.$1 = function $1(');
        res = (0, eval)(replCode);
      }
      if (res && typeof res.then === 'function') {
        res = await res;
      }
      if (res !== undefined) {
        self.postMessage({
          type: 'output',
          runId: runId,
          stream: 'return',
          text: formatArg(res, 1)
        });
      }
    } else {
      var fn = new AsyncFunction(
        'console',
        'readFile',
        'listFiles',
        'exports',
        'module',
        String(msg.code || '')
      );
      var outVal = await fn(scopedConsole, readFile, listFiles, self.exports, self.module);
      if (outVal !== undefined) {
        self.postMessage({
          type: 'output',
          runId: runId,
          stream: 'return',
          text: formatArg(outVal, 1)
        });
      }
    }
    self.postMessage({
      type: 'done',
      runId: runId,
      ok: true,
      durationMs: Math.round(performance.now() - startMs)
    });
  } catch (err) {
    var errText = err instanceof Error ? (err.stack || (err.name + ': ' + err.message)) : String(err);
    self.postMessage({
      type: 'output',
      runId: runId,
      stream: 'stderr',
      text: errText
    });
    self.postMessage({
      type: 'done',
      runId: runId,
      ok: false,
      durationMs: Math.round(performance.now() - startMs)
    });
  }
};
`;

let activeWorker: Worker | null = null;
let activeWorkerUrl: string | null = null;
let runSeq = 0;

function getOrCreateWorker(): Worker {
  if (activeWorker) return activeWorker;
  const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
  activeWorkerUrl = URL.createObjectURL(blob);
  activeWorker = new Worker(activeWorkerUrl);
  return activeWorker;
}

export function terminateJsWorker() {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
  if (activeWorkerUrl) {
    URL.revokeObjectURL(activeWorkerUrl);
    activeWorkerUrl = null;
  }
}

function runInWorker(
  jsCode: string,
  filesMap: Record<string, string>,
  isRepl: boolean,
  onStream?: (line: RunnerOutputLine) => void,
  onClear?: () => void
): RunningHandle {
  const runId = ++runSeq;
  let settled = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const outputs: RunnerOutputLine[] = [];

  let cancelFn = () => {};

  const promise = new Promise<CodeRunResult>((resolve) => {
    let worker: Worker;
    try {
      worker = getOrCreateWorker();
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Unable to start Web Worker.';
      resolve({
        ok: false,
        durationMs: 0,
        outputs: [{ stream: 'stderr', text }],
      });
      return;
    }

    const cleanup = () => {
      if (timeoutId) clearTimeout(timeoutId);
      worker.removeEventListener('message', handleMsg);
      worker.removeEventListener('error', handleErr);
    };

    const handleMsg = (ev: MessageEvent) => {
      const data = ev.data as {
        type?: string;
        runId?: number;
        stream?: RunnerOutputLine['stream'];
        text?: string;
        ok?: boolean;
        durationMs?: number;
      };
      if (data.runId !== runId || settled) return;

      if (data.type === 'clear') {
        onClear?.();
        return;
      }

      if (data.type === 'output' && data.stream && typeof data.text === 'string') {
        const line: RunnerOutputLine = { stream: data.stream, text: data.text };
        outputs.push(line);
        onStream?.(line);
        return;
      }

      if (data.type === 'done') {
        settled = true;
        cleanup();
        resolve({
          ok: Boolean(data.ok),
          durationMs: data.durationMs ?? 0,
          outputs,
        });
      }
    };

    const handleErr = (ev: ErrorEvent) => {
      if (settled) return;
      settled = true;
      cleanup();
      terminateJsWorker();
      const errLine: RunnerOutputLine = {
        stream: 'stderr',
        text: ev.message || 'Runtime worker error.',
      };
      outputs.push(errLine);
      onStream?.(errLine);
      resolve({ ok: false, durationMs: 0, outputs });
    };

    cancelFn = () => {
      if (settled) return;
      settled = true;
      cleanup();
      terminateJsWorker();
      const stopLine: RunnerOutputLine = {
        stream: 'info',
        text: '[Execution stopped by user]',
      };
      outputs.push(stopLine);
      onStream?.(stopLine);
      resolve({ ok: false, durationMs: 0, outputs });
    };

    timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      terminateJsWorker();
      const timeoutLine: RunnerOutputLine = {
        stream: 'stderr',
        text: `Execution timed out after ${EXECUTION_TIMEOUT_MS / 1000}s (stopped to prevent infinite loop).`,
      };
      outputs.push(timeoutLine);
      onStream?.(timeoutLine);
      resolve({ ok: false, durationMs: EXECUTION_TIMEOUT_MS, outputs });
    }, EXECUTION_TIMEOUT_MS);

    worker.addEventListener('message', handleMsg);
    worker.addEventListener('error', handleErr);
    worker.postMessage({
      type: 'exec',
      runId,
      code: jsCode,
      files: filesMap,
      isRepl,
    });
  });

  return { cancel: cancelFn, promise };
}

// ---------- Pyodide Python WebAssembly Runtime ----------

let pyodideInstance: PyodideInstance | null = null;
let pyodidePromise: Promise<PyodideInstance> | null = null;
let pyStdoutCallback: ((line: string) => void) | null = null;
let pyStderrCallback: ((line: string) => void) | null = null;

export function isPyodideLoaded(): boolean {
  return Boolean(pyodideInstance);
}

async function getPyodide(onStatus?: (msg: string) => void): Promise<PyodideInstance> {
  if (pyodideInstance) return pyodideInstance;
  if (pyodidePromise) return pyodidePromise;

  pyodidePromise = (async () => {
    onStatus?.('Loading Python 3 WebAssembly runtime (cached after first load)...');
    await loadExternalScript(`${PYODIDE_BASE_URL}pyodide.js`, 30000);
    const win = window as WindowWithRuntimes;
    if (!win.loadPyodide) {
      throw new Error('Pyodide runtime failed to initialize.');
    }
    const py = await win.loadPyodide({ indexURL: PYODIDE_BASE_URL });
    py.setStdout({
      batched: (text) => {
        pyStdoutCallback?.(text);
      },
    });
    py.setStderr({
      batched: (text) => {
        pyStderrCallback?.(text);
      },
    });

    // Hook Python input() nicely to browser prompt
    py.globals.set('__biswas_prompt', (promptText: string) => {
      const val = window.prompt(promptText || 'Python input():');
      return val ?? '';
    });
    await py.runPythonAsync(`
import builtins
def _browser_input(prompt=""):
    return __biswas_prompt(str(prompt))
builtins.input = _browser_input
`);

    pyodideInstance = py;
    return py;
  })();

  try {
    return await pyodidePromise;
  } catch (err) {
    pyodidePromise = null;
    throw err;
  }
}

async function runPythonInternal(
  code: string,
  filesMap: Record<string, string>,
  isRepl: boolean,
  onStream?: (line: RunnerOutputLine) => void
): Promise<CodeRunResult> {
  const startMs = performance.now();
  const outputs: RunnerOutputLine[] = [];

  try {
    const py = await getPyodide((statusMsg) => {
      const infoLine: RunnerOutputLine = { stream: 'info', text: statusMsg };
      outputs.push(infoLine);
      onStream?.(infoLine);
    });

    // Sync virtual workspace files into Pyodide FS
    for (const [name, fileText] of Object.entries(filesMap)) {
      const safeName = name.replace(/^\/+/, '');
      if (safeName && !safeName.includes('/')) {
        try {
          py.FS.writeFile(safeName, fileText, { encoding: 'utf8' });
        } catch {
          // Ignore invalid filename writes
        }
      }
    }

    pyStdoutCallback = (line) => {
      const out: RunnerOutputLine = { stream: 'stdout', text: line };
      outputs.push(out);
      onStream?.(out);
    };
    pyStderrCallback = (line) => {
      const out: RunnerOutputLine = { stream: 'stderr', text: line };
      outputs.push(out);
      onStream?.(out);
    };

    const execStart = performance.now();
    const result = await py.runPythonAsync(code);

    if (isRepl && result !== undefined && result !== null) {
      const repr = String(result);
      if (repr && repr !== 'None') {
        const retLine: RunnerOutputLine = { stream: 'return', text: repr };
        outputs.push(retLine);
        onStream?.(retLine);
      }
    }

    return {
      ok: true,
      durationMs: Math.round(performance.now() - (pyodideInstance ? execStart : startMs)),
      outputs,
    };
  } catch (err) {
    const errText = err instanceof Error ? err.message : String(err);
    const errLine: RunnerOutputLine = { stream: 'stderr', text: errText };
    outputs.push(errLine);
    onStream?.(errLine);
    return {
      ok: false,
      durationMs: Math.round(performance.now() - startMs),
      outputs,
    };
  } finally {
    pyStdoutCallback = null;
    pyStderrCallback = null;
  }
}

// ---------- Public Execution API ----------

export function buildFilesMap(files: VirtualWorkspaceFile[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const f of files) {
    if (f.fileName.trim()) {
      map[f.fileName.trim()] = f.content;
    }
  }
  return map;
}

export function executeNotepadCode(options: {
  code: string;
  language: NotepadLanguage;
  fileName: string;
  workspaceFiles: VirtualWorkspaceFile[];
  isRepl?: boolean;
  onStream?: (line: RunnerOutputLine) => void;
  onClear?: () => void;
}): RunningHandle {
  const {
    code,
    language,
    fileName,
    workspaceFiles,
    isRepl = false,
    onStream,
    onClear,
  } = options;

  const filesMap = buildFilesMap(workspaceFiles);
  const startMs = performance.now();

  if (language === 'python') {
    let cancelled = false;
    const promise = runPythonInternal(code, filesMap, isRepl, (line) => {
      if (!cancelled) onStream?.(line);
    });
    return {
      cancel: () => {
        cancelled = true;
      },
      promise,
    };
  }

  if (
    language === 'javascript' ||
    language === 'typescript' ||
    language === 'jsx' ||
    language === 'tsx'
  ) {
    let innerHandle: RunningHandle | null = null;
    let cancelledBeforeStart = false;

    const promise = (async (): Promise<CodeRunResult> => {
      try {
        const { jsCode, usedOfflineFallback } = await transpileJsOrTs(
          code,
          language
        );
        if (usedOfflineFallback && (language === 'typescript' || language === 'tsx')) {
          const note: RunnerOutputLine = {
            stream: 'info',
            text: '[Offline TS stripper active — basic types stripped]',
          };
          onStream?.(note);
        }
        if (cancelledBeforeStart) {
          return {
            ok: false,
            durationMs: 0,
            outputs: [{ stream: 'info', text: '[Execution cancelled]' }],
          };
        }
        innerHandle = runInWorker(jsCode, filesMap, isRepl, onStream, onClear);
        return await innerHandle.promise;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Transpile error.';
        const errLine: RunnerOutputLine = { stream: 'stderr', text: msg };
        onStream?.(errLine);
        return {
          ok: false,
          durationMs: Math.round(performance.now() - startMs),
          outputs: [errLine],
        };
      }
    })();

    return {
      cancel: () => {
        cancelledBeforeStart = true;
        innerHandle?.cancel();
      },
      promise,
    };
  }

  if (language === 'json') {
    const outputs: RunnerOutputLine[] = [];
    try {
      const parsed = JSON.parse(code);
      const summary = Array.isArray(parsed)
        ? `Valid JSON array (${parsed.length} items)`
        : parsed !== null && typeof parsed === 'object'
          ? `Valid JSON object (${Object.keys(parsed).length} keys)`
          : `Valid JSON value (${typeof parsed})`;
      const line: RunnerOutputLine = { stream: 'stdout', text: summary };
      outputs.push(line);
      onStream?.(line);
      return {
        cancel: () => {},
        promise: Promise.resolve({
          ok: true,
          durationMs: Math.round(performance.now() - startMs),
          outputs,
        }),
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      const line: RunnerOutputLine = { stream: 'stderr', text: msg };
      outputs.push(line);
      onStream?.(line);
      return {
        cancel: () => {},
        promise: Promise.resolve({
          ok: false,
          durationMs: Math.round(performance.now() - startMs),
          outputs,
        }),
      };
    }
  }

  if (language === 'html') {
    const info: RunnerOutputLine = {
      stream: 'info',
      text: `Rendered HTML preview for "${fileName}" below.`,
    };
    onStream?.(info);
    return {
      cancel: () => {},
      promise: Promise.resolve({
        ok: true,
        durationMs: Math.round(performance.now() - startMs),
        outputs: [info],
        htmlPreview: code,
      }),
    };
  }

  // Fallback inspection for markdown / css / xml / sql / plaintext
  const linesCount = code ? code.split('\n').length : 0;
  const info: RunnerOutputLine = {
    stream: 'info',
    text: `"${fileName}" (${language}) has ${linesCount} line(s) and ${code.length} characters. Direct execution supports Python (.py), JS (.js/.jsx), TS (.ts/.tsx), HTML preview & JSON validation.`,
  };
  onStream?.(info);
  return {
    cancel: () => {},
    promise: Promise.resolve({
      ok: true,
      durationMs: 0,
      outputs: [info],
    }),
  };
}
