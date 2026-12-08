/**
 * A typed amount as a number, or NaN when it isn't one. Currency symbols and
 * spaces are ignored; letters and minus signs are not. A comma is read as
 * thousands grouping ("1,234.50") or as the decimal point ("59,50", as
 * Spanish keyboards type it). Anything else is rejected rather than guessed:
 * dropping the comma from "59,50" would make it 100 times too large.
 */
export function parseAmount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed || trimmed.includes('-') || /\p{L}/u.test(trimmed)) return NaN;
  const cleaned = trimmed.replace(/[^\d.,]/g, '');

  let normalized = cleaned;
  if (cleaned.includes(',')) {
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(cleaned)) normalized = cleaned.replace(/,/g, '');
    else if (/^\d+,\d{1,2}$/.test(cleaned)) normalized = cleaned.replace(',', '.');
    else return NaN;
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(normalized)) return NaN;
  return Number(normalized);
}
