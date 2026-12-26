import JSZip from 'jszip';
import Papa from 'papaparse';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';

export type DocumentBlock =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'code'; text: string }
  | { type: 'table'; rows: string[][] }
  | { type: 'pageBreak' };

export interface ParsedDocumentResult {
  sourceName: string;
  formatLabel: string;
  blocks: DocumentBlock[];
  wordCount: number;
}

export interface DocToPdfOptions {
  pageSize: 'A4' | 'Letter';
  orientation: 'portrait' | 'landscape';
  fontSize: number;
  includeHeaderFooter: boolean;
  title?: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num: string) => String.fromCharCode(Number.parseInt(num, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    );
}

function countWords(blocks: DocumentBlock[]): number {
  let count = 0;
  for (const b of blocks) {
    if (b.type === 'pageBreak') continue;
    if (b.type === 'table') {
      for (const row of b.rows) {
        for (const cell of row) {
          const words = cell.trim().split(/\s+/).filter(Boolean);
          count += words.length;
        }
      }
    } else {
      const words = b.text.trim().split(/\s+/).filter(Boolean);
      count += words.length;
    }
  }
  return count;
}

export function extractDocxBlocksFromXml(xml: string): DocumentBlock[] {
  const blocks: DocumentBlock[] = [];

  // Extract tables or paragraphs in document order
  const bodyMatch = /<w:body[^>]*>([\s\S]*?)<\/w:body>/i.exec(xml);
  const body = bodyMatch ? bodyMatch[1] : xml;

  // Match top-level <w:p> or <w:tbl> blocks
  const tokenRegex = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>/gi;
  let match: RegExpExecArray | null = tokenRegex.exec(body);

  while (match) {
    const chunk = match[0];
    if (chunk.startsWith('<w:tbl')) {
      const rows: string[][] = [];
      const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/gi;
      let trMatch = trRegex.exec(chunk);
      while (trMatch) {
        const rowCells: string[] = [];
        const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/gi;
        let tcMatch = tcRegex.exec(trMatch[0]);
        while (tcMatch) {
          const texts: string[] = [];
          const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi;
          let tMatch = tRegex.exec(tcMatch[0]);
          while (tMatch) {
            texts.push(decodeXmlEntities(tMatch[1]));
            tMatch = tRegex.exec(tcMatch[0]);
          }
          rowCells.push(texts.join('').trim());
          tcMatch = tcRegex.exec(trMatch[0]);
        }
        if (rowCells.some((c) => c.length > 0)) {
          rows.push(rowCells);
        }
        trMatch = trRegex.exec(chunk);
      }
      if (rows.length > 0) {
        blocks.push({ type: 'table', rows });
      }
    } else {
      const styleMatch = /<w:pStyle\s+w:val="([^"]+)"/i.exec(chunk);
      const style = styleMatch?.[1]?.toLowerCase() ?? '';
      const hasNumPr = /<w:numPr\b/i.test(chunk);

      const texts: string[] = [];
      const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/gi;
      let tMatch = tRegex.exec(chunk);
      while (tMatch) {
        if (tMatch[0].startsWith('<w:tab')) texts.push('  ');
        else if (tMatch[0].startsWith('<w:br')) texts.push('\n');
        else if (tMatch[1] !== undefined) texts.push(decodeXmlEntities(tMatch[1]));
        tMatch = tRegex.exec(chunk);
      }

      const line = texts.join('').trim();
      if (line) {
        if (style.includes('heading1') || style === 'title') {
          blocks.push({ type: 'h1', text: line });
        } else if (style.includes('heading2') || style === 'subtitle') {
          blocks.push({ type: 'h2', text: line });
        } else if (style.includes('heading3')) {
          blocks.push({ type: 'h3', text: line });
        } else if (hasNumPr || style.includes('list')) {
          blocks.push({ type: 'bullet', text: line });
        } else {
          blocks.push({ type: 'paragraph', text: line });
        }
      }
    }

    match = tokenRegex.exec(body);
  }

  return blocks;
}

