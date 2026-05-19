// Tiny CSV helpers. We intentionally don't pull in a library — the format
// is simple and our payloads are bounded by the API page size.

// RFC-4180-ish escaping: wrap in quotes when the value contains a comma,
// quote, CR, or LF, and double-up any internal quotes.
function escape(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv<T>(
  headers: ReadonlyArray<string>,
  rows: ReadonlyArray<T>,
  cellsFor: (row: T) => ReadonlyArray<unknown>,
): string {
  const lines = [headers.map(escape).join(",")];
  for (const row of rows) lines.push(cellsFor(row).map(escape).join(","));
  // CRLF row terminator matches what Excel expects.
  return lines.join("\r\n");
}

export function downloadCsv(content: string, filename: string): void {
  // BOM so Excel auto-detects UTF-8 (the bytes that follow can include any
  // accented agent / customer name).
  const blob = new Blob(["﻿" + content], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
