'use client';

import React, { useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ToolButton, ToolCard } from '@/components/ui/ToolUI';
import { UrlImportInput } from '@/components/ui/UrlImportInput';
import {
  extractDocumentBlocksFromFile,
  extractMarkdownOrTextBlocks,
  renderDocumentBlocksToPdf,
  type DocToPdfOptions,
  type ParsedDocumentResult,
} from '@/utils/docToPdfUtils';
import { downloadUint8Pdf, formatPdfError } from '@/utils/pdfProcessor';

type SourceMode = 'file' | 'text';

export function DocsToPdfTab() {
  const [sourceMode, setSourceMode] = useState<SourceMode>('file');
  const [parsedDoc, setParsedDoc] = useState<ParsedDocumentResult | null>(null);
  const [rawText, setRawText] = useState('');
  const [textFormat, setTextFormat] = useState<'txt' | 'md'>('md');
  const [isLoading, setIsLoading] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [options, setOptions] = useState<DocToPdfOptions>({
    pageSize: 'A4',
    orientation: 'portrait',
    fontSize: 12,
    includeHeaderFooter: true,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLoadFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const result = await extractDocumentBlocksFromFile(file);
      if (result.blocks.length === 0) {
        throw new Error('The selected file appears to have no readable text or tables.');
      }
      setParsedDoc(result);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleConvertToPdf = async () => {
    setErrorMsg(null);
    setIsConverting(true);
    try {
      let blocks = parsedDoc?.blocks ?? [];
      let baseTitle = parsedDoc?.sourceName || 'biswas-box-document';

      if (sourceMode === 'text') {
        if (!rawText.trim()) {
          throw new Error('Please enter some text or Markdown to convert.');
        }
        blocks = extractMarkdownOrTextBlocks(rawText, textFormat === 'md');
        baseTitle = textFormat === 'md' ? 'markdown-document' : 'text-document';
      } else if (blocks.length === 0) {
        throw new Error('Please load a document file first.');
      }

      const pdfBytes = await renderDocumentBlocksToPdf(blocks, {
        ...options,
        title: baseTitle,
      });

      const outName = `${baseTitle.replace(/\.[^/.]+$/, '') || 'document'}.pdf`;
      downloadUint8Pdf(pdfBytes, outName);
    } catch (err) {
      setErrorMsg(formatPdfError(err));
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.doc,.pptx,.xlsx,.xls,.csv,.tsv,.txt,.md,.html,.htm,.json"
        onChange={(e) => {
          void handleLoadFile(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Source Switcher */}
      <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => setSourceMode('file')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            sourceMode === 'file'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Document</span>
        </button>
        <button
          type="button"
          onClick={() => setSourceMode('text')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            sourceMode === 'text'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Write / Paste Text</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Input & Extracted Preview */}
        <div className="lg:col-span-7 space-y-4">
          {sourceMode === 'file' ? (
            !parsedDoc ? (
              <div className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/90 hover:border-emerald-400 p-10 sm:p-12 text-center transition cursor-pointer"
                >
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                    {isLoading ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-6 h-6" />
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-zinc-100">
                    Convert Docs, PPT, Spreadsheets &amp; Text to PDF
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                    Supports <span className="font-mono">.docx</span>,{' '}
                    <span className="font-mono">.doc</span>,{' '}
                    <span className="font-mono">.pptx</span>,{' '}
                    <span className="font-mono">.xlsx</span>,{' '}
                    <span className="font-mono">.csv</span>,{' '}
                    <span className="font-mono">.txt</span>,{' '}
                    <span className="font-mono">.md</span>,{' '}
                    <span className="font-mono">.html</span>, and{' '}
                    <span className="font-mono">.json</span>
                  </p>
                  <div className="mt-4">
                    <ToolButton variant="primary" disabled={isLoading}>
                      <Upload className="w-4 h-4" />
                      <span>{isLoading ? 'Reading Document...' : 'Choose File'}</span>
                    </ToolButton>
                  </div>
                </div>

                <ToolCard className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    Or Load Document from URL
                  </div>
                  <UrlImportInput
                    placeholder="https://example.com/notes.md"
                    buttonLabel="Load File"
                    defaultFilename="document.txt"
                    onImport={async ({ file }) => {
                      await handleLoadFile(file);
                    }}
                  />
                </ToolCard>
              </div>
            ) : (
              <ToolCard className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Presentation className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {parsedDoc.sourceName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400">
                        {parsedDoc.formatLabel} · {parsedDoc.blocks.length} blocks ·{' '}
                        {parsedDoc.wordCount.toLocaleString()} words
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <ToolButton onClick={() => fileInputRef.current?.click()}>
                      Replace
                    </ToolButton>
                    <ToolButton variant="danger" onClick={() => setParsedDoc(null)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </ToolButton>
                  </div>
                </div>

                {/* Content Preview */}
                <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 p-4 space-y-2 text-xs text-slate-700 dark:text-zinc-300">
                  {parsedDoc.blocks.slice(0, 30).map((b, i) => {
                    if (b.type === 'pageBreak') {
                      return (
                        <div
                          key={i}
                          className="border-t border-dashed border-slate-300 dark:border-zinc-700 my-2 pt-1 text-[10px] text-slate-400"
                        >
                          — Page / Slide Break —
                        </div>
                      );
                    }
                    if (b.type === 'table') {
                      return (
                        <div key={i} className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                          [Table: {b.rows.length} rows × {b.rows[0]?.length ?? 0} columns]
                        </div>
                      );
                    }
                    return (
                      <div
                        key={i}
                        className={
                          b.type === 'h1'
                            ? 'text-sm font-bold text-slate-900 dark:text-zinc-100'
                            : b.type === 'h2' || b.type === 'h3'
                            ? 'text-xs font-semibold text-slate-900 dark:text-zinc-100'
                            : b.type === 'bullet'
                            ? 'pl-3'
                            : ''
                        }
                      >
                        {b.type === 'bullet' ? `• ${b.text}` : b.text}
                      </div>
                    );
                  })}
                  {parsedDoc.blocks.length > 30 && (
                    <div className="text-[11px] text-slate-400 pt-1">
                      ...and {parsedDoc.blocks.length - 30} more blocks
                    </div>
                  )}
                </div>
              </ToolCard>
            )
          ) : (
            <ToolCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                  Text / Markdown Content
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-800 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTextFormat('md')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      textFormat === 'md'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextFormat('txt')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      textFormat === 'txt'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Plain Text
                  </button>
                </div>
              </div>

              <textarea
                rows={12}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`# Document Title\n\nWrite or paste English or Bangla text here...\n\n- Bullet point 1\n- Bullet point 2`}
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 p-3.5 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </ToolCard>
          )}
        </div>

        {/* Right: PDF Layout Settings & Export */}
        <ToolCard className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              PDF Export Settings
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 dark:text-zinc-300">Page Size</span>
              <select
                value={options.pageSize}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, pageSize: e.target.value as 'A4' | 'Letter' }))
                }
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3 text-xs text-slate-900 dark:text-zinc-100"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Letter">US Letter</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-600 dark:text-zinc-300">Orientation</span>
              <select
                value={options.orientation}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    orientation: e.target.value as 'portrait' | 'landscape',
                  }))
                }
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 px-3 text-xs text-slate-900 dark:text-zinc-100"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="font-medium text-slate-600 dark:text-zinc-300">Base Font Size</span>
              <span className="font-mono text-slate-500">{options.fontSize} pt</span>
            </div>
            <input
              type="range"
              min={9}
              max={18}
              value={options.fontSize}
              onChange={(e) =>
                setOptions((o) => ({ ...o, fontSize: Number(e.target.value) }))
              }
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={options.includeHeaderFooter}
              onChange={(e) =>
                setOptions((o) => ({ ...o, includeHeaderFooter: e.target.checked }))
              }
              className="rounded accent-emerald-600"
            />
            <span>Include document title header &amp; page numbers</span>
          </label>

          <ToolButton
            variant="primary"
            className="w-full h-11"
            disabled={
              isConverting ||
              (sourceMode === 'file' ? !parsedDoc : !rawText.trim())
            }
            onClick={() => void handleConvertToPdf()}
          >
            {isConverting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Convert &amp; Download PDF</span>
              </>
            )}
          </ToolButton>
        </ToolCard>
      </div>
    </div>
  );
}
