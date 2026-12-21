"use client";

import * as XLSX from "xlsx";

export interface ExcelSheetInput {
  name: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Sheet1";
}

export function exportWorkbookXlsx(
  filename: string,
  sheets: ExcelSheetInput[]
) {
  const wb = XLSX.utils.book_new();

  for (const sheet of sheets) {
    const aoa = [
      sheet.headers,
      ...sheet.rows.map((row) => row.map((cell) => cell ?? "")),
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Hitung lebar kolom otomatis berdasarkan panjang konten
    const colWidths = sheet.headers.map((header, colIdx) => {
      let maxLen = String(header).length;
      for (const row of sheet.rows) {
        const val = row[colIdx];
        const len = String(val ?? "").length;
        if (len > maxLen) maxLen = len;
      }
      return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
    });

    ws["!cols"] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheet.name));
  }

  const finalName = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, finalName);
}
