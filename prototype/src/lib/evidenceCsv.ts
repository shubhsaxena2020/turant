/** The importer accepts comma-separated records with explicit debit and credit
 * columns. Keep physical line numbers, even when a quoted cell contains LF. */
export interface CsvRecord {
  line: number;
  cells: string[];
}

export interface EvidenceCsv {
  headers: string[];
  records: CsvRecord[];
  problem?: string;
}

export function readEvidenceCsv(input: string): EvidenceCsv {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const records: CsvRecord[] = [];
  let line = 1;
  let start = 1;
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  const invalid = () => ({
    headers: [], records: [], problem: `Check the quotation marks near CSV line ${line}.`,
  });
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === undefined) return invalid();
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else { quoted = false; closed = true; }
      } else {
        cell += c;
        if (c === '\n') line++;
      }
    } else if (c === ',' || c === '\n' || c === undefined) {
      cells.push(cell.trim());
      cell = '';
      closed = false;
      if (c !== ',') {
        if (cells.some(Boolean)) records.push({ line: start, cells });
        cells = [];
        start = ++line;
      }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === '"' || (closed && c.trim())) return invalid();
    else cell += c;
  }
  const headers = records.shift()?.cells ?? [];
  const mismatch = records.find(record => record.cells.length !== headers.length);
  if (mismatch) return { headers, records: [], problem: `CSV line ${mismatch.line} has a different number of columns from its header. Quote amounts that contain commas.` };
  return { headers, records };
}
