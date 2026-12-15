import { sortExpenses, sum, totalsByCategory } from "./analytics";
import { formatCurrency, formatDate, parseISODate, todayISO } from "./format";
import type { Expense, SortKey } from "./types";

export type ExportFormat = "csv" | "json" | "pdf";
export type FieldKey = "date" | "category" | "description" | "amount" | "createdAt" | "id";
export type DateStyle = "iso" | "us" | "eu" | "long";
export type Delimiter = "," | ";" | "\t";

export interface ExportOptions {
  format: ExportFormat;
  fields: FieldKey[];
  dateStyle: DateStyle;
  delimiter: Delimiter;
  includeHeader: boolean;
  includeSummary: boolean;
  currencySymbol: boolean;
  sort: SortKey;
  filename: string;
}

export const FIELDS: { key: FieldKey; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "category", label: "Category" },
  { key: "description", label: "Description" },
  { key: "amount", label: "Amount" },
  { key: "createdAt", label: "Recorded at" },
  { key: "id", label: "ID" },
];

export const DEFAULT_OPTIONS: ExportOptions = {
  format: "csv",
  fields: ["date", "category", "description", "amount"],
  dateStyle: "iso",
  delimiter: ",",
  includeHeader: true,
  includeSummary: false,
  currencySymbol: false,
  sort: "date-desc",
  filename: "",
};

export const FORMAT_META: Record<ExportFormat, { label: string; ext: string; mime: string; blurb: string }> = {
  csv: { label: "CSV", ext: "csv", mime: "text/csv", blurb: "Spreadsheets: Excel, Numbers, Google Sheets" },
  json: { label: "JSON", ext: "json", mime: "application/json", blurb: "Developers and other apps" },
  pdf: { label: "PDF", ext: "pdf", mime: "text/html", blurb: "Printable report via your browser's “Save as PDF”" },
};

const SETTINGS_KEY = "expense-tracker:export-settings:v1";

export function loadSavedOptions(): ExportOptions {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    return saved ? { ...DEFAULT_OPTIONS, ...saved, filename: "" } : DEFAULT_OPTIONS;
  } catch {
    return DEFAULT_OPTIONS;
  }
}

export function saveOptions(o: ExportOptions) {
  try {
    const { filename: _ignored, ...rest } = o;
    void _ignored;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(rest));
  } catch {
    /* non-critical */
  }
}

export function defaultFilename(from: string, to: string): string {
  if (from && to) return `expenses-${from}-to-${to}`;
  if (from) return `expenses-since-${from}`;
  if (to) return `expenses-until-${to}`;
  return `expenses-${todayISO()}`;
}

/** Keep filenames portable: no path separators or characters Windows rejects. */
export function sanitizeFilename(name: string): string {
  return name.trim().replace(/\.(csv|json|pdf)$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").slice(0, 100);
}

export function formatDateAs(iso: string, style: DateStyle): string {
  const [y, m, d] = iso.split("-");
  switch (style) {
    case "iso":
      return iso;
    case "us":
      return `${m}/${d}/${y}`;
    case "eu":
      return `${d}/${m}/${y}`;
    case "long":
      return parseISODate(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }
}

function cell(e: Expense, key: FieldKey, o: ExportOptions): string {
  switch (key) {
    case "date":
      return formatDateAs(e.date, o.dateStyle);
    case "category":
      return e.category;
    case "description":
      return e.description;
    case "amount":
      return o.currencySymbol ? formatCurrency(e.amount) : e.amount.toFixed(2);
    case "createdAt":
      return e.createdAt;
    case "id":
      return e.id;
  }
}

/** Table rows exactly as they will be written (used for both the file and the preview). */
export function buildRows(expenses: Expense[], o: ExportOptions): { header: string[]; rows: string[][]; summary: string[][] } {
  const fields = FIELDS.filter((f) => o.fields.includes(f.key));
  const sorted = sortExpenses(expenses, o.sort);
  const rows = sorted.map((e) => fields.map((f) => cell(e, f.key, o)));
  const summary: string[][] = [];
  if (o.includeSummary && sorted.length) {
    const amountIdx = fields.findIndex((f) => f.key === "amount");
    const labelIdx = amountIdx === 0 ? Math.min(1, fields.length - 1) : 0;
    const line = (label: string, value: number) => {
      const r = fields.map(() => "");
      r[labelIdx] = label;
      if (amountIdx >= 0) r[amountIdx] = o.currencySymbol ? formatCurrency(value) : value.toFixed(2);
      else r[Math.min(labelIdx + 1, fields.length - 1)] = value.toFixed(2);
      return r;
    };
    summary.push(fields.map(() => ""));
    for (const c of totalsByCategory(sorted)) summary.push(line(`Subtotal: ${c.category}`, c.total));
    summary.push(line("TOTAL", sum(sorted)));
  }
  return { header: fields.map((f) => f.label), rows, summary };
}

function delimited(rows: string[][], delimiter: Delimiter): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          let s = v;
          if (/^[=+\-@]/.test(s) && !/^-?\d/.test(s)) s = `'${s}`; // formula-injection guard
          return s.includes(delimiter) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(delimiter),
    )
    .join("\r\n");
}

