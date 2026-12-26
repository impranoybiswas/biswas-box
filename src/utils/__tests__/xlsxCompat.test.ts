import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseDataFile } from '@/utils/dataTableParser';

describe('xlsx 0.20.3 compatibility', () => {
  it('exports and re-imports multi-sheet Excel workbooks cleanly', async () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      { Name: 'Amina', Score: 95 },
      { Name: 'Tariq', Score: 89 },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Students');

    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const file = new File([buf], 'students.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const parsed = await parseDataFile(file);
    expect(parsed.format).toBe('excel');
    expect(parsed.sheetNames).toEqual(['Students']);
    expect(parsed.sheets.Students).toEqual([
      { Name: 'Amina', Score: '95' },
      { Name: 'Tariq', Score: '89' },
    ]);
  });
});
