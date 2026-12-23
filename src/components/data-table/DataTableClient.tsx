'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type ColumnVisibilityState,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCopy,
  Columns3,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  Plus,
  Printer,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { ToolButton, ToolCard, ToolPageContainer, ToolPageHeader, ToolToast } from '@/components/ui/ToolUI';
import { UrlImportInput } from '@/components/ui/UrlImportInput';
import {
  collectColumns,
  computeNumericColumnStats,
  countEmptyCells,
  deduplicateRows,
  exportToCsv,
  exportToJson,
  exportToXlsx,
  formatAsMarkdownTable,
  formatAsSqlInserts,
  parseDataFile,
  parseRawTextData,
  SALES_CSV_SAMPLE,
  trimRowsWhitespace,
  USERS_JSON_SAMPLE,
  type DataFormat,
  type DataRow,
  type ParsedDataResult,
} from '@/utils/dataTableParser';

type DensityMode = 'compact' | 'normal' | 'comfortable';
type InputTab = 'upload' | 'paste' | 'url';

interface TableRowRecord {
  __rowIndex: number;
  data: DataRow;
}

const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

const columnHelper = createColumnHelper<typeof features, TableRowRecord>();

const DENSITY_CELL_CLASSES: Record<DensityMode, string> = {
  compact: 'px-2.5 py-1.5 text-xs',
  normal: 'px-3.5 py-2.5 text-xs sm:text-sm',
  comfortable: 'px-4 py-3.5 text-sm',
};

const DENSITY_HEADER_CLASSES: Record<DensityMode, string> = {
  compact: 'px-2.5 py-2 text-[11px]',
  normal: 'px-3.5 py-2.5 text-xs',
  comfortable: 'px-4 py-3 text-xs',
};

function formatStatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function DataTableClient() {
  // Loaded dataset state
  const [sheets, setSheets] = useState<Record<string, DataRow[]>>({});
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [sourceFormat, setSourceFormat] = useState<DataFormat | null>(null);

  // Input switcher state
  const [showInputPanel, setShowInputPanel] = useState(true);
  const [inputTab, setInputTab] = useState<InputTab>('upload');
  const [rawPasteText, setRawPasteText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Table controls state
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  });
  const [showAllRows, setShowAllRows] = useState(false);
  const [density, setDensity] = useState<DensityMode>('normal');

  // UI popovers & panels
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showNumericStats, setShowNumericStats] = useState(false);
  const [sqlTableName, setSqlTableName] = useState('exported_data');
  const [showSqlPrompt, setShowSqlPrompt] = useState(false);

  // Inline editing state
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; column: string } | null>(
    null
  );
  const [editingValue, setEditingValue] = useState('');

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const columnsMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const hasData = sheetNames.length > 0 && Boolean(activeSheet);

  const showToast = useCallback((message: string) => {
    setToast({ message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        columnsMenuRef.current &&
        !columnsMenuRef.current.contains(e.target as Node)
      ) {
        setShowColumnsMenu(false);
      }
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setShowExportMenu(false);
        setShowSqlPrompt(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const applyParsedResult = useCallback(
    (result: ParsedDataResult, label: string) => {
      setSheets(result.sheets);
      setSheetNames(result.sheetNames);
      setActiveSheet(result.sheetNames[0]);
      setSourceLabel(label);
      setSourceFormat(result.format);
      setShowInputPanel(false);
      setErrorMsg(null);
      setGlobalFilter('');
      setSorting([]);
      setColumnVisibility({});
      setEditingCell(null);
      setShowAllRows(false);
      setPagination({ pageIndex: 0, pageSize: 25 });
      const firstRows = result.sheets[result.sheetNames[0]] ?? [];
      showToast(
        `Loaded ${firstRows.length.toLocaleString()} row${firstRows.length === 1 ? '' : 's'} (${result.format.toUpperCase()})`
      );
    },
    [showToast]
  );

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsParsing(true);
    setErrorMsg(null);
    try {
      const parsed = await parseDataFile(file);
      applyParsedResult(parsed, file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleParseRawText = () => {
    setErrorMsg(null);
    try {
      const parsed = parseRawTextData(rawPasteText);
      applyParsedResult(parsed, 'Pasted Data');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse pasted data.');
    }
  };

  const handleLoadSample = (kind: 'sales-csv' | 'users-json') => {
    setErrorMsg(null);
    try {
      if (kind === 'sales-csv') {
        const parsed = parseRawTextData(SALES_CSV_SAMPLE, 'csv');
        applyParsedResult(parsed, 'Sales CSV Sample');
      } else {
        const parsed = parseRawTextData(USERS_JSON_SAMPLE, 'json');
        applyParsedResult(parsed, 'Users JSON Sample');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load sample.');
    }
  };

  const handleSwitchSheet = (sheetName: string) => {
    setActiveSheet(sheetName);
    setGlobalFilter('');
    setSorting([]);
    setColumnVisibility({});
    setEditingCell(null);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const activeRows = useMemo(
    () => (activeSheet ? sheets[activeSheet] ?? [] : []),
    [sheets, activeSheet]
  );

  const activeColumns = useMemo(() => collectColumns(activeRows), [activeRows]);

  const tableData = useMemo<TableRowRecord[]>(
    () => activeRows.map((data, idx) => ({ __rowIndex: idx, data })),
    [activeRows]
  );

  const commitCellEdit = useCallback(
    (rowIndex: number, column: string, nextValue: string) => {
      setSheets((prev) => {
        const current = prev[activeSheet] ?? [];
        if (!current[rowIndex]) return prev;
        const updated = [...current];
        updated[rowIndex] = {
          ...updated[rowIndex],
          [column]: nextValue,
        };
        return {
          ...prev,
          [activeSheet]: updated,
        };
      });
      setEditingCell(null);
    },
    [activeSheet]
  );

  const handleDeleteRow = useCallback(
    (rowIndex: number) => {
      setSheets((prev) => {
        const current = prev[activeSheet] ?? [];
        const updated = current.filter((_, idx) => idx !== rowIndex);
        return {
          ...prev,
          [activeSheet]: updated,
        };
      });
      setEditingCell(null);
      showToast('Row deleted');
    },
    [activeSheet, showToast]
  );

  const handleAddRow = () => {
    if (!activeSheet) return;
    const blankRow: DataRow = {};
    for (const col of activeColumns) {
      blankRow[col] = '';
    }
    setSheets((prev) => {
      const current = prev[activeSheet] ?? [];
      return {
        ...prev,
        [activeSheet]: [...current, blankRow],
      };
    });
    showToast('Added blank row at the end of table');
  };

  const columns = useMemo(() => {
    const dataCols = activeColumns.map((colKey) =>
      columnHelper.accessor((row) => row.data[colKey], {
        id: colKey,
        header: () => colKey,
        filterFn: 'includesString',
        sortFn: 'alphanumeric',
        cell: (info) => {
          const rowIndex = info.row.original.__rowIndex;
          const rawVal = info.getValue();
          const displayVal =
            rawVal === null || rawVal === undefined ? '' : String(rawVal);
          const isEditing =
            editingCell?.rowIndex === rowIndex && editingCell?.column === colKey;

          if (isEditing) {
            return (
              <input
                type="text"
                autoFocus
                value={editingValue}
                onChange={(e) => setEditingValue(e.target.value)}
                onBlur={() => commitCellEdit(rowIndex, colKey, editingValue)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitCellEdit(rowIndex, colKey, editingValue);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setEditingCell(null);
                  }
                }}
                aria-label={`Edit ${colKey}`}
                className="w-full min-w-28 rounded-lg border border-emerald-500 bg-white dark:bg-zinc-950 px-2 py-1 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 outline-none ring-2 ring-emerald-500/25"
              />
            );
          }

          return (
            <div
              onDoubleClick={() => {
                setEditingCell({ rowIndex, column: colKey });
                setEditingValue(displayVal);
              }}
              title="Double-click to edit"
              className="min-h-5 max-w-xs truncate cursor-text select-text"
            >
              {displayVal === '' ? (
                <span className="text-slate-300 dark:text-zinc-700 italic text-[11px]">
                  empty
                </span>
              ) : (
                displayVal
              )}
            </div>
          );
        },
      })
    );

    const actionsCol = columnHelper.display({
      id: '__actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: (info) => (
        <button
          type="button"
          onClick={() => handleDeleteRow(info.row.original.__rowIndex)}
          title="Delete row"
          aria-label="Delete row"
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer print:hidden"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      ),
    });

    return [...dataCols, actionsCol];
  }, [activeColumns, editingCell, editingValue, commitCellEdit, handleDeleteRow]);

  const effectivePagination = useMemo<PaginationState>(
    () =>
      showAllRows
        ? { pageIndex: 0, pageSize: Math.max(activeRows.length, 1) }
        : pagination,
    [showAllRows, activeRows.length, pagination]
  );

  const table = useTable({
    features,
    columns,
    data: tableData,
    state: {
      globalFilter,
      sorting,
      columnVisibility,
      pagination: effectivePagination,
    },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter((prev) =>
        typeof updater === 'function' ? updater(prev) : updater
      );
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: (updater) => {
      if (showAllRows) return;
      setPagination((prev) =>
        typeof updater === 'function' ? updater(prev) : updater
      );
    },
  });

  // Filtered & sorted rows for insights & export
  const filteredSortedRows = useMemo(
    () => table.getSortedRowModel().rows.map((r) => r.original.data),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, table.state.globalFilter, table.state.sorting, tableData]
  );

  const visibleColumnIds = useMemo(
    () =>
      table
        .getVisibleLeafColumns()
        .map((c) => c.id)
        .filter((id) => id !== '__actions'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, table.state.columnVisibility, activeColumns]
  );

  const emptyCellsCount = useMemo(
    () => countEmptyCells(filteredSortedRows, visibleColumnIds),
    [filteredSortedRows, visibleColumnIds]
  );

  const numericStats = useMemo(
    () => computeNumericColumnStats(filteredSortedRows, visibleColumnIds),
    [filteredSortedRows, visibleColumnIds]
  );

  // Cleanup actions
  const handleRemoveDuplicates = () => {
    if (!activeSheet) return;
    const { rows: uniqueRows, removedCount } = deduplicateRows(
      activeRows,
      activeColumns
    );
    if (removedCount === 0) {
      showToast('No duplicate rows found');
      return;
    }
    setSheets((prev) => ({ ...prev, [activeSheet]: uniqueRows }));
    showToast(`Removed ${removedCount} duplicate row${removedCount === 1 ? '' : 's'}`);
  };

  const handleTrimWhitespace = () => {
    if (!activeSheet) return;
    const { rows: trimmedRows, trimmedCount } = trimRowsWhitespace(
      activeRows,
      activeColumns
    );
    if (trimmedCount === 0) {
      showToast('All cells are already trimmed');
      return;
    }
    setSheets((prev) => ({ ...prev, [activeSheet]: trimmedRows }));
    showToast(`Trimmed whitespace in ${trimmedCount} cell${trimmedCount === 1 ? '' : 's'}`);
  };

  // Export handlers
  const getBaseFilename = () => {
    const base = sourceLabel
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '');
    return base || 'biswas-box-table';
  };

  const handleCopyMarkdown = async () => {
    const md = formatAsMarkdownTable(filteredSortedRows, visibleColumnIds);
    await navigator.clipboard.writeText(md);
    setShowExportMenu(false);
    showToast(`Copied ${filteredSortedRows.length} rows as Markdown table`);
  };

  const handleCopySql = async () => {
    const sql = formatAsSqlInserts(filteredSortedRows, visibleColumnIds, sqlTableName);
    await navigator.clipboard.writeText(sql);
    setShowSqlPrompt(false);
    setShowExportMenu(false);
    showToast(`Copied ${filteredSortedRows.length} SQL INSERT statements`);
  };

  const handlePrint = () => {
    setShowExportMenu(false);
    window.print();
  };

  const pageCount = Math.max(table.getPageCount(), 1);
  const currentPage = table.state.pagination.pageIndex + 1;

  return (
    <ToolPageContainer className="print:max-w-none print:p-0 print:space-y-2">
      <div className="print:hidden">
        <ToolPageHeader
          title="Universal Data Table"
          description="View, edit, analyze, clean, and convert Excel, CSV, TSV, and JSON files 100% locally in your browser."
          actions={
            hasData ? (
              <ToolButton
                variant={showInputPanel ? 'active' : 'secondary'}
                onClick={() => setShowInputPanel((prev) => !prev)}
              >
                <FolderOpen className="w-4 h-4" />
                <span>{showInputPanel ? 'Hide Input' : 'Load New Data'}</span>
              </ToolButton>
            ) : undefined
          }
        />
      </div>

      {/* Inline Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-300/80 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 print:hidden"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="p-1 rounded-lg hover:bg-rose-200/50 dark:hover:bg-rose-900/40 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Multi-Source Input Area */}
      {showInputPanel && (
        <ToolCard className="space-y-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-1">
              <button
                type="button"
                onClick={() => setInputTab('upload')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  inputTab === 'upload'
                    ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                onClick={() => setInputTab('paste')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  inputTab === 'paste'
                    ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Paste Raw Data</span>
              </button>
              <button
                type="button"
                onClick={() => setInputTab('url')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  inputTab === 'url'
                    ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>From URL</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                Try a sample:
              </span>
              <button
                type="button"
                onClick={() => handleLoadSample('sales-csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Sales CSV Sample</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample('users-json')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Users JSON Sample</span>
              </button>
            </div>
          </div>

          {inputTab === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`group flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition cursor-pointer ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-300/80 dark:border-zinc-700/80 hover:border-emerald-400 dark:hover:border-emerald-600 bg-slate-50/50 dark:bg-zinc-950/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.tsv,.json"
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Table2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                {isParsing
                  ? 'Parsing file locally...'
                  : 'Drop your Excel, CSV, TSV, or JSON file here'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Supports <span className="font-mono">.xlsx</span>,{' '}
                <span className="font-mono">.xls</span>,{' '}
                <span className="font-mono">.csv</span>,{' '}
                <span className="font-mono">.tsv</span>, and{' '}
                <span className="font-mono">.json</span> — zero server uploads
              </p>
            </div>
          ) : inputTab === 'paste' ? (
            <div className="space-y-3">
              <textarea
                rows={7}
                value={rawPasteText}
                onChange={(e) => setRawPasteText(e.target.value)}
                placeholder={`Paste Excel / Google Sheets cells (TSV), CSV, or JSON array here...\n\nExample:\nname,role,score\nAmina,Engineer,95\nTariq,Analyst,89`}
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 p-3.5 font-mono text-xs text-slate-800 dark:text-zinc-200 placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Format is auto-detected (JSON, Tab-separated, or Comma-separated).
                </span>
                <ToolButton
                  variant="primary"
                  onClick={handleParseRawText}
                  disabled={!rawPasteText.trim()}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Parse into Table</span>
                </ToolButton>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-slate-50/60 dark:bg-zinc-950/40 p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Import Table from Public URL
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Load remote <span className="font-mono">.csv</span>, <span className="font-mono">.tsv</span>, <span className="font-mono">.json</span>, <span className="font-mono">.xlsx</span>, or public Google Sheets CSV export links.
                </p>
              </div>
              <UrlImportInput
                placeholder="https://example.com/dataset.csv"
                buttonLabel="Load Table"
                defaultFilename="remote-dataset.csv"
                onImport={async ({ file }) => {
                  setIsParsing(true);
                  setErrorMsg(null);
                  try {
                    const parsed = await parseDataFile(file);
                    applyParsedResult(parsed, file.name);
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'Failed to parse remote file.');
                  } finally {
                    setIsParsing(false);
                  }
                }}
              />
            </div>
          )}
        </ToolCard>
      )}

      {/* Loaded Table Studio */}
      {hasData && (
        <div className="space-y-4">
          {/* Multi-Sheet Switcher */}
          {sheetNames.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 print:hidden">
              {sheetNames.map((name) => {
                const isActive = name === activeSheet;
                const count = sheets[name]?.length ?? 0;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleSwitchSheet(name)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{name}</span>
                    <span className="rounded-md bg-slate-200/70 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-mono">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Main Table Card */}
          <ToolCard className="p-0 overflow-hidden print:border-0 print:shadow-none print:rounded-none">
            {/* Toolbar */}
            <div className="p-4 border-b border-slate-200/80 dark:border-zinc-800/80 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between print:hidden">
              {/* Left: Search + Source Badge */}
              <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-0">
                <div className="relative flex-1 min-w-52 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={globalFilter}
                    onChange={(e) => {
                      setGlobalFilter(e.target.value);
                      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                    }}
                    placeholder="Search across all columns..."
                    aria-label="Global search"
                    className="h-10 w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 pl-9 pr-8 text-xs sm:text-sm text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  {globalFilter && (
                    <button
                      type="button"
                      onClick={() => setGlobalFilter('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {sourceLabel && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                    <span className="uppercase font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                      {sourceFormat}
                    </span>
                    <span className="truncate max-w-36">{sourceLabel}</span>
                  </span>
                )}
              </div>

              {/* Right: Columns, Density, Add Row, Export */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Column Visibility Dropdown */}
                <div className="relative" ref={columnsMenuRef}>
                  <ToolButton
                    variant={showColumnsMenu ? 'active' : 'secondary'}
                    onClick={() => setShowColumnsMenu((prev) => !prev)}
                  >
                    <Columns3 className="w-4 h-4" />
                    <span>Columns</span>
                    <span className="text-[10px] font-mono opacity-75">
                      {visibleColumnIds.length}/{activeColumns.length}
                    </span>
                  </ToolButton>

                  {showColumnsMenu && (
                    <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 shadow-xl z-30">
                      <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 dark:border-zinc-800 mb-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Visible Columns
                        </span>
                        <button
                          type="button"
                          onClick={() => setColumnVisibility({})}
                          className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Show all
                        </button>
                      </div>
                      <div className="max-h-60 overflow-y-auto space-y-0.5">
                        {table
                          .getAllLeafColumns()
                          .filter((col) => col.id !== '__actions')
                          .map((col) => (
                            <label
                              key={col.id}
                              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/70 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={col.getIsVisible()}
                                onChange={col.getToggleVisibilityHandler()}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span className="truncate">{col.id}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Density Toggle */}
                <div
                  className="inline-flex h-10 items-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-1"
                  role="group"
                  aria-label="Table density"
                >
                  {(['compact', 'normal', 'comfortable'] as DensityMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDensity(mode)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition cursor-pointer ${
                          density === mode
                            ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                            : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                        }`}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>

                {/* Add Row */}
                <ToolButton variant="secondary" onClick={handleAddRow}>
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Add Row</span>
                </ToolButton>

                {/* Export Dropdown */}
                <div className="relative" ref={exportMenuRef}>
                  <ToolButton
                    variant="primary"
                    onClick={() => setShowExportMenu((prev) => !prev)}
                  >
                    <Download className="w-4 h-4" />
                    <span>Export</span>
                  </ToolButton>

                  {showExportMenu && (
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5 shadow-xl z-30 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          exportToXlsx(
                            filteredSortedRows,
                            visibleColumnIds,
                            activeSheet,
                            `${getBaseFilename()}.xlsx`
                          );
                          setShowExportMenu(false);
                          showToast('Downloaded .xlsx workbook');
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Download as .xlsx (Excel)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          exportToCsv(
                            filteredSortedRows,
                            visibleColumnIds,
                            `${getBaseFilename()}.csv`
                          );
                          setShowExportMenu(false);
                          showToast('Downloaded .csv file');
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        <span>Download as .csv</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          exportToJson(
                            filteredSortedRows,
                            visibleColumnIds,
                            `${getBaseFilename()}.json`
                          );
                          setShowExportMenu(false);
                          showToast('Downloaded .json file');
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition cursor-pointer"
                      >
                        <FileJson className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>Download as .json</span>
                      </button>

                      <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />

                      <button
                        type="button"
                        onClick={() => void handleCopyMarkdown()}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition cursor-pointer"
                      >
                        <ClipboardCopy className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                        <span>Copy as Markdown Table</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowSqlPrompt((prev) => !prev)}
                        className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Database className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                          <span>Copy as SQL INSERT</span>
                        </span>
                      </button>

                      {showSqlPrompt && (
                        <div className="mx-1.5 my-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/70 p-2.5 space-y-2">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                            SQL Table Name
                          </label>
                          <input
                            type="text"
                            value={sqlTableName}
                            onChange={(e) => setSqlTableName(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleCopySql()}
                            className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white py-1.5 text-xs font-semibold transition cursor-pointer"
                          >
                            Copy SQL Statements
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handlePrint}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition cursor-pointer"
                      >
                        <Printer className="w-4 h-4 text-slate-600 dark:text-zinc-400" />
                        <span>Clean Print View</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Smart Data Insights & Cleanup Bar */}
            <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-zinc-950/50 border-b border-slate-200/80 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 px-2.5 py-1 text-slate-600 dark:text-zinc-300">
                  <span className="text-slate-400 dark:text-zinc-500">Total:</span>
                  <strong className="font-mono text-slate-900 dark:text-zinc-100">
                    {activeRows.length.toLocaleString()}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 px-2.5 py-1 text-slate-600 dark:text-zinc-300">
                  <span className="text-slate-400 dark:text-zinc-500">Filtered:</span>
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                    {filteredSortedRows.length.toLocaleString()}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 px-2.5 py-1 text-slate-600 dark:text-zinc-300">
                  <span className="text-slate-400 dark:text-zinc-500">Columns:</span>
                  <strong className="font-mono text-slate-900 dark:text-zinc-100">
                    {visibleColumnIds.length}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 px-2.5 py-1 text-slate-600 dark:text-zinc-300">
                  <span className="text-slate-400 dark:text-zinc-500">Empty Cells:</span>
                  <strong className="font-mono text-slate-900 dark:text-zinc-100">
                    {emptyCellsCount.toLocaleString()}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {numericStats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowNumericStats((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                      showNumericStats
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Numeric Summary ({numericStats.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRemoveDuplicates}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Remove Duplicates</span>
                </button>

                <button
                  type="button"
                  onClick={handleTrimWhitespace}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Trim Whitespace</span>
                </button>
              </div>
            </div>

            {/* Toggleable Numeric Summary Strip */}
            {showNumericStats && numericStats.length > 0 && (
              <div className="px-4 py-3 bg-emerald-500/5 border-b border-slate-200/80 dark:border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 print:hidden">
                {numericStats.map((stat) => (
                  <div
                    key={stat.column}
                    className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                  >
                    <div className="font-semibold text-slate-800 dark:text-zinc-100 truncate mb-1">
                      {stat.column}
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                      <span>
                        Sum:{' '}
                        <strong className="font-mono text-slate-800 dark:text-zinc-200">
                          {formatStatNumber(stat.sum)}
                        </strong>
                      </span>
                      <span>
                        Avg:{' '}
                        <strong className="font-mono text-slate-800 dark:text-zinc-200">
                          {formatStatNumber(stat.average)}
                        </strong>
                      </span>
                      <span>
                        Min:{' '}
                        <strong className="font-mono text-slate-800 dark:text-zinc-200">
                          {formatStatNumber(stat.min)}
                        </strong>
                      </span>
                      <span>
                        Max:{' '}
                        <strong className="font-mono text-slate-800 dark:text-zinc-200">
                          {formatStatNumber(stat.max)}
                        </strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Print-Only Header */}
            <div className="hidden print:block px-4 py-2 border-b border-slate-300">
              <h2 className="text-base font-bold text-slate-900">
                {sourceLabel || 'Data Table'} {sheetNames.length > 1 ? `— ${activeSheet}` : ''}
              </h2>
              <p className="text-xs text-slate-600">
                {filteredSortedRows.length} rows · {visibleColumnIds.length} columns
              </p>
            </div>

            {/* Responsive Horizontal Scroll Table with Sticky Header */}
            <div className="relative overflow-x-auto max-h-[65vh] print:max-h-none print:overflow-visible">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-zinc-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-zinc-800">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => {
                        const isActions = header.column.id === '__actions';
                        const sorted = header.column.getIsSorted();
                        return (
                          <th
                            key={header.id}
                            scope="col"
                            className={`font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-300 whitespace-nowrap select-none ${
                              DENSITY_HEADER_CLASSES[density]
                            } ${isActions ? 'w-10 text-right print:hidden' : ''}`}
                          >
                            {header.isPlaceholder ? null : isActions ? (
                              <table.FlexRender header={header} />
                            ) : (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className="inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
                              >
                                <table.FlexRender header={header} />
                                {sorted === 'asc' ? (
                                  <ArrowUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : sorted === 'desc' ? (
                                  <ArrowDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <ArrowUpDown className="w-3 h-3 opacity-35" />
                                )}
                              </button>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-zinc-800/70">
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(visibleColumnIds.length + 1, 1)}
                        className="px-4 py-12 text-center text-sm text-slate-500 dark:text-zinc-400"
                      >
                        No matching rows found. Try clearing your search filter.
                      </td>
                    </tr>
                  ) : (
                    table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50/90 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td
                            key={cell.id}
                            className={`text-slate-700 dark:text-zinc-200 align-middle ${
                              DENSITY_CELL_CLASSES[density]
                            } ${
                              cell.column.id === '__actions'
                                ? 'text-right print:hidden'
                                : ''
                            }`}
                          >
                            <table.FlexRender cell={cell} />
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-slate-200/80 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-zinc-300 print:hidden">
              <div className="flex items-center gap-2">
                <span>Rows per page:</span>
                <select
                  aria-label="Rows per page"
                  value={showAllRows ? 'all' : String(pagination.pageSize)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'all') {
                      setShowAllRows(true);
                    } else {
                      setShowAllRows(false);
                      setPagination({ pageIndex: 0, pageSize: Number(val) });
                    }
                  }}
                  className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-1 text-xs font-medium text-slate-800 dark:text-zinc-100 focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="all">All ({activeRows.length})</option>
                </select>
                <span className="hidden sm:inline text-slate-400 dark:text-zinc-500">
                  · Double-click any cell to edit
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="mr-2 font-medium">
                  Page <span className="font-mono">{currentPage}</span> of{' '}
                  <span className="font-mono">{pageCount}</span>
                </span>
                <button
                  type="button"
                  onClick={() => table.setPageIndex(0)}
                  disabled={!table.getCanPreviousPage() || showAllRows}
                  aria-label="First page"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage() || showAllRows}
                  aria-label="Previous page"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage() || showAllRows}
                  aria-label="Next page"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => table.setPageIndex(pageCount - 1)}
                  disabled={!table.getCanNextPage() || showAllRows}
                  aria-label="Last page"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ToolCard>
        </div>
      )}

      <ToolToast message={toast?.message ?? null} />
    </ToolPageContainer>
  );
}
