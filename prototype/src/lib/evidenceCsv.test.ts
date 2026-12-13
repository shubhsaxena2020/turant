import { describe, expect, it } from 'vitest';
import { readEvidenceCsv } from './evidenceCsv';
import statement from './fixtures/evidence-statement.csv?raw';

describe('labelled statement CSV', () => {
  it('preserves leading zeros, empty columns, physical lines and Indian amount formatting', () => {
    const parsed = readEvidenceCsv(statement);
    expect(parsed.problem).toBeUndefined();
    expect(parsed.records).toHaveLength(4);
    expect(parsed.records[0]).toEqual({ line: 2, cells: ['SBI', 'XX4321', '10,000.00', '', '000000000041', '12/12/2026 09:14', 'UPI', '78,900.00'] });
    expect(parsed.records[2].cells[4]).toBe('');
  });
  it('handles a BOM, CRLF, embedded newline and escaped quote', () => {
    const input = '\uFEFFDebit,Credit,Note\r\n5,,"a ""quoted""\nline"\r\n\r\n,6,x';
    expect(readEvidenceCsv(input)).toEqual({
      headers: ['Debit', 'Credit', 'Note'],
      records: [{ line: 2, cells: ['5', '', 'a "quoted"\nline'] }, { line: 5, cells: ['', '6', 'x'] }],
    });
  });
  it.each(['Debit,Credit\n"5,', 'Debit,Credit\n"5"x,', 'Debit,Credit\n1,00,000,'])('rejects malformed or shifted records', input => {
    expect(readEvidenceCsv(input).problem).toBeTruthy();
    expect(readEvidenceCsv(input).records).toHaveLength(0);
  });
});
