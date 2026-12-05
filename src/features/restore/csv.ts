// Limits apply before allocating lists for preview. Errors here invalidate the
// whole file: after broken quoting we cannot reliably identify record boundaries.
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 2000;
export function readCSV(input: string): string[][] {
  if (input.length > MAX_FILE_BYTES) throw new Error('Maximum file size is 2 MB.');
  if (input.includes('\0') || input.includes('\uFFFD'))
    throw new Error('Save the file as UTF-8 CSV.');
  const text = input.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [],
    field = '',
    quoted = false,
    closed = false;
  function cell() {
    // Long payment logs can exceed the regular per-field limit. The overall
    // input size limit still applies before parsing this column.
    const paymentLogCell = records[0]?.[row.length]?.trim().toLowerCase() === 'payment logs';
    if (row.length >= 64 || (!paymentLogCell && field.length > 64 * 1024))
      throw new Error('CSV column or field limit exceeded.');
    row.push(field);
    field = '';
    closed = false;
  }
  function record() {
    cell();
    if (row.length !== 1 || row[0].trim()) records.push(row);
    if (records.length > MAX_ROWS + 1)
      throw new Error(`Maximum ${MAX_ROWS} subscriptions per file.`);
    row = [];
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === ',') cell();
    else if (ch === '\r' || ch === '\n') {
      record();
      if (ch === '\r' && text[i + 1] === '\n') i++;
    } else if (ch === '"' && !field && !closed) quoted = true;
    else if (ch === '"' || closed)
      throw new Error(`Unexpected character near quoted field in record ${records.length + 1}.`);
    else field += ch;
  }
  if (quoted) throw new Error('Unclosed quoted field.');
  if (row.length || field || closed) record();
  return records;
}
