/**
 * Escapes spreadsheet formula-triggering prefixes (=, +, -, @, |, or leading
 * whitespace/tab/CR/LF before a trigger, or bare leading tab/CR/LF) to prevent
 * CSV/XLSX formula injection in Excel and Google Sheets.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  if (!value) return value;
  return /^[\s\t\r\n]*[=+\-@|]|^[\t\r\n]/.test(value) ? `'${value}` : value;
}