export function extractPptxSlideBlocksFromXml(xml: string, slideNumber: number): DocumentBlock[] {
  const blocks: DocumentBlock[] = [{ type: 'h2', text: `Slide ${slideNumber}` }];
  const pRegex = /<a:p\b[\s\S]*?<\/a:p>/gi;
  let pMatch = pRegex.exec(xml);
  let isFirstText = true;

  while (pMatch) {
    const texts: string[] = [];
    const tRegex = /<a:t[^>]*>([\s\S]*?)<\/a:t>/gi;
    let tMatch = tRegex.exec(pMatch[0]);
    while (tMatch) {
      texts.push(decodeXmlEntities(tMatch[1]));
      tMatch = tRegex.exec(pMatch[0]);
    }
    const line = texts.join('').trim();
    if (line) {
      if (isFirstText) {
        blocks.push({ type: 'h3', text: line });
        isFirstText = false;
      } else {
        blocks.push({ type: 'bullet', text: line });
      }
    }
    pMatch = pRegex.exec(xml);
  }

  return blocks;
}

export function extractMarkdownOrTextBlocks(text: string, isMarkdown: boolean): DocumentBlock[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: DocumentBlock[] = [];
  let inCodeFence = false;
  let codeLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (isMarkdown && line.trim().startsWith('```')) {
      if (inCodeFence) {
        blocks.push({ type: 'code', text: codeLines.join('\n') });
        codeLines = [];
        inCodeFence = false;
      } else {
        inCodeFence = true;
      }
      continue;
    }

    if (inCodeFence) {
      codeLines.push(rawLine);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) continue;

    if (isMarkdown) {
      if (trimmed.startsWith('### ')) {
        blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
        continue;
      }
      if (trimmed.startsWith('## ')) {
        blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
        continue;
      }
      if (trimmed.startsWith('# ')) {
        blocks.push({ type: 'h1', text: trimmed.slice(2).trim() });
        continue;
      }
      if (/^[-*+]\s+/.test(trimmed)) {
        blocks.push({ type: 'bullet', text: trimmed.replace(/^[-*+]\s+/, '') });
        continue;
      }
    }

    blocks.push({ type: 'paragraph', text: line });
  }

  if (codeLines.length > 0) {
    blocks.push({ type: 'code', text: codeLines.join('\n') });
  }

  return blocks;
}

function extractHtmlTextBlocks(html: string): DocumentBlock[] {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return extractMarkdownOrTextBlocks(decodeXmlEntities(cleaned), false);
}

function extractLegacyDocText(bytes: Uint8Array): DocumentBlock[] {
  // Best-effort extraction of printable UTF-8/ASCII runs from legacy .doc binary files
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const runs = raw.match(/[\x20-\x7E\r\n\t]{6,}/g) ?? [];
  const filtered = runs
    .map((r) => r.trim())
    .filter((r) => r.length > 10 && !r.includes('Microsoft') && !r.includes('Word.Document'));
  if (filtered.length === 0) {
    throw new Error(
      'This legacy .doc binary file could not be decoded in-browser. Please save it as .docx or .txt and try again.'
    );
  }
  return extractMarkdownOrTextBlocks(filtered.join('\n\n'), false);
}

