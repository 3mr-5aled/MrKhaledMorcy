import { sanitizeSpreadsheetCell } from "@/lib/spreadsheet";
import writeXlsxFile, {
  type Cell,
  type FileContent,
  type Row,
  type Sheet,
} from "write-excel-file/node";

export type ExcelCellValue = string | number | boolean | null | undefined;

export interface ExcelColumnSpec {
  header: string;
  key: string;
  width?: number;
}

export interface ExcelSheetSpec {
  name: string;
  columns?: ExcelColumnSpec[];
  rows: Array<Record<string, ExcelCellValue> | ExcelCellValue[]>;
  rightToLeft?: boolean;
}

function toSafeCell(value: ExcelCellValue): Cell {
  if (value === null || value === undefined) return { value: "", type: String };
  if (typeof value === "string") {
    return { value: sanitizeSpreadsheetCell(value), type: String };
  }
  if (typeof value === "number") {
    return { value, type: Number };
  }
  return { value, type: Boolean };
}

function toHeaderCell(label: string): Cell {
  return {
    value: sanitizeSpreadsheetCell(label),
    type: String,
    fontWeight: "bold",
  };
}

/**
 * Generates an `.xlsx` Buffer using `write-excel-file/node` with automatic
 * formula-injection sanitization across all string cells.
 */
export async function createExcelBuffer(
  sheets: ExcelSheetSpec[],
): Promise<Buffer> {
  const builtSheets: Sheet<FileContent>[] = sheets.map((sheet) => {
    // Excel sheet names cannot exceed 31 chars or contain \ / ? * [ ] :
    const safeName =
      sheet.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet";

    const dataRows: Row[] = [];
    let columns: Array<{ width?: number }> | undefined;

    if (sheet.columns && sheet.columns.length > 0) {
      columns = sheet.columns.map((col) => ({
        width: col.width ?? Math.max(col.header.length + 6, 16),
      }));
      dataRows.push(sheet.columns.map((col) => toHeaderCell(col.header)));

      for (const row of sheet.rows) {
        if (Array.isArray(row)) {
          dataRows.push(row.map(toSafeCell));
        } else {
          dataRows.push(
            sheet.columns.map((col) => toSafeCell(row[col.key])),
          );
        }
      }
    } else if (sheet.rows.length > 0) {
      const firstRow = sheet.rows[0];
      if (Array.isArray(firstRow)) {
        for (const row of sheet.rows) {
          if (Array.isArray(row)) {
            dataRows.push(row.map(toSafeCell));
          }
        }
      } else {
        const keys = Object.keys(firstRow);
        columns = keys.map((key) => ({
          width: Math.max(key.length + 6, 16),
        }));
        dataRows.push(keys.map((key) => toHeaderCell(key)));
        for (const row of sheet.rows) {
          if (!Array.isArray(row)) {
            dataRows.push(keys.map((key) => toSafeCell(row[key])));
          }
        }
      }
    }

    return {
      sheet: safeName,
      data: dataRows,
      ...(columns ? { columns } : {}),
      ...(sheet.rightToLeft ? { rightToLeft: true } : {}),
    };
  });

  return writeXlsxFile(builtSheets).toBuffer();
}
