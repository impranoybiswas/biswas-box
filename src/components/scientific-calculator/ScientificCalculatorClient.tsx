'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Delete,
  Grid3X3,
  History,
  Layers,
  Maximize2,
  Minimize2,
  MoveUpRight,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  type AngleUnit,
  type CalculatorMode,
  DEFAULT_MEMORY_VARIABLES,
  evaluateScientificExpression,
  formatDms,
  formatNumberDisplay,
  type MemoryVariables,
  type MemoryVarName,
  type NumberDisplayMode,
  SCIENTIFIC_CONSTANTS,
  toSymbolicOrFraction,
} from '@/utils/scientificCalculator';
import {
  BaseNModePanel,
  ComplexModePanel,
  EquationModePanel,
  MatrixModePanel,
  StatsModePanel,
  TableModePanel,
  VectorModePanel,
} from '@/components/scientific-calculator/ClassWizModePanels';
import { TabQuerySync } from '@/components/ui/TabQuerySync';
import { useLocalStorageState } from '@/hooks/useClientStorage';
import { ToolCard, ToolPageContainer, ToolPageHeader } from '@/components/ui/ToolUI';

interface HistoryItem {
  id: string;
  expr: string;
  rawResult: number;
  displayResult: string;
  angleUnit: AngleUnit;
}

const CALC_MODES: Array<{
  id: CalculatorMode;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'calc', label: '1: Calculate', shortLabel: 'Calc', icon: Calculator },
  { id: 'complex', label: '2: Complex', shortLabel: 'Complex', icon: Sparkles },
  { id: 'basen', label: '3: Base-N', shortLabel: 'Base-N', icon: Layers },
  { id: 'matrix', label: '4: Matrix', shortLabel: 'Matrix', icon: Grid3X3 },
  { id: 'vector', label: '5: Vector', shortLabel: 'Vector', icon: MoveUpRight },
  { id: 'equation', label: '6: Equation', shortLabel: 'Eqn', icon: Sigma },
  { id: 'stats', label: '7: Statistics', shortLabel: 'Stats', icon: SlidersHorizontal },
  { id: 'table', label: '8: Table', shortLabel: 'Table', icon: Table2 },
];

const CALC_MODE_VALUES: readonly CalculatorMode[] = [
  'calc',
  'complex',
  'basen',
  'matrix',
  'vector',
  'equation',
  'stats',
  'table',
];

const MEMORY_KEYS: MemoryVarName[] = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'M'];

type SciKeyId =
  | 'inv'
  | 'int'
  | 'sqrt'
  | 'sq'
  | 'pow'
  | 'log'
  | 'ln'
  | 'neg'
  | 'dms'
  | 'hyp'
  | 'sin'
  | 'cos'
  | 'tan'
  | 'sto'
  | 'lp'
  | 'rp'
  | 'sd'
  | 'mplus';

interface SciKeyDef {
  id: SciKeyId;
  main: string;
  shift: string;
  hypMain?: string;
  hypShift?: string;
}

const SCI_KEY_DEFS: SciKeyDef[] = [
  { id: 'inv', main: 'x⁻¹', shift: 'x!' },
  { id: 'int', main: '∫dx', shift: 'd/dx' },
  { id: 'sqrt', main: '√□', shift: '∛□' },
  { id: 'sq', main: 'x²', shift: 'x³' },
  { id: 'pow', main: 'x^□', shift: 'ⁿ√' },
  { id: 'log', main: 'log', shift: '10ˣ' },
  { id: 'ln', main: 'ln', shift: 'eˣ' },
  { id: 'neg', main: '(−)', shift: 'abs' },
  { id: 'dms', main: '° ′ ″', shift: 'deg' },
  { id: 'hyp', main: 'hyp', shift: 'rad' },
  { id: 'sin', main: 'sin', shift: 'sin⁻¹', hypMain: 'sinh', hypShift: 'sinh⁻¹' },
  { id: 'cos', main: 'cos', shift: 'cos⁻¹', hypMain: 'cosh', hypShift: 'cosh⁻¹' },
  { id: 'tan', main: 'tan', shift: 'tan⁻¹', hypMain: 'tanh', hypShift: 'tanh⁻¹' },
  { id: 'sto', main: 'STO', shift: 'RCL' },
  { id: 'lp', main: '(', shift: 'Σ' },
  { id: 'rp', main: ')', shift: 'X' },
  { id: 'sd', main: 'S⇄D', shift: '%' },
  { id: 'mplus', main: 'M+', shift: 'M−' },
];

