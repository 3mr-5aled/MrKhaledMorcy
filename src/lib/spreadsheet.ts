/**
 * Escapes spreadsheet formula-triggering prefixes (=, +, -, @) to prevent CSV/XLSX formula injection.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  if (!value) return value;
  return /^[\t\r\n]*[=+\-@]/.test(value) ? `'${value}` : value;
}
