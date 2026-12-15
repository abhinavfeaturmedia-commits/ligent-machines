// Safe spreadsheet export helpers (OWASP CSV formula-injection guard, RFC-4180 quoting & dynamic SheetJS .xlsx export)

export type ExportCellValue = string | number | boolean | null | undefined;

const FORMULA_TRIGGER_PATTERN = /^[\u0000-\u0020]*[=+\-@]|^[\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV/XLSX) on string cells
 * while preserving finite numbers for clean numeric columns.
 */
export function sanitizeSpreadsheetCell(value: ExportCellValue): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }
  const str = String(value);
  if (FORMULA_TRIGGER_PATTERN.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Sanitizes and RFC-4180 quotes a single CSV field so commas, quotes,
 * newlines, and formula prefixes (`=`, `+`, `-`, `@`, tab, CR) cannot break or hijack sheets.
 */
export function formatCsvField(value: ExportCellValue): string {
  const safe = sanitizeSpreadsheetCell(value);
  const text = String(safe).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Builds an RFC-4180 compliant, UTF-8 BOM-prefixed CSV payload from headers and rows.
 */
export function buildCsvContent(headers: string[], rows: ExportCellValue[][]): string {
  const headerLine = headers.map(h => formatCsvField(h)).join(',');
  const dataLines = rows.map(row => row.map(cell => formatCsvField(cell)).join(','));
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: ExportCellValue[][]
): void {
  const csvContent = buildCsvContent(headers, rows);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates and downloads an Excel (.xlsx) workbook using SheetJS with formula-sanitized strings.
 */
export async function downloadXlsxFile(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: ExportCellValue[][]
): Promise<void> {
  const XLSX = await import('xlsx');
  const safeHeaders = headers.map(h => sanitizeSpreadsheetCell(h));
  const safeRows = rows.map(row => row.map(cell => sanitizeSpreadsheetCell(cell)));
  const worksheet = XLSX.utils.aoa_to_sheet([safeHeaders, ...safeRows]);
  const workbook = XLSX.utils.book_new();
  const cleanSheetName = sheetName.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Report';
  XLSX.utils.book_append_sheet(workbook, worksheet, cleanSheetName);
  const cleanFile = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, cleanFile);
}
