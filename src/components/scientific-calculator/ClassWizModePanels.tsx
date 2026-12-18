'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  analyzeVectors,
  type AngleUnit,
  type BaseMode,
  type ComplexNum,
  computeLinearRegression,
  computeOneVarStats,
  createMatrix,
  evaluateScientificExpression,
  formatBigIntAllBases,
  formatComplexPolar,
  formatComplexRect,
  formatNumberDisplay,
  matrixAddSub,
  type MatrixData,
  matrixDeterminant,
  matrixInverse,
  matrixMultiply,
  matrixTrace,
  matrixTranspose,
  parseComplexTokenExpr,
  parseIntegerInBase,
  solveCubicEquation,
  solveLinearSystem,
  solveQuadraticEquation,
  toSymbolicOrFraction,
} from '@/utils/scientificCalculator';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';

function CopyChip({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        });
      }}
      title="Copy value"
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-500 hover:text-emerald-600 dark:text-zinc-400 cursor-pointer shrink-0"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-500" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
}

// ============================================================================
// 2: COMPLEX NUMBERS (CMPLX)
// ============================================================================

export function ComplexModePanel({ angleUnit }: { angleUnit: AngleUnit }) {
  const [expr, setExpr] = useState('(3 + 4i) * (1 - 2i) / (2 + i)');
  const [preferPolar, setPreferPolar] = useState(false);

  const evalResult = useMemo(() => {
    try {
      const z = parseComplexTokenExpr(expr, angleUnit);
      const r = Math.hypot(z.re, z.im);
      const thetaRad = Math.atan2(z.im, z.re);
      const thetaDeg =
        angleUnit === 'DEG'
          ? (thetaRad * 180) / Math.PI
          : angleUnit === 'GRAD'
            ? (thetaRad * 200) / Math.PI
            : thetaRad;
      return {
        ok: true as const,
        z,
        rect: formatComplexRect(z),
        polar: formatComplexPolar(z, angleUnit),
        magnitude: formatNumberDisplay(r, 'NORM'),
        argument: formatNumberDisplay(thetaDeg, 'NORM'),
        conjugate: formatComplexRect({ re: z.re, im: -z.im }),
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid complex expression',
      };
    }
  }, [expr, angleUnit]);

  const appendToken = (tok: string) => setExpr((prev) => `${prev}${tok}`);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <ToolCard className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              Complex Arithmetic (a + bi ⇄ r∠θ)
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Supports <code className="font-mono">i</code>, polar <code className="font-mono">∠</code>, powers,{' '}
              <code className="font-mono">conj()</code>, <code className="font-mono">abs()</code>,{' '}
              <code className="font-mono">arg()</code>, <code className="font-mono">sqrt()</code>,{' '}
              <code className="font-mono">exp()</code>
            </p>
          </div>
          <ToolButton
            variant={preferPolar ? 'active' : 'secondary'}
            onClick={() => setPreferPolar((p) => !p)}
          >
            {preferPolar ? 'Output: r∠θ (Polar)' : 'Output: a+bi (Rect)'}
          </ToolButton>
        </div>

        <input
          type="text"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="e.g. (3 + 4i) / (1 - 2i) or 5∠30"
          className="w-full h-12 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3.5 font-mono text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
        />

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'i', val: 'i' },
            { label: '∠', val: '∠' },
            { label: 'conj(', val: 'conj(' },
            { label: 'abs(', val: 'abs(' },
            { label: 'arg(', val: 'arg(' },
            { label: 'sqrt(', val: 'sqrt(' },
            { label: 'exp(', val: 'exp(' },
            { label: '^2', val: '^2' },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => appendToken(btn.val)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExpr('')}
            className="h-8 px-2.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer ml-auto"
          >
            Clear
          </button>
        </div>

        <div className="space-y-1.5 pt-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Quick Examples
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              '(3 + 4i) * (1 - 2i)',
              '5∠53.13 + 3∠30',
              '(1 + i)^8',
              'sqrt(-16)',
              'conj(4 - 7i)',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setExpr(sample)}
                className="rounded-lg bg-slate-100 dark:bg-zinc-800 px-2.5 py-1 text-[11px] font-mono text-slate-600 dark:text-zinc-300 hover:text-emerald-600 cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </ToolCard>

      <ToolCard className="lg:col-span-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Evaluated Complex Result ({angleUnit})
        </h3>
        {!evalResult.ok ? (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs font-mono text-rose-600 dark:text-rose-300">
            {evalResult.error}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {preferPolar ? 'Polar Form (r∠θ)' : 'Rectangular Form (a + bi)'}
                </div>
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-zinc-50 break-all mt-0.5">
                  {preferPolar ? evalResult.polar : evalResult.rect}
                </div>
              </div>
              <CopyChip text={preferPolar ? evalResult.polar : evalResult.rect} />
            </div>

            {[
              {
                label: preferPolar ? 'Rectangular (a + bi)' : 'Polar (r ∠ θ)',
                val: preferPolar ? evalResult.rect : evalResult.polar,
              },
              { label: 'Modulus |z|', val: evalResult.magnitude },
              { label: `Argument arg(z) (${angleUnit})`, val: evalResult.argument },
              { label: 'Conjugate z̄', val: evalResult.conjugate },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {row.label}
                  </div>
                  <div className="font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100 break-all">
                    {row.val}
                  </div>
                </div>
                <CopyChip text={row.val} />
              </div>
            ))}
          </div>
        )}
      </ToolCard>
    </div>
  );
}