type NumKeyId =
  | '7'
  | '8'
  | '9'
  | 'DEL'
  | 'AC'
  | '4'
  | '5'
  | '6'
  | 'mul'
  | 'div'
  | '1'
  | '2'
  | '3'
  | 'add'
  | 'sub'
  | '0'
  | 'dot'
  | 'exp10'
  | 'ans'
  | 'eq';

interface NumKeyDef {
  id: NumKeyId;
  main: string;
  sub: string;
  variant: 'num' | 'op' | 'del' | 'ac' | 'eq';
}

const NUM_KEY_DEFS: NumKeyDef[] = [
  { id: '7', main: '7', sub: 'Ran#', variant: 'num' },
  { id: '8', main: '8', sub: 'gcd', variant: 'num' },
  { id: '9', main: '9', sub: 'lcm', variant: 'num' },
  { id: 'DEL', main: 'DEL', sub: 'INS', variant: 'del' },
  { id: 'AC', main: 'AC', sub: 'CLR', variant: 'ac' },
  { id: '4', main: '4', sub: 'A', variant: 'num' },
  { id: '5', main: '5', sub: 'B', variant: 'num' },
  { id: '6', main: '6', sub: 'C', variant: 'num' },
  { id: 'mul', main: '×', sub: 'nPr', variant: 'op' },
  { id: 'div', main: '÷', sub: 'nCr', variant: 'op' },
  { id: '1', main: '1', sub: 'D', variant: 'num' },
  { id: '2', main: '2', sub: 'E', variant: 'num' },
  { id: '3', main: '3', sub: 'F', variant: 'num' },
  { id: 'add', main: '+', sub: 'Pol', variant: 'op' },
  { id: 'sub', main: '−', sub: 'Rec', variant: 'op' },
  { id: '0', main: '0', sub: 'Y', variant: 'num' },
  { id: 'dot', main: '.', sub: 'RanInt', variant: 'num' },
  { id: 'exp10', main: '×10ˣ', sub: 'π', variant: 'num' },
  { id: 'ans', main: 'Ans', sub: 'e', variant: 'num' },
  { id: 'eq', main: '=', sub: '≈', variant: 'eq' },
];

