import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  extractDocumentBlocksFromFile,
  extractDocxBlocksFromXml,
  extractMarkdownOrTextBlocks,
  extractPptxSlideBlocksFromXml,
  renderDocumentBlocksToPdf,
} from '@/utils/docToPdfUtils';

describe('docToPdfUtils', () => {
  it('extracts headings, paragraphs, bullets and tables from DOCX XML', () => {
    const xml = `
      <w:document><w:body>
        <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Project Brief</w:t></w:r></w:p>
        <w:p><w:r><w:t>Hello world</w:t></w:r></w:p>
        <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Col A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Col B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
      </w:body></w:document>
    `;
    const blocks = extractDocxBlocksFromXml(xml);
    expect(blocks).toEqual([
      { type: 'h1', text: 'Project Brief' },
      { type: 'paragraph', text: 'Hello world' },
      { type: 'table', rows: [['Col A', 'Col B']] },
    ]);
  });

  it('extracts slide title and bullets from PPTX XML', () => {
    const xml = `
      <p:sld><p:cSld><p:spTree>
        <p:sp><p:txBody><a:p><a:r><a:t>Quarter Review</a:t></a:r></a:p></p:txBody></p:sp>
        <p:sp><p:txBody><a:p><a:r><a:t>Revenue grew 25%</a:t></a:r></a:p></p:txBody></p:sp>
      </p:spTree></p:cSld></p:sld>
    `;
    const blocks = extractPptxSlideBlocksFromXml(xml, 1);
    expect(blocks).toEqual([
      { type: 'h2', text: 'Slide 1' },
      { type: 'h3', text: 'Quarter Review' },
      { type: 'bullet', text: 'Revenue grew 25%' },
    ]);
  });

  it('parses a zipped .docx File and builds a valid PDF header', async () => {
    const zip = new JSZip();
    zip.file(
      'word/document.xml',
      '<w:document><w:body><w:p><w:r><w:t>Biswas Box PDF Test</w:t></w:r></w:p></w:body></w:document>'
    );
    const buf = await zip.generateAsync({ type: 'arraybuffer' });
    const file = new File([buf], 'sample.docx');

    const parsed = await extractDocumentBlocksFromFile(file);
    expect(parsed.formatLabel).toBe('Word Document (.docx)');
    expect(parsed.blocks).toEqual([{ type: 'paragraph', text: 'Biswas Box PDF Test' }]);

    const pdfBytes = await renderDocumentBlocksToPdf(parsed.blocks, {
      pageSize: 'A4',
      orientation: 'portrait',
      fontSize: 12,
      includeHeaderFooter: true,
      title: 'sample.docx',
    });
    const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(header).toBe('%PDF-');
  });

  it('parses Markdown headings and bullets', () => {
    const blocks = extractMarkdownOrTextBlocks('# Title\n- Item 1\nBody text', true);
    expect(blocks).toEqual([
      { type: 'h1', text: 'Title' },
      { type: 'bullet', text: 'Item 1' },
      { type: 'paragraph', text: 'Body text' },
    ]);
  });
});