// ============================================================================
// 3: BASE-N (DEC / HEX / BIN / OCT + BITWISE)
// ============================================================================

export function BaseNModePanel() {
  const [activeBase, setActiveBase] = useState<BaseMode>(10);
  const [rawA, setRawA] = useState('255');
  const [rawB, setRawB] = useState('170');
  const [bitOp, setBitOp] = useState<'NONE' | 'AND' | 'OR' | 'XOR' | 'XNOR' | 'SHL' | 'SHR'>('NONE');

  const computed = useMemo(() => {
    try {
      const a = parseIntegerInBase(rawA, activeBase);
      if (bitOp === 'NONE') {
        return { ok: true as const, value: a, all: formatBigIntAllBases(a) };
      }
      const b = parseIntegerInBase(rawB, activeBase);
      let res = BigInt(0);
      const ua = BigInt.asUintN(32, a);
      const ub = BigInt.asUintN(32, b);
      if (bitOp === 'AND') res = BigInt.asIntN(32, ua & ub);
      else if (bitOp === 'OR') res = BigInt.asIntN(32, ua | ub);
      else if (bitOp === 'XOR') res = BigInt.asIntN(32, ua ^ ub);
      else if (bitOp === 'XNOR') res = BigInt.asIntN(32, ~(ua ^ ub));
      else if (bitOp === 'SHL') res = BigInt.asIntN(32, ua << (ub & BigInt(31)));
      else if (bitOp === 'SHR') res = BigInt.asIntN(32, ua >> (ub & BigInt(31)));
      return { ok: true as const, value: res, all: formatBigIntAllBases(res) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid integer',
      };
    }
  }, [rawA, rawB, activeBase, bitOp]);

  const switchBase = (nextBase: BaseMode) => {
    if (computed.ok) {
      const formatted = formatBigIntAllBases(parseIntegerInBase(rawA, activeBase));
      setRawA(
        nextBase === 16
          ? formatted.hex
          : nextBase === 2
            ? formatted.bin.replace(/\s+/g, '')
            : nextBase === 8
              ? formatted.oct
              : formatted.dec
      );
      if (bitOp !== 'NONE') {
        try {
          const bFmt = formatBigIntAllBases(parseIntegerInBase(rawB, activeBase));
          setRawB(
            nextBase === 16
              ? bFmt.hex
              : nextBase === 2
                ? bFmt.bin.replace(/\s+/g, '')
                : nextBase === 8
                  ? bFmt.oct
                  : bFmt.dec
          );
        } catch {
          setRawB('0');
        }
      }
    }
    setActiveBase(nextBase);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <ToolCard className="lg:col-span-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            Base-N Programmer Calculator
          </h2>
          <div className="flex gap-1">
            {(
              [
                { id: 10, label: 'DEC' },
                { id: 16, label: 'HEX' },
                { id: 2, label: 'BIN' },
                { id: 8, label: 'OCT' },
              ] as Array<{ id: BaseMode; label: string }>
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => switchBase(b.id)}
                className={`h-8 px-2.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition ${
                  activeBase === b.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
            Input A (Base {activeBase})
          </span>
          <input
            type="text"
            value={rawA}
            onChange={(e) => setRawA(e.target.value)}
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 font-mono text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
          />
        </label>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-zinc-400 block">
            32-bit Bitwise Operation
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(['NONE', 'AND', 'OR', 'XOR', 'XNOR', 'SHL', 'SHR'] as const).map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => setBitOp(op)}
                className={`h-8 px-2.5 rounded-lg border text-xs font-mono font-semibold cursor-pointer ${
                  bitOp === op
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
                }`}
              >
                {op === 'NONE' ? 'Direct Convert' : op === 'SHL' ? '<<' : op === 'SHR' ? '>>' : op}
              </button>
            ))}
          </div>
        </div>

        {bitOp !== 'NONE' && (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
              Input B (Base {activeBase})
            </span>
            <input
              type="text"
              value={rawB}
              onChange={(e) => setRawB(e.target.value)}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 font-mono text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
          </label>
        )}

        <div className="flex gap-2">
          <ToolButton
            variant="secondary"
            onClick={() => {
              if (computed.ok) {
                const neg = -computed.value;
                setBitOp('NONE');
                setActiveBase(10);
                setRawA(neg.toString(10));
              }
            }}
          >
            NEG (−X)
          </ToolButton>
          <ToolButton
            variant="secondary"
            onClick={() => {
              if (computed.ok) {
                const inverted = BigInt.asIntN(32, ~BigInt.asUintN(32, computed.value));
                setBitOp('NONE');
                setActiveBase(10);
                setRawA(inverted.toString(10));
              }
            }}
          >
            NOT (~X)
          </ToolButton>
        </div>
      </ToolCard>

      <ToolCard className="lg:col-span-6 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Simultaneous Conversion Output
        </h3>
        {!computed.ok ? (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs font-mono text-rose-600 dark:text-rose-300">
            {computed.error}
          </div>
        ) : (
          <div className="space-y-2.5">
            {(
              [
                { badge: 'DEC', val: computed.all.dec },
                { badge: 'HEX', val: computed.all.hex },
                { badge: 'BIN', val: computed.all.bin },
                { badge: 'OCT', val: computed.all.oct },
              ] as const
            ).map((row) => (
              <div
                key={row.badge}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <span className="inline-block rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-mono font-bold mb-1">
                    {row.badge}
                  </span>
                  <div className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-zinc-100 break-all">
                    {row.val}
                  </div>
                </div>
                <CopyChip text={row.val} />
              </div>
            ))}
          </div>
        )}
      </ToolCard>
    </div>
  );
}

// ============================================================================
// 4: MATRIX CALCULATOR (up to 4x4)
// ============================================================================

type MatrixOp =
  | 'A+B'
  | 'A-B'
  | 'A*B'
  | 'detA'
  | 'invA'
  | 'transA'
  | 'A2'
  | 'kA';

export function MatrixModePanel() {
  const [size, setSize] = useState<number>(3);
  const [matA, setMatA] = useState<MatrixData>([
    [2, 1, 1],
    [1, 3, 2],
    [1, 0, 2],
  ]);
  const [matB, setMatB] = useState<MatrixData>([
    [1, 0, 2],
    [0, 1, 1],
    [2, 1, 0],
  ]);
  const [scalarK, setScalarK] = useState<number>(2);
  const [op, setOp] = useState<MatrixOp>('invA');

  const changeSize = (nextSize: number) => {
    setSize(nextSize);
    setMatA((prev) =>
      Array.from({ length: nextSize }, (_, r) =>
        Array.from({ length: nextSize }, (_, c) => prev[r]?.[c] ?? (r === c ? 1 : 0))
      )
    );
    setMatB((prev) =>
      Array.from({ length: nextSize }, (_, r) =>
        Array.from({ length: nextSize }, (_, c) => prev[r]?.[c] ?? (r === c ? 1 : 0))
      )
    );
  };

  const result = useMemo(() => {
    try {
      if (op === 'A+B') return { kind: 'matrix' as const, data: matrixAddSub(matA, matB, 1) };
      if (op === 'A-B') return { kind: 'matrix' as const, data: matrixAddSub(matA, matB, -1) };
      if (op === 'A*B') return { kind: 'matrix' as const, data: matrixMultiply(matA, matB) };
      if (op === 'A2') return { kind: 'matrix' as const, data: matrixMultiply(matA, matA) };
      if (op === 'transA') return { kind: 'matrix' as const, data: matrixTranspose(matA) };
      if (op === 'invA') return { kind: 'matrix' as const, data: matrixInverse(matA) };
      if (op === 'kA') {
        return {
          kind: 'matrix' as const,
          data: matA.map((row) => row.map((v) => v * scalarK)),
        };
      }
      return {
        kind: 'scalar' as const,
        det: matrixDeterminant(matA),
        trace: matrixTrace(matA),
      };
    } catch (err) {
      return {
        kind: 'error' as const,
        error: err instanceof Error ? err.message : 'Matrix calculation failed',
      };
    }
  }, [matA, matB, op, scalarK]);

  const updateCell = (
    setter: React.Dispatch<React.SetStateAction<MatrixData>>,
    r: number,
    c: number,
    raw: string
  ) => {
    const val = raw === '' || raw === '-' ? 0 : Number(raw);
    setter((prev) =>
      prev.map((row, rIdx) =>
        rIdx === r
          ? row.map((cell, cIdx) => (cIdx === c ? (Number.isFinite(val) ? val : 0) : cell))
          : row
      )
    );
  };

  return (
    <div className="space-y-5">
      <ToolCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
              Dimension:
            </span>
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => changeSize(n)}
                className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  size === n
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                }`}
              >
                {n}×{n}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'invA', label: 'A⁻¹ (Inverse)' },
                { id: 'detA', label: 'Det(A) & Tr(A)' },
                { id: 'transA', label: 'Aᵀ (Transpose)' },
                { id: 'A*B', label: 'A × B' },
                { id: 'A+B', label: 'A + B' },
                { id: 'A-B', label: 'A − B' },
                { id: 'A2', label: 'A²' },
                { id: 'kA', label: 'k · A' },
              ] as Array<{ id: MatrixOp; label: string }>
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setOp(btn.id)}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  op === btn.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { label: 'Matrix A (MatA)', data: matA, setter: setMatA },
            { label: 'Matrix B (MatB)', data: matB, setter: setMatB },
          ].map((m) => (
            <div key={m.label} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                  {m.label}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => m.setter(createMatrix(size, size, true))}
                    className="text-[11px] font-medium text-emerald-600 hover:underline cursor-pointer"
                  >
                    Identity
                  </button>
                  <button
                    type="button"
                    onClick={() => m.setter(createMatrix(size, size, false))}
                    className="text-[11px] font-medium text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    Zero
                  </button>
                </div>
              </div>
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
              >
                {m.data.map((row, r) =>
                  row.map((val, c) => (
                    <input
                      key={`${r}-${c}`}
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => updateCell(m.setter, r, c, e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 text-center font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>

        {op === 'kA' && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300">
            <span>Scalar k =</span>
            <input
              type="number"
              step="any"
              value={scalarK}
              onChange={(e) => setScalarK(Number(e.target.value) || 0)}
              className="h-8 w-24 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 font-mono text-xs"
            />
          </label>
        )}
      </ToolCard>

      <ToolCard className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Matrix Output ({op})
          </h3>
          {result.kind === 'matrix' && (
            <CopyChip
              text={result.data
                .map((r) => `[${r.map((v) => formatNumberDisplay(v, 'NORM')).join(', ')}]`)
                .join('\n')}
            />
          )}
        </div>
        {result.kind === 'error' ? (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs font-mono text-rose-600 dark:text-rose-300">
            {result.error}
          </div>
        ) : result.kind === 'scalar' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                Determinant det(A)
              </div>
              <div className="font-mono text-xl font-bold mt-0.5 text-slate-900 dark:text-zinc-50">
                {formatNumberDisplay(result.det, 'NORM')}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">
                Trace tr(A)
              </div>
              <div className="font-mono text-xl font-bold mt-0.5 text-slate-900 dark:text-zinc-50">
                {formatNumberDisplay(result.trace, 'NORM')}
              </div>
            </div>
          </div>
        ) : (
          <div
            className="grid gap-2 max-w-xl"
            style={{ gridTemplateColumns: `repeat(${result.data[0].length}, minmax(0, 1fr))` }}
          >
            {result.data.map((row, r) =>
              row.map((val, c) => {
                const frac = toSymbolicOrFraction(val);
                return (
                  <div
                    key={`${r}-${c}`}
                    className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-2 py-2 text-center"
                  >
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {formatNumberDisplay(val, 'NORM')}
                    </div>
                    {frac && (
                      <div className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                        {frac}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </ToolCard>
    </div>
  );
}

// ============================================================================
// 5: VECTOR CALCULATOR (2D & 3D)
// ============================================================================

export function VectorModePanel({ angleUnit }: { angleUnit: AngleUnit }) {
  const [dim, setDim] = useState<2 | 3>(3);
  const [vecA, setVecA] = useState<number[]>([3, 4, 0]);
  const [vecB, setVecB] = useState<number[]>([1, -2, 5]);

  const stats = useMemo(
    () => analyzeVectors(vecA.slice(0, dim), vecB.slice(0, dim), angleUnit),
    [vecA, vecB, dim, angleUnit]
  );

  const fmtVec = (v: number[]) =>
    `⟨ ${v.map((n) => formatNumberDisplay(n, 'NORM')).join(', ')} ⟩`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <ToolCard className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            Vector Input
          </h2>
          <div className="flex gap-1">
            {([2, 3] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDim(d)}
                className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  dim === d
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
        </div>

        {[
          { label: 'Vector A (VctA)', vec: vecA, setter: setVecA },
          { label: 'Vector B (VctB)', vec: vecB, setter: setVecB },
        ].map((item) => (
          <div key={item.label} className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {item.label}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['x (i)', 'y (j)', 'z (k)'] as const).slice(0, dim).map((axis, idx) => (
                <label key={axis} className="space-y-1">
                  <span className="text-[10px] font-mono text-slate-400 block">
                    {axis}
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={item.vec[idx] ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      item.setter((prev) =>
                        prev.map((n, pIdx) => (pIdx === idx ? val : n))
                      );
                    }}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 text-center font-mono text-xs text-slate-900 dark:text-zinc-100"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </ToolCard>

      <ToolCard className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
        {[
          { label: 'Dot Product (A · B)', val: formatNumberDisplay(stats.dot, 'NORM') },
          {
            label: `Angle θ (${angleUnit})`,
            val: stats.angle !== null ? formatNumberDisplay(stats.angle, 'NORM') : 'Undefined',
          },
          ...(stats.cross
            ? [{ label: 'Cross Product (A × B)', val: fmtVec(stats.cross) }]
            : []),
          { label: 'A + B', val: fmtVec(stats.sum) },
          { label: 'A − B', val: fmtVec(stats.diff) },
          { label: '|A| (Magnitude)', val: formatNumberDisplay(stats.magA, 'NORM') },
          { label: '|B| (Magnitude)', val: formatNumberDisplay(stats.magB, 'NORM') },
          { label: 'Unit Vector Â', val: fmtVec(stats.unitA) },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 px-3 py-2.5"
          >
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                {row.label}
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100 break-all">
                {row.val}
              </div>
            </div>
            <CopyChip text={row.val} />
          </div>
        ))}
      </ToolCard>
    </div>
  );
}

// ============================================================================
// 6: EQUATION SOLVER (Simultaneous 2x2 / 3x3 + Quadratic + Cubic)
// ============================================================================

type EqnSubMode = 'sim2' | 'sim3' | 'quad' | 'cubic';

export function EquationModePanel() {
  const [subMode, setSubMode] = useState<EqnSubMode>('quad');

  // Simultaneous 2x2 & 3x3 state
  const [simMatrix, setSimMatrix] = useState<number[][]>([
    [2, 1, -1],
    [-3, -1, 2],
    [-2, 1, 2],
  ]);
  const [simRhs, setSimRhs] = useState<number[]>([8, -11, -3]);

  // Polynomial state
  const [polyA, setPolyA] = useState(1);
  const [polyB, setPolyB] = useState(-5);
  const [polyC, setPolyC] = useState(6);
  const [polyD, setPolyD] = useState(0);

  const simResult = useMemo(() => {
    const dim = subMode === 'sim2' ? 2 : 3;
    const mat = simMatrix.slice(0, dim).map((r) => r.slice(0, dim));
    const rhs = simRhs.slice(0, dim);
    return solveLinearSystem(mat, rhs);
  }, [subMode, simMatrix, simRhs]);

  const quadResult = useMemo(
    () => solveQuadraticEquation(polyA, polyB, polyC),
    [polyA, polyB, polyC]
  );

  const cubicResult = useMemo(
    () => solveCubicEquation(polyA, polyB, polyC, polyD),
    [polyA, polyB, polyC, polyD]
  );

  const renderRoot = (r: ComplexNum) => {
    const frac = Math.abs(r.im) < 1e-11 ? toSymbolicOrFraction(r.re) : null;
    const main = formatComplexRect(r);
    return frac ? `${main}  (${frac})` : main;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <ToolCard className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'quad', label: 'Quadratic (ax²+bx+c=0)' },
              { id: 'cubic', label: 'Cubic (ax³+bx²+cx+d=0)' },
              { id: 'sim2', label: 'Simultaneous 2×2' },
              { id: 'sim3', label: 'Simultaneous 3×3' },
            ] as Array<{ id: EqnSubMode; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubMode(t.id)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition ${
                subMode === t.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(subMode === 'quad' || subMode === 'cubic') && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {[
              { label: 'a', val: polyA, set: setPolyA },
              { label: 'b', val: polyB, set: setPolyB },
              { label: 'c', val: polyC, set: setPolyC },
              ...(subMode === 'cubic'
                ? [{ label: 'd', val: polyD, set: setPolyD }]
                : []),
            ].map((coef) => (
              <label key={coef.label} className="space-y-1">
                <span className="text-xs font-mono font-bold text-slate-600 dark:text-zinc-300">
                  {coef.label}
                </span>
                <input
                  type="number"
                  step="any"
                  value={coef.val}
                  onChange={(e) => coef.set(Number(e.target.value) || 0)}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 font-mono text-sm text-slate-900 dark:text-zinc-100"
                />
              </label>
            ))}
          </div>
        )}

        {(subMode === 'sim2' || subMode === 'sim3') && (
          <div className="space-y-2.5 pt-1">
            {Array.from({ length: subMode === 'sim2' ? 2 : 3 }, (_, rIdx) => (
              <div key={rIdx} className="flex flex-wrap items-center gap-1.5">
                {(['x', 'y', 'z'] as const)
                  .slice(0, subMode === 'sim2' ? 2 : 3)
                  .map((varName, cIdx) => (
                    <React.Fragment key={varName}>
                      {cIdx > 0 && <span className="text-xs text-slate-400">+</span>}
                      <input
                        type="number"
                        step="any"
                        value={simMatrix[rIdx][cIdx]}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 0;
                          setSimMatrix((prev) =>
                            prev.map((row, ri) =>
                              ri === rIdx
                                ? row.map((cell, ci) => (ci === cIdx ? v : cell))
                                : row
                            )
                          );
                        }}
                        className="w-16 sm:w-20 h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 text-center font-mono text-xs"
                      />
                      <span className="text-xs font-mono font-semibold text-slate-600 dark:text-zinc-300">
                        {varName}
                      </span>
                    </React.Fragment>
                  ))}
                <span className="text-xs font-bold text-slate-500">=</span>
                <input
                  type="number"
                  step="any"
                  value={simRhs[rIdx]}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 0;
                    setSimRhs((prev) => prev.map((n, ri) => (ri === rIdx ? v : n)));
                  }}
                  className="w-20 h-9 rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-2 text-center font-mono text-xs font-semibold"
                />
              </div>
            ))}
          </div>
        )}
      </ToolCard>

      <ToolCard className="lg:col-span-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Solution Roots
        </h3>

        {subMode === 'quad' && (
          <div className="space-y-2.5">
            {quadResult.roots.length === 0 ? (
              <div className="text-xs text-rose-500 font-medium">
                No variable term (degenerate equation).
              </div>
            ) : (
              quadResult.roots.map((root, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      x{idx + 1}
                    </div>
                    <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-50">
                      {renderRoot(root)}
                    </div>
                  </div>
                  <CopyChip text={formatComplexRect(root)} />
                </div>
              ))
            )}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-2 text-xs font-mono text-slate-600 dark:text-zinc-300 space-y-1">
              <div>Discriminant (Δ) = {formatNumberDisplay(quadResult.discriminant, 'NORM')}</div>
              {quadResult.vertex && (
                <div>
                  Vertex = ({formatNumberDisplay(quadResult.vertex.x, 'NORM')},{' '}
                  {formatNumberDisplay(quadResult.vertex.y, 'NORM')})
                </div>
              )}
            </div>
          </div>
        )}

        {subMode === 'cubic' && (
          <div className="space-y-2.5">
            {cubicResult.map((root, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5"
              >
                <div>
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    x{idx + 1}
                  </div>
                  <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-50">
                    {renderRoot(root)}
                  </div>
                </div>
                <CopyChip text={formatComplexRect(root)} />
              </div>
            ))}
          </div>
        )}

        {(subMode === 'sim2' || subMode === 'sim3') && (
          <div className="space-y-2.5">
            {simResult.status !== 'unique' ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold text-amber-700 dark:text-amber-300">
                {simResult.status === 'infinite'
                  ? 'Infinite Solutions (dependent system)'
                  : 'No Solution (inconsistent system)'}
              </div>
            ) : (
              simResult.solutions.map((val, idx) => {
                const name = ['x', 'y', 'z'][idx];
                const frac = toSymbolicOrFraction(val);
                const dec = formatNumberDisplay(val, 'NORM');
                return (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {name}
                      </div>
                      <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-50">
                        {frac ? `${dec}  (${frac})` : dec}
                      </div>
                    </div>
                    <CopyChip text={dec} />
                  </div>
                );
              })
            )}
          </div>
        )}
      </ToolCard>
    </div>
  );
}

// ============================================================================
// 7: STATISTICS & LINEAR REGRESSION (STAT)
// ============================================================================

export function StatsModePanel() {
  const [statType, setStatType] = useState<'1var' | '2var'>('1var');
  const [rawList, setRawList] = useState('12, 15, 18, 22, 22, 25, 29, 31, 35');
  const [points, setPoints] = useState<Array<{ x: string; y: string }>>([
    { x: '1', y: '2.1' },
    { x: '2', y: '3.9' },
    { x: '3', y: '6.2' },
    { x: '4', y: '7.8' },
  ]);
  const [predictX, setPredictX] = useState('5');

  const oneVarRes = useMemo(() => {
    try {
      const nums = rawList
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => ({ x: Number(s), freq: 1 }));
      return { ok: true as const, data: computeOneVarStats(nums) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : 'Invalid data' };
    }
  }, [rawList]);

  const twoVarRes = useMemo(() => {
    try {
      const valid = points
        .filter((p) => p.x.trim() !== '' && p.y.trim() !== '')
        .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
      return { ok: true as const, data: computeLinearRegression(valid) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : 'Invalid points' };
    }
  }, [points]);

  return (
    <div className="space-y-5">
      <ToolCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setStatType('1var')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                statType === '1var'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
              }`}
            >
              1-Variable Statistics
            </button>
            <button
              type="button"
              onClick={() => setStatType('2var')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                statType === '2var'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
              }`}
            >
              2-Var Linear Regression (y = a + bx)
            </button>
          </div>
        </div>

        {statType === '1var' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                Enter values separated by comma, space, or new line
              </span>
              <button
                type="button"
                onClick={() => setRawList('')}
                className="text-xs text-rose-500 hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <Eraser className="w-3 h-3" /> Clear
              </button>
            </div>
            <textarea
              rows={3}
              value={rawList}
              onChange={(e) => setRawList(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 p-3 font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {points.map((pt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400 w-5">
                    #{idx + 1}
                  </span>
                  <input
                    type="number"
                    step="any"
                    placeholder="X"
                    value={pt.x}
                    onChange={(e) =>
                      setPoints((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, x: e.target.value } : p))
                      )
                    }
                    className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 font-mono text-xs"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Y"
                    value={pt.y}
                    onChange={(e) =>
                      setPoints((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, y: e.target.value } : p))
                      )
                    }
                    className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={points.length <= 2}
                    onClick={() =>
                      setPoints((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1.5 text-slate-400 hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <ToolButton
              variant="secondary"
              onClick={() => setPoints((prev) => [...prev, { x: '', y: '' }])}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Point</span>
            </ToolButton>
          </div>
        )}
      </ToolCard>

      {statType === '1var' ? (
        <ToolCard>
          {!oneVarRes.ok ? (
            <p className="text-xs text-rose-500 font-medium">{oneVarRes.error}</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {[
                { label: 'Mean (x̄)', val: oneVarRes.data.mean },
                { label: 'Sample SD (sx)', val: oneVarRes.data.sampleSd },
                { label: 'Pop SD (σx)', val: oneVarRes.data.popSd },
                { label: 'Count (n)', val: oneVarRes.data.n },
                { label: 'Sum (Σx)', val: oneVarRes.data.sum },
                { label: 'Sum Sq (Σx²)', val: oneVarRes.data.sumSq },
                { label: 'Median', val: oneVarRes.data.median },
                { label: 'Q1 / Q3', val: `${oneVarRes.data.q1} / ${oneVarRes.data.q3}` },
                { label: 'Min / Max', val: `${oneVarRes.data.min} / ${oneVarRes.data.max}` },
                { label: 'Sample Var (s²)', val: oneVarRes.data.sampleVar },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2"
                >
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {stat.label}
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                    {typeof stat.val === 'number'
                      ? formatNumberDisplay(stat.val, 'NORM')
                      : stat.val}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ToolCard>
      ) : (
        <ToolCard className="space-y-3">
          {!twoVarRes.ok ? (
            <p className="text-xs text-rose-500 font-medium">{twoVarRes.error}</p>
          ) : (
            <>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Best-Fit Regression Equation
                  </div>
                  <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-50">
                    y = {formatNumberDisplay(twoVarRes.data.a, 'NORM')} +{' '}
                    {formatNumberDisplay(twoVarRes.data.b, 'NORM')}x
                  </div>
                </div>
                <CopyChip
                  text={`y = ${formatNumberDisplay(twoVarRes.data.a, 'NORM')} + ${formatNumberDisplay(twoVarRes.data.b, 'NORM')}x`}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Intercept (a)', val: twoVarRes.data.a },
                  { label: 'Slope (b)', val: twoVarRes.data.b },
                  { label: 'Correlation (r)', val: twoVarRes.data.r },
                  { label: 'R² (Fit)', val: twoVarRes.data.r2 },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-2"
                  >
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {m.label}
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {formatNumberDisplay(m.val, 'NORM')}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-medium text-slate-600 dark:text-zinc-300">
                  Predict ŷ for x =
                </span>
                <input
                  type="number"
                  step="any"
                  value={predictX}
                  onChange={(e) => setPredictX(e.target.value)}
                  className="h-8 w-24 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 font-mono text-xs"
                />
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  ŷ ={' '}
                  {formatNumberDisplay(
                    twoVarRes.data.a + twoVarRes.data.b * (Number(predictX) || 0),
                    'NORM'
                  )}
                </span>
              </div>
            </>
          )}
        </ToolCard>
      )}
    </div>
  );
}

// ============================================================================
// 8: TABLE GENERATOR (f(x) & g(x) + Sparkline Graph)
// ============================================================================

export function TableModePanel({ angleUnit }: { angleUnit: AngleUnit }) {
  const [fxExpr, setFxExpr] = useState('X^2 - 2*X - 3');
  const [gxExpr, setGxExpr] = useState('2*X + 1');
  const [startStr, setStartStr] = useState('-3');
  const [endStr, setEndStr] = useState('5');
  const [stepStr, setStepStr] = useState('1');

  const tableOutput = useMemo(() => {
    const start = Number(startStr);
    const end = Number(endStr);
    const step = Number(stepStr);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step <= 0) {
      return { ok: false as const, error: 'Step must be a positive number' };
    }
    const totalSteps = Math.floor((end - start) / step) + 1;
    if (totalSteps > 120 || totalSteps < 1) {
      return { ok: false as const, error: 'Range must produce 1 to 120 rows' };
    }

    const rows: Array<{ x: number; fx: string; gx: string; fxNum: number | null }> = [];
    for (let i = 0; i < totalSteps; i++) {
      const x = Number((start + i * step).toPrecision(10));
      let fx = 'Error';
      let fxNum: number | null = null;
      try {
        const val = evaluateScientificExpression(fxExpr, {
          angleUnit,
          ans: 0,
          preAns: 0,
          vars: { X: x },
        });
        fx = formatNumberDisplay(val, 'NORM');
        fxNum = val;
      } catch {
        fx = 'Error';
      }

      let gx = '—';
      if (gxExpr.trim()) {
        try {
          const gVal = evaluateScientificExpression(gxExpr, {
            angleUnit,
            ans: 0,
            preAns: 0,
            vars: { X: x },
          });
          gx = formatNumberDisplay(gVal, 'NORM');
        } catch {
          gx = 'Error';
        }
      }

      rows.push({ x, fx, gx, fxNum });
    }
    return { ok: true as const, rows };
  }, [fxExpr, gxExpr, startStr, endStr, stepStr, angleUnit]);

  const sparklinePath = useMemo(() => {
    if (!tableOutput.ok) return null;
    const valid = tableOutput.rows.filter((r) => r.fxNum !== null);
    if (valid.length < 2) return null;
    const ys = valid.map((r) => r.fxNum as number);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanY = maxY - minY || 1;
    const W = 320;
    const H = 100;
    const pad = 10;

    return valid
      .map((r, idx) => {
        const px = pad + (idx / (valid.length - 1)) * (W - pad * 2);
        const py = H - pad - (((r.fxNum as number) - minY) / spanY) * (H - pad * 2);
        return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
  }, [tableOutput]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <ToolCard className="lg:col-span-5 space-y-3.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
          Function Table Generator ({angleUnit})
        </h2>

        <label className="block space-y-1">
          <span className="text-xs font-mono font-semibold text-emerald-600">
            f(X) =
          </span>
          <input
            type="text"
            value={fxExpr}
            onChange={(e) => setFxExpr(e.target.value)}
            placeholder="e.g. X^2 + 2*X - 3"
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 font-mono text-xs text-slate-900 dark:text-zinc-100"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-mono font-semibold text-sky-600">
            g(X) = (optional)
          </span>
          <input
            type="text"
            value={gxExpr}
            onChange={(e) => setGxExpr(e.target.value)}
            placeholder="e.g. sin(X)"
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 font-mono text-xs text-slate-900 dark:text-zinc-100"
          />
        </label>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Start', val: startStr, set: setStartStr },
            { label: 'End', val: endStr, set: setEndStr },
            { label: 'Step', val: stepStr, set: setStepStr },
          ].map((b) => (
            <label key={b.label} className="space-y-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {b.label}
              </span>
              <input
                type="number"
                step="any"
                value={b.val}
                onChange={(e) => b.set(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 text-center font-mono text-xs"
              />
            </label>
          ))}
        </div>

        {sparklinePath && (
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 p-2.5">
            <div className="text-[10px] font-semibold text-slate-400 uppercase mb-1">
              f(X) Curve Preview
            </div>
            <svg viewBox="0 0 320 100" className="w-full h-24">
              <path
                d={sparklinePath}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}
      </ToolCard>

      <ToolCard className="lg:col-span-7 overflow-hidden p-0">
        {!tableOutput.ok ? (
          <div className="p-5 text-xs text-rose-500 font-medium">{tableOutput.error}</div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                <tr>
                  <th className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-700">
                    X
                  </th>
                  <th className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-700 text-emerald-600 dark:text-emerald-400">
                    f(X)
                  </th>
                  {gxExpr.trim() && (
                    <th className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-700 text-sky-600 dark:text-sky-400">
                      g(X)
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                {tableOutput.rows.map((r, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50 dark:hover:bg-zinc-800/40"
                  >
                    <td className="px-4 py-2 font-semibold">{r.x}</td>
                    <td className="px-4 py-2">{r.fx}</td>
                    {gxExpr.trim() && <td className="px-4 py-2">{r.gx}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolCard>
    </div>
  );
}