export function ScientificCalculatorClient() {
  const [mode, setMode] = useState<CalculatorMode>('calc');
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('DEG');
  const [displayMode, setDisplayMode] = useState<NumberDisplayMode>('NORM');
  const [precisionDigits, setPrecisionDigits] = useState<number>(4);

  // fx-991EX modifier states
  const [shiftActive, setShiftActive] = useState(false);
  const [alphaActive, setAlphaActive] = useState(false);
  const [stoActive, setStoActive] = useState(false);
  const [hypActive, setHypActive] = useState(false);
  const [showDms, setShowDms] = useState(false);
  const [preferSymbolic, setPreferSymbolic] = useState(true);

  const [setupOpen, setSetupOpen] = useState(false);
  const [optnOpen, setOptnOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileInspectorTab, setMobileInspectorTab] = useState<'history' | 'memory' | 'constants'>('history');

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isFullscreen]);

  // Expression & Result state
  const [expression, setExpression] = useState('sin(30) + √(2)/2');
  const [lastResult, setLastResult] = useState<number>(1.20710678119);
  const [ans, setAns] = useState<number>(0);
  const [preAns, setPreAns] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);
  const [historyBrowseIdx, setHistoryBrowseIdx] = useState(-1);

  const [vars, setVars] = useLocalStorageState<MemoryVariables>(
    'biswas_box_scicalc_vars',
    DEFAULT_MEMORY_VARIABLES
  );
  const [history, setHistory] = useLocalStorageState<HistoryItem[]>(
    'biswas_box_scicalc_history',
    []
  );

  const inputRef = useRef<HTMLInputElement | null>(null);
  const evalSeqRef = useRef(0);

  const insertAtCursor = useCallback(
    (token: string, clearModifiers = true) => {
      const el = inputRef.current;
      const shouldReplace =
        justEvaluated &&
        /^[0-9.(a-zA-Zπ√∛]/.test(token) &&
        !token.startsWith('Ans');

      if (shouldReplace) {
        setExpression(token);
        setJustEvaluated(false);
        setErrorMsg(null);
        setTimeout(() => {
          el?.focus();
          el?.setSelectionRange(token.length, token.length);
        }, 0);
      } else {
        setJustEvaluated(false);
        setErrorMsg(null);
        const start = el?.selectionStart ?? expression.length;
        const end = el?.selectionEnd ?? expression.length;
        const nextExpr = expression.slice(0, start) + token + expression.slice(end);
        setExpression(nextExpr);
        const nextPos = start + token.length;
        setTimeout(() => {
          el?.focus();
          el?.setSelectionRange(nextPos, nextPos);
        }, 0);
      }

      if (clearModifiers) {
        setShiftActive(false);
        setAlphaActive(false);
      }
    },
    [expression, justEvaluated]
  );

  const handleBackspace = useCallback(() => {
    setErrorMsg(null);
    setJustEvaluated(false);
    const el = inputRef.current;
    const start = el?.selectionStart ?? expression.length;
    const end = el?.selectionEnd ?? expression.length;
    if (start === 0 && end === 0) return;

    if (start !== end) {
      const next = expression.slice(0, start) + expression.slice(end);
      setExpression(next);
      setTimeout(() => {
        el?.focus();
        el?.setSelectionRange(start, start);
      }, 0);
      return;
    }

    const next = expression.slice(0, start - 1) + expression.slice(start);
    setExpression(next);
    const nextPos = Math.max(0, start - 1);
    setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(nextPos, nextPos);
    }, 0);
  }, [expression]);

  const handleClearAll = useCallback(() => {
    setExpression('');
    setErrorMsg(null);
    setJustEvaluated(false);
    setShiftActive(false);
    setAlphaActive(false);
    setStoActive(false);
    setHypActive(false);
    setShowDms(false);
    setHistoryBrowseIdx(-1);
    inputRef.current?.focus();
  }, []);

  const handleEvaluate = useCallback(
    (exprOverride?: string) => {
      const target = (exprOverride ?? expression).trim();
      if (!target) return;

      try {
        const val = evaluateScientificExpression(target, {
          angleUnit,
          ans,
          preAns,
          vars,
        });
        setPreAns(ans);
        setAns(val);
        setLastResult(val);
        setErrorMsg(null);
        setJustEvaluated(true);
        setShowDms(false);
        setShiftActive(false);
        setAlphaActive(false);
        setStoActive(false);
        setHistoryBrowseIdx(-1);

        const formatted = formatNumberDisplay(val, displayMode, precisionDigits);
        evalSeqRef.current += 1;
        const nextEntry: HistoryItem = {
          id: `${Date.now()}-${evalSeqRef.current}`,
          expr: target,
          rawResult: val,
          displayResult: formatted,
          angleUnit,
        };
        setHistory((prev) => [nextEntry, ...prev].slice(0, 30));
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Syntax ERROR');
      }
    },
    [expression, angleUnit, ans, preAns, vars, displayMode, precisionDigits, setHistory]
  );

  const handleVariablePress = useCallback(
    (varName: MemoryVarName) => {
      if (stoActive) {
        let valueToStore = lastResult;
        if (expression.trim() && !justEvaluated) {
          try {
            valueToStore = evaluateScientificExpression(expression, {
              angleUnit,
              ans,
              preAns,
              vars,
            });
            setLastResult(valueToStore);
            setAns(valueToStore);
          } catch {
            // Keep lastResult if expression isn't complete
          }
        }
        setVars((prev) => ({ ...prev, [varName]: valueToStore }));
        setStoActive(false);
        setShiftActive(false);
        setAlphaActive(false);
        return;
      }
      insertAtCursor(varName);
    },
    [stoActive, lastResult, expression, justEvaluated, angleUnit, ans, preAns, vars, setVars, insertAtCursor]
  );

  const handleMemoryAdjust = (sign: 1 | -1) => {
    let val = lastResult;
    if (expression.trim() && !justEvaluated) {
      try {
        val = evaluateScientificExpression(expression, {
          angleUnit,
          ans,
          preAns,
          vars,
        });
        setLastResult(val);
        setAns(val);
        setJustEvaluated(true);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Syntax ERROR');
        return;
      }
    }
    setVars((prev) => ({ ...prev, M: (prev.M ?? 0) + sign * val }));
    setShiftActive(false);
  };

  const handleCursorMove = (dir: -1 | 1) => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    const pos = el.selectionStart ?? expression.length;
    const next = Math.max(0, Math.min(expression.length, pos + dir));
    el.setSelectionRange(next, next);
  };

  const handleHistoryStep = (dir: 'up' | 'down') => {
    if (history.length === 0) return;
    if (dir === 'up') {
      const next = Math.min(history.length - 1, historyBrowseIdx + 1);
      setHistoryBrowseIdx(next);
      setExpression(history[next].expr);
      setLastResult(history[next].rawResult);
      setJustEvaluated(false);
      setErrorMsg(null);
    } else {
      if (historyBrowseIdx <= 0) {
        setHistoryBrowseIdx(-1);
        setExpression('');
      } else {
        const next = historyBrowseIdx - 1;
        setHistoryBrowseIdx(next);
        setExpression(history[next].expr);
        setLastResult(history[next].rawResult);
      }
    }
  };

  const cycleAngleUnit = () => {
    setAngleUnit((prev) =>
      prev === 'DEG' ? 'RAD' : prev === 'RAD' ? 'GRAD' : 'DEG'
    );
  };

  const cycleDisplayMode = () => {
    setDisplayMode((prev) =>
      prev === 'NORM'
        ? 'FIX'
        : prev === 'FIX'
          ? 'SCI'
          : prev === 'SCI'
            ? 'ENG'
            : 'NORM'
    );
  };

  const symbolicResult = useMemo(
    () => (errorMsg ? null : toSymbolicOrFraction(lastResult)),
    [lastResult, errorMsg]
  );

  const formattedDecimal = useMemo(
    () => formatNumberDisplay(lastResult, displayMode, precisionDigits),
    [lastResult, displayMode, precisionDigits]
  );

  const primaryLcdOutput = useMemo(() => {
    if (errorMsg) return errorMsg;
    if (showDms) return formatDms(lastResult);
    if (preferSymbolic && symbolicResult && displayMode === 'NORM') {
      return symbolicResult;
    }
    return formattedDecimal;
  }, [errorMsg, showDms, lastResult, preferSymbolic, symbolicResult, displayMode, formattedDecimal]);

  const handleCopyResult = async () => {
    try {
      await navigator.clipboard.writeText(primaryLcdOutput);
      setCopiedResult(true);
      setTimeout(() => setCopiedResult(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const trigInsert = (base: 'sin' | 'cos' | 'tan') => {
    if (shiftActive && hypActive) return `${base}h⁻¹(`;
    if (shiftActive) return `${base}⁻¹(`;
    if (hypActive) return `${base}h(`;
    return `${base}(`;
  };

  const handleSciKey = (id: SciKeyId) => {
    switch (id) {
      case 'inv':
        insertAtCursor(shiftActive ? '!' : '⁻¹');
        break;
      case 'int':
        insertAtCursor(
          shiftActive ? 'diff("X^2", X, 2)' : 'integrate("X^2", X, 0, 1)'
        );
        break;
      case 'sqrt':
        insertAtCursor(shiftActive ? '∛(' : '√(');
        break;
      case 'sq':
        insertAtCursor(shiftActive ? '³' : '²');
        break;
      case 'pow':
        insertAtCursor(shiftActive ? 'nthRoot(' : '^');
        break;
      case 'log':
        insertAtCursor(shiftActive ? '10^(' : 'log(');
        break;
      case 'ln':
        insertAtCursor(shiftActive ? 'exp(' : 'ln(');
        break;
      case 'neg':
        insertAtCursor(shiftActive ? 'abs(' : '-');
        break;
      case 'dms':
        if (shiftActive) insertAtCursor('°');
        else setShowDms((p) => !p);
        break;
      case 'hyp':
        if (shiftActive) insertAtCursor('rad(');
        else setHypActive((p) => !p);
        break;
      case 'sin':
        insertAtCursor(trigInsert('sin'));
        break;
      case 'cos':
        insertAtCursor(trigInsert('cos'));
        break;
      case 'tan':
        insertAtCursor(trigInsert('tan'));
        break;
      case 'sto':
        setStoActive((p) => !p);
        setShiftActive(false);
        break;
      case 'lp':
        insertAtCursor(shiftActive ? 'sum("X", X, 1, 10)' : '(');
        break;
      case 'rp':
        insertAtCursor(shiftActive || alphaActive ? 'X' : ')');
        break;
      case 'sd':
        if (shiftActive) {
          insertAtCursor('%');
        } else {
          setShowDms(false);
          setPreferSymbolic((p) => !p);
        }
        break;
      case 'mplus':
        handleMemoryAdjust(shiftActive ? -1 : 1);
        break;
    }
  };

  const handleNumKey = (id: NumKeyId) => {
    switch (id) {
      case 'DEL':
        handleBackspace();
        break;
      case 'AC':
        handleClearAll();
        break;
      case 'eq':
        handleEvaluate();
        break;
      case '7':
        insertAtCursor(shiftActive ? 'Ran()' : '7');
        break;
      case '8':
        insertAtCursor(shiftActive ? 'gcd(' : '8');
        break;
      case '9':
        insertAtCursor(shiftActive ? 'lcm(' : '9');
        break;
      case '4':
        if (alphaActive || stoActive) handleVariablePress('A');
        else insertAtCursor('4');
        break;
      case '5':
        if (alphaActive || stoActive) handleVariablePress('B');
        else insertAtCursor('5');
        break;
      case '6':
        if (alphaActive || stoActive) handleVariablePress('C');
        else insertAtCursor('6');
        break;
      case 'mul':
        insertAtCursor(shiftActive ? ' P ' : '*');
        break;
      case 'div':
        insertAtCursor(shiftActive ? ' C ' : '/');
        break;
      case '1':
        if (alphaActive || stoActive) handleVariablePress('D');
        else insertAtCursor('1');
        break;
      case '2':
        if (alphaActive || stoActive) handleVariablePress('E');
        else insertAtCursor('2');
        break;
      case '3':
        if (alphaActive || stoActive) handleVariablePress('F');
        else insertAtCursor('3');
        break;
      case 'add':
        insertAtCursor(shiftActive ? 'Pol(' : '+');
        break;
      case 'sub':
        insertAtCursor(shiftActive ? 'Rec(' : '-');
        break;
      case '0':
        if (alphaActive || stoActive) handleVariablePress('Y');
        else insertAtCursor('0');
        break;
      case 'dot':
        insertAtCursor(shiftActive ? 'RanInt(1, 10)' : '.');
        break;
      case 'exp10':
        insertAtCursor(shiftActive ? 'π' : 'e');
        break;
      case 'ans':
        insertAtCursor(shiftActive ? '2.71828182846' : 'Ans');
        break;
    }
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-dvh w-screen overflow-y-auto bg-slate-50 dark:bg-zinc-950 p-3 sm:p-5'
          : ''
      }
    >
      <ToolPageContainer className={isFullscreen ? 'max-w-7xl py-0 sm:py-0' : ''}>
        <Suspense fallback={null}>
          <TabQuerySync
            paramKey="mode"
            validValues={CALC_MODE_VALUES}
            onSync={setMode}
          />
        </Suspense>

        <ToolPageHeader
          title="Scientific Calculator"
          description="Casio fx-991EX ClassWiz inspired scientific, calculus, complex, matrix, vector, equation & stats suite."
          actions={
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={cycleAngleUnit}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:border-emerald-400 transition cursor-pointer"
                title="Click to cycle angle unit"
              >
                {angleUnit}
              </button>
              <button
                type="button"
                onClick={cycleDisplayMode}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-400 transition cursor-pointer"
                title="Click to cycle display notation"
              >
                {displayMode}
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen((prev) => !prev)}
                title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`h-9 w-9 inline-flex items-center justify-center rounded-xl border transition cursor-pointer ${
                  isFullscreen
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-emerald-400'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          }
        />

        {/* 8-Mode ClassWiz Menu Switcher */}
        <nav
          aria-label="Calculator Modes"
          className="flex overflow-x-auto sm:grid sm:grid-cols-4 lg:grid-cols-8 gap-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/90 p-1.5 shadow-xs"
        >
          {CALC_MODES.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`inline-flex h-10 shrink-0 sm:shrink items-center justify-center gap-1.5 rounded-xl px-3 sm:px-2 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline truncate">{item.label}</span>
                <span className="lg:hidden truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

      {/* MODE 1: CALCULATE (Casio fx-991EX Hardware Body + Side Inspector) */}
      {mode === 'calc' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: ClassWiz LCD + Keypad Body */}
          <ToolCard className="lg:col-span-7 p-3.5 sm:p-5 space-y-3.5 bg-slate-100/70 dark:bg-zinc-900">
            {/* Casio ClassWiz High-Contrast LCD Display */}
            <div className="rounded-2xl border-2 border-slate-300 dark:border-zinc-700 bg-[#edf4ea] dark:bg-[#0f1613] p-3.5 shadow-inner space-y-2">
              {/* LCD Status Indicators */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono font-bold">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded ${
                      shiftActive
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-300/60 dark:bg-zinc-800 text-slate-400 dark:text-zinc-600'
                    }`}
                  >
                    S
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded ${
                      alphaActive
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-300/60 dark:bg-zinc-800 text-slate-400 dark:text-zinc-600'
                    }`}
                  >
                    A
                  </span>
                  {stoActive && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                      STO
                    </span>
                  )}
                  {hypActive && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white">
                      HYP
                    </span>
                  )}
                  {(vars.M ?? 0) !== 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white">
                      M
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-slate-700 dark:text-emerald-300">
                  <button
                    type="button"
                    onClick={cycleAngleUnit}
                    className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-zinc-800 cursor-pointer hover:bg-emerald-500/20"
                  >
                    {angleUnit}
                  </button>
                  <button
                    type="button"
                    onClick={cycleDisplayMode}
                    className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-zinc-800 cursor-pointer hover:bg-emerald-500/20"
                  >
                    {displayMode}
                    {displayMode === 'FIX' || displayMode === 'SCI' ? `(${precisionDigits})` : ''}
                  </button>
                  <span className="text-slate-500 dark:text-zinc-400">MathI/MathO</span>
                </div>
              </div>

              {/* Expression Input Line */}
              <input
                ref={inputRef}
                type="text"
                value={expression}
                onChange={(e) => {
                  setExpression(e.target.value);
                  setJustEvaluated(false);
                  setErrorMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === '=') {
                    e.preventDefault();
                    handleEvaluate();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    handleClearAll();
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    handleHistoryStep('up');
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    handleHistoryStep('down');
                  }
                }}
                placeholder="Type math expression (e.g. sin(30) + integrate(&quot;X^2&quot;, X, 0, 1))..."
                spellCheck={false}
                className="w-full bg-transparent font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-zinc-600"
              />

              {/* Primary Result Line */}
              <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-300/60 dark:border-zinc-800">
                <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                  {!errorMsg && symbolicResult && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowDms(false);
                        setPreferSymbolic((p) => !p);
                      }}
                      className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer underline decoration-dotted"
                    >
                      {preferSymbolic && displayMode === 'NORM'
                        ? `≈ ${formattedDecimal}`
                        : `= ${symbolicResult}`}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`font-mono text-xl sm:text-2xl font-bold tracking-tight truncate ${
                      errorMsg
                        ? 'text-rose-600 dark:text-rose-400 text-sm sm:text-base'
                        : 'text-slate-950 dark:text-emerald-300'
                    }`}
                  >
                    {primaryLcdOutput}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyResult()}
                    title="Copy result"
                    className="p-1 rounded-md text-slate-500 hover:text-emerald-600 dark:text-zinc-400 cursor-pointer shrink-0"
                  >
                    {copiedResult ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Collapsible SETUP Bar */}
            {setupOpen && (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">
                    Angle Unit:
                  </span>
                  <div className="flex gap-1">
                    {(['DEG', 'RAD', 'GRAD'] as AngleUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setAngleUnit(u)}
                        className={`h-7 px-2.5 rounded-lg font-mono font-bold cursor-pointer ${
                          angleUnit === u
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">
                    Format:
                  </span>
                  <div className="flex gap-1">
                    {(['NORM', 'FIX', 'SCI', 'ENG'] as NumberDisplayMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDisplayMode(m)}
                        className={`h-7 px-2.5 rounded-lg font-mono font-bold cursor-pointer ${
                          displayMode === m
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {(displayMode === 'FIX' || displayMode === 'SCI' || displayMode === 'ENG') && (
                  <label className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-slate-700 dark:text-zinc-200">
                      Digits ({precisionDigits}):
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={9}
                      value={precisionDigits}
                      onChange={(e) => setPrecisionDigits(Number(e.target.value))}
                      className="w-40 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                )}
              </div>
            )}

            {/* Collapsible OPTN Bar (Calculus Templates & Constants) */}
            {optnOpen && (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-2.5 text-xs">
                <div className="font-semibold text-slate-700 dark:text-zinc-200">
                  OPTN — Calculus, Series & Functions
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '∫ Definite Integral', insert: 'integrate("X^2", X, 0, 1)' },
                    { label: 'd/dx Derivative', insert: 'diff("sin(X)", X, 0)' },
                    { label: 'Σ Summation', insert: 'sum("X", X, 1, 10)' },
                    { label: 'Π Product', insert: 'prod("X", X, 1, 5)' },
                    { label: 'logₐ(b)', insert: 'logBase(2, 8)' },
                    { label: 'ⁿ√x', insert: 'nthRoot(3, 27)' },
                    { label: 'nPr', insert: 'nPr(5, 2)' },
                    { label: 'nCr', insert: 'nCr(5, 2)' },
                    { label: 'abs(x)', insert: 'abs(' },
                    { label: 'gcd(a,b)', insert: 'gcd(24, 36)' },
                    { label: 'lcm(a,b)', insert: 'lcm(12, 18)' },
                  ].map((fn) => (
                    <button
                      key={fn.label}
                      type="button"
                      onClick={() => {
                        insertAtCursor(fn.insert);
                        setOptnOpen(false);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                    >
                      {fn.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TOP CONTROL ROW: SHIFT, ALPHA, D-PAD, OPTN, SET */}
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShiftActive((p) => !p);
                  setAlphaActive(false);
                }}
                className={`h-10 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                  shiftActive
                    ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                SHIFT
              </button>

              <button
                type="button"
                onClick={() => {
                  setAlphaActive((p) => !p);
                  setShiftActive(false);
                }}
                className={`h-10 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                  alphaActive
                    ? 'border-rose-500 bg-rose-500 text-white shadow-xs'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                ALPHA
              </button>

              <button
                type="button"
                onClick={() => {
                  setOptnOpen((p) => !p);
                  setSetupOpen(false);
                }}
                className={`h-10 rounded-xl border text-[11px] font-bold cursor-pointer sm:order-5 ${
                  optnOpen
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-700 dark:text-zinc-200'
                }`}
              >
                OPTN
              </button>

              <button
                type="button"
                onClick={() => {
                  setSetupOpen((p) => !p);
                  setOptnOpen(false);
                }}
                className={`h-10 rounded-xl border text-[11px] font-bold cursor-pointer sm:order-6 ${
                  setupOpen
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-700 dark:text-zinc-200'
                }`}
              >
                SETUP
              </button>

              {/* 4-Way Navigation Controls */}
              <div className="col-span-4 sm:col-span-2 sm:order-3 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCursorMove(-1)}
                  title="Cursor Left"
                  className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleHistoryStep('up')}
                  title="Previous History"
                  className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleHistoryStep('down')}
                  title="Next History"
                  className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleCursorMove(1)}
                  title="Cursor Right"
                  className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* SCIENTIFIC FUNCTION KEYS (3 rows x 6 cols) */}
            <div className="grid grid-cols-6 gap-1.5">
              {SCI_KEY_DEFS.map((btn) => {
                const mainLabel = hypActive && btn.hypMain ? btn.hypMain : btn.main;
                const shiftLabel = hypActive && btn.hypShift ? btn.hypShift : btn.shift;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleSciKey(btn.id)}
                    className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-800 text-white dark:bg-zinc-950 hover:border-emerald-500/70 py-1.5 px-1 flex flex-col items-center justify-center transition active:scale-[0.97] cursor-pointer"
                  >
                    <span
                      className={`text-[9px] font-mono leading-none mb-0.5 ${
                        shiftActive ? 'text-amber-300 font-bold' : 'text-amber-400/85'
                      }`}
                    >
                      {shiftLabel}
                    </span>
                    <span className="text-[11px] sm:text-xs font-semibold leading-tight">
                      {mainLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* NUMERIC & OPERATOR KEYPAD (4 rows x 5 cols) */}
            <div className="grid grid-cols-5 gap-1.5">
              {NUM_KEY_DEFS.map((btn) => {
                const cls =
                  btn.variant === 'eq'
                    ? 'border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white'
                    : btn.variant === 'ac'
                      ? 'border-sky-600 bg-sky-600 hover:bg-sky-500 text-white'
                      : btn.variant === 'del'
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : btn.variant === 'op'
                          ? 'border-slate-300 dark:border-zinc-700 bg-slate-200/80 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100'
                          : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-100';

                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleNumKey(btn.id)}
                    className={`h-12 rounded-xl border flex flex-col items-center justify-center transition active:scale-[0.97] cursor-pointer shadow-2xs ${cls}`}
                  >
                    <span
                      className={`text-[9px] font-mono leading-none mb-0.5 ${
                        btn.variant === 'eq' || btn.variant === 'ac'
                          ? 'text-white/75'
                          : alphaActive && /^[A-FY]$/.test(btn.sub)
                            ? 'text-rose-500 font-bold'
                            : 'text-slate-400 dark:text-zinc-500'
                      }`}
                    >
                      {btn.sub}
                    </span>
                    <span className="text-sm font-bold leading-none inline-flex items-center gap-1">
                      {btn.main === 'DEL' ? <Delete className="w-4 h-4" /> : btn.main}
                    </span>
                  </button>
                );
              })}
            </div>
          </ToolCard>

          {/* RIGHT PANEL: Memory Registers + Constants + History Tape */}
          <div className="lg:col-span-5 space-y-4 sm:space-y-5">
            {/* Mobile Switcher for Side Panels */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 lg:hidden">
              {(
                [
                  { id: 'history', label: `Tape (${history.length})` },
                  { id: 'memory', label: 'Memory' },
                  { id: 'constants', label: 'Constants' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileInspectorTab(tab.id)}
                  className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    mobileInspectorTab === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Memory Registers */}
            <ToolCard
              className={`space-y-3 ${
                mobileInspectorTab === 'memory' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Memory Variables ({stoActive ? 'Click var to STORE' : 'Click to insert'})
                </span>
                <button
                  type="button"
                  onClick={() => setVars(DEFAULT_MEMORY_VARIABLES)}
                  className="text-[11px] font-medium text-rose-500 hover:underline cursor-pointer"
                >
                  Clear Mem
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MEMORY_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleVariablePress(k)}
                    className={`rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer ${
                      stoActive
                        ? 'border-emerald-500 bg-emerald-500/15 animate-pulse'
                        : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 hover:border-emerald-400'
                    }`}
                  >
                    <div className="text-[10px] font-mono font-bold text-rose-500">{k}</div>
                    <div className="font-mono text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">
                      {formatNumberDisplay(vars[k] ?? 0, 'NORM')}
                    </div>
                  </button>
                ))}
              </div>
            </ToolCard>

            {/* Scientific Constants Quick Insert */}
            <ToolCard
              className={`space-y-2.5 ${
                mobileInspectorTab === 'constants' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <Atom className="w-3.5 h-3.5 text-emerald-500" />
                <span>Physical Constants</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                {SCIENTIFIC_CONSTANTS.map((c) => (
                  <button
                    key={c.symbol}
                    type="button"
                    onClick={() => insertAtCursor(c.exprToken)}
                    title={`${c.name}: ${c.value} ${c.unit}`}
                    className="rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-2 py-1.5 text-left hover:border-emerald-500 transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {c.symbol}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                      {c.name}
                    </div>
                  </button>
                ))}
              </div>
            </ToolCard>

            {/* History Tape */}
            <ToolCard
              className={`space-y-3 ${
                mobileInspectorTab === 'history' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  <History className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Calculation Tape ({history.length})</span>
                </span>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-zinc-500 py-4 text-center">
                  Evaluated calculations appear here. Click any row to reuse it.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/70">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setExpression(item.expr);
                          setJustEvaluated(false);
                          setErrorMsg(null);
                          inputRef.current?.focus();
                        }}
                        className="min-w-0 text-left font-mono text-slate-600 dark:text-zinc-300 hover:text-emerald-600 truncate cursor-pointer"
                      >
                        {item.expr}
                      </button>
                      <button
                        type="button"
                        onClick={() => insertAtCursor(String(item.rawResult))}
                        className="font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
                      >
                        = {item.displayResult}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </ToolCard>
          </div>
        </div>
      )}

      {/* SPECIALIZED CLASSWIZ MODES (2 through 8) */}
      {mode === 'complex' && <ComplexModePanel angleUnit={angleUnit} />}
      {mode === 'basen' && <BaseNModePanel />}
      {mode === 'matrix' && <MatrixModePanel />}
      {mode === 'vector' && <VectorModePanel angleUnit={angleUnit} />}
      {mode === 'equation' && <EquationModePanel />}
      {mode === 'stats' && <StatsModePanel />}
      {mode === 'table' && <TableModePanel angleUnit={angleUnit} />}
    </ToolPageContainer>
    </div>
  );
}