export async function extractDocumentBlocksFromFile(file: File): Promise<ParsedDocumentResult> {
  const name = file.name || 'document';
  const ext = name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'docx') {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const docXml = await zip.file('word/document.xml')?.async('string');
    if (!docXml) {
      throw new Error('Invalid .docx file: missing word/document.xml.');
    }
    const blocks = extractDocxBlocksFromXml(docXml);
    return {
      sourceName: name,
      formatLabel: 'Word Document (.docx)',
      blocks,
      wordCount: countWords(blocks),
    };
  }

  if (ext === 'pptx') {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const na = Number.parseInt(/slide(\d+)\.xml/i.exec(a)?.[1] ?? '0', 10);
        const nb = Number.parseInt(/slide(\d+)\.xml/i.exec(b)?.[1] ?? '0', 10);
        return na - nb;
      });

    if (slideFiles.length === 0) {
      throw new Error('Invalid .pptx file: no slides found.');
    }

    const blocks: DocumentBlock[] = [];
    for (let i = 0; i < slideFiles.length; i += 1) {
      const xml = await zip.file(slideFiles[i])?.async('string');
      if (xml) {
        if (i > 0) blocks.push({ type: 'pageBreak' });
        blocks.push(...extractPptxSlideBlocksFromXml(xml, i + 1));
      }
    }

    return {
      sourceName: name,
      formatLabel: `PowerPoint (${slideFiles.length} slides)`,
      blocks,
      wordCount: countWords(blocks),
    };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const blocks: DocumentBlock[] = [];
    wb.SheetNames.forEach((sheetName, idx) => {
      if (idx > 0) blocks.push({ type: 'pageBreak' });
      blocks.push({ type: 'h2', text: `Sheet: ${sheetName}` });
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' });
      const cleanRows = rows
        .map((r) => r.map((c) => String(c ?? '')))
        .filter((r) => r.some((c) => c.trim().length > 0));
      if (cleanRows.length > 0) {
        blocks.push({ type: 'table', rows: cleanRows });
      }
    });
    return {
      sourceName: name,
      formatLabel: `Excel Workbook (.${ext})`,
      blocks,
      wordCount: countWords(blocks),
    };
  }

  if (ext === 'csv' || ext === 'tsv') {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text, {
      delimiter: ext === 'tsv' ? '\t' : undefined,
      skipEmptyLines: true,
    });
    const rows = parsed.data.map((r) => r.map((c) => String(c ?? '')));
    const blocks: DocumentBlock[] = rows.length > 0 ? [{ type: 'table', rows }] : [];
    return {
      sourceName: name,
      formatLabel: ext.toUpperCase(),
      blocks,
      wordCount: countWords(blocks),
    };
  }

  if (ext === 'doc') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const blocks = extractLegacyDocText(bytes);
    return {
      sourceName: name,
      formatLabel: 'Legacy Word (.doc)',
      blocks,
      wordCount: countWords(blocks),
    };
  }

  const text = await file.text();
  if (ext === 'html' || ext === 'htm') {
    const blocks = extractHtmlTextBlocks(text);
    return {
      sourceName: name,
      formatLabel: 'HTML Document',
      blocks,
      wordCount: countWords(blocks),
    };
  }

  if (ext === 'json') {
    let pretty = text;
    try {
      pretty = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // keep raw
    }
    const blocks: DocumentBlock[] = [{ type: 'code', text: pretty }];
    return {
      sourceName: name,
      formatLabel: 'JSON',
      blocks,
      wordCount: countWords(blocks),
    };
  }

  const isMd = ext === 'md' || ext === 'markdown';
  const blocks = extractMarkdownOrTextBlocks(text, isMd);
  return {
    sourceName: name,
    formatLabel: isMd ? 'Markdown (.md)' : 'Plain Text',
    blocks,
    wordCount: countWords(blocks),
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      // Break ultra-long tokens cleanly
      if (ctx.measureText(word).width > maxWidth) {
        let slice = '';
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width > maxWidth) {
            lines.push(slice);
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

/**
 * Renders parsed DocumentBlocks into a multi-page PDF.
 * Uses high-DPI HTML5 Canvas in the browser so Bangla, Unicode, and English render cleanly,
 * with a pdf-lib StandardFonts fallback for headless environments.
 */
export async function renderDocumentBlocksToPdf(
  blocks: DocumentBlock[],
  options: DocToPdfOptions
): Promise<Uint8Array> {
  const baseW = options.pageSize === 'A4' ? 595.28 : 612;
  const baseH = options.pageSize === 'A4' ? 841.89 : 792;
  const pagePtW = options.orientation === 'portrait' ? baseW : baseH;
  const pagePtH = options.orientation === 'portrait' ? baseH : baseW;

  const pdfDoc = await PDFDocument.create();

  if (typeof document === 'undefined') {
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const page = pdfDoc.addPage([pagePtW, pagePtH]);
    let y = pagePtH - 56;
    for (const block of blocks) {
      if (block.type === 'pageBreak') continue;
      const text =
        block.type === 'table'
          ? block.rows.map((r) => r.join(' | ')).join('\n')
          : block.text;
      page.drawText(text.slice(0, 120), {
        x: 48,
        y,
        size: options.fontSize,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= options.fontSize * 1.6;
      if (y < 48) break;
    }
    return pdfDoc.save();
  }

  const scale = 2;
  const cw = Math.round(pagePtW * scale);
  const ch = Math.round(pagePtH * scale);
  const margin = 48 * scale;
  const contentW = cw - margin * 2;
  const topY = options.includeHeaderFooter ? 68 * scale : margin;
  const bottomLimit = ch - (options.includeHeaderFooter ? 60 * scale : margin);

  const pageCanvases: HTMLCanvasElement[] = [];

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    pageCanvases.push(canvas);
    return { canvas, ctx };
  };

  let { ctx } = createPageCanvas();
  let y = topY;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      ({ ctx } = createPageCanvas());
      y = topY;
    }
  };

  for (const block of blocks) {
    if (block.type === 'pageBreak') {
      ({ ctx } = createPageCanvas());
      y = topY;
      continue;
    }

    if (block.type === 'table') {
      const colCount = Math.max(...block.rows.map((r) => r.length), 1);
      const colW = contentW / colCount;
      const cellFontPx = Math.max(9, options.fontSize - 1.5) * scale;
      const rowPad = 8 * scale;
      ctx.font = `500 ${cellFontPx}px "Noto Sans Bengali", "Poppins", Arial, sans-serif`;

      for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
        const row = block.rows[rIdx];
        const cellLines = row.map((cell) => wrapCanvasText(ctx, cell, colW - rowPad));
        const maxLines = Math.max(...cellLines.map((l) => l.length), 1);
        const rowH = maxLines * cellFontPx * 1.35 + rowPad;
        ensureSpace(rowH);

        if (rIdx === 0) {
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(margin, y, contentW, rowH);
        }

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1 * scale;
        ctx.strokeRect(margin, y, contentW, rowH);

        ctx.fillStyle = '#0f172a';
        ctx.font = `${rIdx === 0 ? '700' : '400'} ${cellFontPx}px "Noto Sans Bengali", "Poppins", Arial, sans-serif`;

        for (let cIdx = 0; cIdx < colCount; cIdx += 1) {
          const x = margin + cIdx * colW;
          if (cIdx > 0) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + rowH);
            ctx.stroke();
          }
          const lines = cellLines[cIdx] ?? [''];
          lines.forEach((ln, li) => {
            ctx.fillText(ln, x + 4 * scale, y + cellFontPx + li * cellFontPx * 1.35);
          });
        }
        y += rowH;
      }
      y += 12 * scale;
      continue;
    }

    const basePx = options.fontSize * scale;
    let fontPx = basePx;
    let weight = '400';
    let fontFamily = '"Noto Sans Bengali", "Poppins", Arial, sans-serif';
    let color = '#1e293b';
    let prefix = '';
    let extraAfter = 8 * scale;

    if (block.type === 'h1') {
      fontPx = Math.round(basePx * 1.65);
      weight = '700';
      color = '#0f172a';
      extraAfter = 12 * scale;
    } else if (block.type === 'h2') {
      fontPx = Math.round(basePx * 1.35);
      weight = '700';
      color = '#0f172a';
      extraAfter = 10 * scale;
    } else if (block.type === 'h3') {
      fontPx = Math.round(basePx * 1.15);
      weight = '600';
      color = '#0f172a';
      extraAfter = 8 * scale;
    } else if (block.type === 'bullet') {
      prefix = '•  ';
      extraAfter = 5 * scale;
    } else if (block.type === 'code') {
      fontPx = Math.round(basePx * 0.9);
      fontFamily = 'Consolas, Menlo, monospace';
      color = '#0f172a';
    }

    ctx.font = `${weight} ${fontPx}px ${fontFamily}`;
    const lineHeight = fontPx * 1.45;
    const rawSubLines = block.text.split('\n');

    for (let sIdx = 0; sIdx < rawSubLines.length; sIdx += 1) {
      const subText = (sIdx === 0 ? prefix : '') + rawSubLines[sIdx];
      const wrapped = wrapCanvasText(
        ctx,
        subText,
        block.type === 'bullet' ? contentW - 14 * scale : contentW
      );
      for (const line of wrapped) {
        ensureSpace(lineHeight);
        ctx.font = `${weight} ${fontPx}px ${fontFamily}`;
        ctx.fillStyle = color;
        ctx.fillText(
          line,
          block.type === 'bullet' ? margin + 12 * scale : margin,
          y + fontPx
        );
        y += lineHeight;
      }
    }

    y += extraAfter;
  }

  // Stamp header & page numbers across all rendered canvases
  if (options.includeHeaderFooter) {
    const total = pageCanvases.length;
    pageCanvases.forEach((canvas, idx) => {
      const pCtx = canvas.getContext('2d')!;
      pCtx.font = `500 ${9 * scale}px "Noto Sans Bengali", "Poppins", Arial, sans-serif`;
      pCtx.fillStyle = '#64748b';
      if (options.title) {
        pCtx.textAlign = 'left';
        pCtx.fillText(options.title.slice(0, 60), margin, 36 * scale);
      }
      pCtx.textAlign = 'right';
      pCtx.fillText(`Page ${idx + 1} of ${total}`, cw - margin, ch - 28 * scale);
    });
  }

  for (const canvas of pageCanvases) {
    const dataUrl = canvas.toDataURL('image/png');
    const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    const pngImg = await pdfDoc.embedPng(pngBytes);
    const page = pdfDoc.addPage([pagePtW, pagePtH]);
    page.drawImage(pngImg, { x: 0, y: 0, width: pagePtW, height: pagePtH });
  }

  return pdfDoc.save();
}