export interface BuiltExport {
  filename: string;
  mime: string;
  content: string;
}

export function buildExport(expenses: Expense[], o: ExportOptions, title: string): BuiltExport {
  const base = sanitizeFilename(o.filename) || `expenses-${todayISO()}`;
  const { header, rows, summary } = buildRows(expenses, o);
  if (o.format === "csv") {
    const all = [...(o.includeHeader ? [header] : []), ...rows, ...summary];
    return { filename: `${base}.csv`, mime: "text/csv", content: delimited(all, o.delimiter) };
  }
  if (o.format === "json") {
    const keys = FIELDS.filter((f) => o.fields.includes(f.key)).map((f) => f.key);
    const items = sortExpenses(expenses, o.sort).map((e) =>
      Object.fromEntries(keys.map((k) => [k, k === "amount" ? e.amount : k === "date" ? formatDateAs(e.date, o.dateStyle) : e[k]])),
    );
    const payload = {
      exportedAt: new Date().toISOString(),
      range: title,
      count: items.length,
      ...(o.includeSummary ? { total: sum(expenses), byCategory: Object.fromEntries(totalsByCategory(expenses).map((c) => [c.category, Math.round(c.total * 100) / 100])) } : {}),
      expenses: items,
    };
    return { filename: `${base}.json`, mime: "application/json", content: JSON.stringify(payload, null, 2) };
  }
  return { filename: `${base}.pdf`, mime: "text/html", content: printableHTML(title, header, rows, summary, expenses) };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function printableHTML(title: string, header: string[], rows: string[][], summary: string[][], expenses: Expense[]): string {
  const amountCol = header.indexOf("Amount");
  const td = (v: string, i: number) => `<td${i === amountCol ? ' class="num"' : ""}>${esc(v)}</td>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{margin:16mm}body{font:11px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#191919;margin:0}
h1{font-size:18px;margin:0}.meta{color:#666;margin:2px 0 14px}
.kpis{display:flex;gap:24px;margin-bottom:14px}.kpis b{display:block;font-size:16px}
table{width:100%;border-collapse:collapse}th{text-align:left;border-bottom:1.5px solid #191919;padding:5px 6px;font-size:10px;text-transform:uppercase;letter-spacing:.04em}
td{border-bottom:1px solid #e7e7e7;padding:5px 6px}.num{text-align:right;font-variant-numeric:tabular-nums}
tr.sum td{border:0;font-weight:600}thead{display:table-header-group}tr{break-inside:avoid}
</style></head><body>
<h1>Expense report</h1><p class="meta">${esc(title)} · generated ${formatDate(todayISO())}</p>
<div class="kpis"><div>Total<b>${formatCurrency(sum(expenses))}</b></div><div>Expenses<b>${expenses.length}</b></div></div>
<table><thead><tr>${header.map((h, i) => `<th${i === amountCol ? ' class="num"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>
${rows.map((r) => `<tr>${r.map(td).join("")}</tr>`).join("\n")}
${summary.filter((r) => r.some(Boolean)).map((r) => `<tr class="sum">${r.map(td).join("")}</tr>`).join("\n")}
</tbody></table></body></html>`;
}

/** Print an HTML document via a hidden iframe so the browser's "Save as PDF" dialog opens. */
export function printHTML(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  }, 250);
}

export function downloadText(filename: string, mime: string, content: string) {
  const bom = mime === "text/csv" ? "﻿" : "";
  const blob = new Blob([bom + content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
