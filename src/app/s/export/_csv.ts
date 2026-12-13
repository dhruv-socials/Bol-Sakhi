import { ApiError } from "@/lib/client/api";
import { humanize } from "../_lib";

interface CsvRow { cells: string[]; source: string }

export interface DailyExport {
  comment: string;
  header: CsvRow;
  rows: CsvRow[];
}

// The daily export quotes every cell. Preserve the original bytes of each
// row so the download also preserves the server's spreadsheet escaping.
export function parseDailyExport(csv: string): DailyExport {
  const firstBreak = csv.indexOf("\n");
  const comment = csv.slice(0, firstBreak).replace(/^\uFEFF|\r$/g, "");
  const records = csv.slice(firstBreak + 1);
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cell = "";
  let rowStart = 0;
  let quoted = false;

  for (let i = 0; i <= records.length; i++) {
    const char = records[i];
    if (char === '"') {
      if (quoted && records[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === ",") {
      cells.push(cell);
      cell = "";
    } else if (!quoted && (char === "\r" || char === "\n" || char === undefined)) {
      if (i > rowStart) rows.push({ cells: [...cells, cell], source: records.slice(rowStart, i) });
      if (char === "\r" && records[i + 1] === "\n") i++;
      rowStart = i + 1;
      cells = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  const [header, ...data] = rows;
  if (firstBreak < 0 || quoted || header?.cells[0] !== "Centre code" || data.some((row) => row.cells.length !== header.cells.length)) {
    throw new ApiError(200, "export", "The server returned an unexpected export format.");
  }
  return { comment, header, rows: data };
}

export async function fetchDaily(url: string, signal: AbortSignal) {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, body.error ?? "export", body.message ?? "The daily export could not be loaded.");
  }
  if (!response.headers.get("content-type")?.includes("text/csv")) {
    throw new ApiError(response.status, "export", "The server returned an unexpected export format.");
  }
  return parseDailyExport(await response.text());
}

export function downloadDaily(exportData: DailyExport, rows: CsvRow[], from: string, to: string) {
  const content = [exportData.comment, exportData.header.source, ...rows.map((row) => row.source)].join("\r\n");
  const href = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = `bol-sakhi-daily-${from}-to-${to}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function displayCell(cell: string, index: number) {
  return index === 7 ? humanize(cell) : cell || "—";
}
