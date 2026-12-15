import { sortExpenses, sum, totalsByCategory } from "../analytics";
import { expensesToCSV } from "../csv";
import { formatCurrency, formatDate, formatMonthKey, monthKey, parseISODate, todayISO } from "../format";
import { CATEGORIES, type Expense } from "../types";
import { buildDigest } from "./insights";
import type { ScopeKind, TemplateId } from "./types";

export interface GeneratedFile {
  filename: string;
  mime: string;
  content: string;
  rows: number;
  preview: { kind: "table"; columns: string[]; rows: string[][] } | { kind: "html"; html: string };
}

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  purpose: string;
  description: string;
  format: "CSV" | "HTML" | "JSON";
  icon: string;
  accent: string;
  defaultScope: ScopeKind;
  includes: string[];
}

export const TEMPLATES: TemplateMeta[] = [
  {
    id: "monthly-summary",
    name: "Monthly Summary",
    purpose: "For you or your partner",
    description: "A designed, printable report with totals, trends and plain-language insights.",
    format: "HTML",
    icon: "📊",
    accent: "from-indigo-500 to-sky-500",
    defaultScope: "last-month",
    includes: ["Headline totals", "Category breakdown", "Top 5 expenses", "Insights"],
  },
  {
    id: "tax-report",
    name: "Tax Report",
    purpose: "For your accountant",
    description: "Itemized by quarter with subtotals and possibly deductible items flagged for review.",
    format: "CSV",
    icon: "🧾",
    accent: "from-emerald-500 to-teal-500",
    defaultScope: "ytd",
    includes: ["Quarter column", "Deductible review flag", "Quarterly subtotals", "Category totals"],
  },
  {
    id: "category-analysis",
    name: "Category Analysis",
    purpose: "For budgeting",
    description: "A month × category pivot table, ready for charts in any spreadsheet.",
    format: "CSV",
    icon: "🧮",
    accent: "from-amber-500 to-orange-500",
    defaultScope: "ytd",
    includes: ["Monthly pivot", "Row & column totals", "Share of spend"],
  },
  {
    id: "raw-csv",
    name: "Spreadsheet Data",
    purpose: "For your own analysis",
    description: "Every expense as a clean, one-row-per-expense table.",
    format: "CSV",
    icon: "📄",
    accent: "from-slate-500 to-slate-700",
    defaultScope: "all",
    includes: ["Date", "Category", "Description", "Amount"],
  },
  {
    id: "full-backup",
    name: "Full Backup",
    purpose: "For safekeeping",
    description: "A complete, restorable snapshot of your data. Import it on any device.",
    format: "JSON",
    icon: "🛟",
    accent: "from-rose-500 to-pink-500",
    defaultScope: "all",
    includes: ["All fields", "Timestamps", "Restorable"],
  },
];

export const templateMeta = (id: TemplateId) => TEMPLATES.find((t) => t.id === id)!;

const csv = (rows: (string | number)[][]) =>
  rows
    .map((r) =>
      r
        .map((v) => {
          const s = String(v);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\r\n");

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const DEDUCTIBLE_HINT = new Set(["Bills", "Transportation"]);

export function generateExport(templateId: TemplateId, input: Expense[], scopeLabel: string): GeneratedFile {
  const expenses = sortExpenses(input, "date-asc");
  const stamp = todayISO();
  const base = `spendwise-${slug(templateMeta(templateId).name)}-${stamp}`;

  switch (templateId) {
    case "raw-csv": {
      const rows = sortExpenses(expenses, "date-desc");
      return {
        filename: `${base}.csv`,
        mime: "text/csv",
        content: expensesToCSV(rows),
        rows: rows.length,
        preview: {
          kind: "table",
          columns: ["Date", "Category", "Description", "Amount"],
          rows: rows.map((e) => [e.date, e.category, e.description, e.amount.toFixed(2)]),
        },
      };
    }

    case "tax-report": {
      const quarter = (iso: string) => `${iso.slice(0, 4)}-Q${Math.floor(parseISODate(iso).getMonth() / 3) + 1}`;
      const items = expenses.map((e) => [
        quarter(e.date),
        e.date,
        e.category,
        e.description,
        e.amount.toFixed(2),
        DEDUCTIBLE_HINT.has(e.category) ? "Review" : "",
      ]);
      const quarters = [...new Set(items.map((r) => r[0]))];
      const qTotals = quarters.map((q) => [q, "", "Subtotal", "", sum(expenses.filter((e) => quarter(e.date) === q)).toFixed(2), ""]);
      const cTotals = totalsByCategory(expenses).map((c) => ["", "", c.category, "Category total", c.total.toFixed(2), DEDUCTIBLE_HINT.has(c.category) ? "Review" : ""]);
      const header = ["Quarter", "Date", "Category", "Description", "Amount", "Deductible?"];
      const content = csv([
        [`Spendwise Tax Report — ${scopeLabel}`],
        [`Generated ${stamp}. Flags are hints for review, not tax advice.`],
        [],
        header,
        ...items,
        [],
        ["Quarterly subtotals"],
        ...qTotals,
        [],
        ["Category totals"],
        ...cTotals,
        [],
        ["", "", "TOTAL", "", sum(expenses).toFixed(2), ""],
      ]);
      return {
        filename: `${base}.csv`,
        mime: "text/csv",
        content,
        rows: items.length,
        preview: { kind: "table", columns: header, rows: [...items, ...qTotals] },
      };
    }

    case "category-analysis": {
      const months = [...new Set(expenses.map((e) => monthKey(e.date)))].sort();
      const header = ["Month", ...CATEGORIES, "Total"];
      const rows = months.map((m) => {
        const inMonth = expenses.filter((e) => monthKey(e.date) === m);
        const perCat = CATEGORIES.map((c) => sum(inMonth.filter((e) => e.category === c)));
        return [formatMonthKey(m, "long"), ...perCat.map((v) => v.toFixed(2)), sum(inMonth).toFixed(2)];
      });
      const total = sum(expenses);
      const totals = ["Total", ...CATEGORIES.map((c) => sum(expenses.filter((e) => e.category === c)).toFixed(2)), total.toFixed(2)];
      const share = ["Share", ...CATEGORIES.map((c) => (total ? `${((sum(expenses.filter((e) => e.category === c)) / total) * 100).toFixed(1)}%` : "0%")), "100%"];
      return {
        filename: `${base}.csv`,
        mime: "text/csv",
        content: csv([header, ...rows, totals, share]),
        rows: rows.length,
        preview: { kind: "table", columns: header, rows: [...rows, totals, share] },
      };
    }

    case "full-backup": {
      const payload = { app: "spendwise", version: 1, exportedAt: new Date().toISOString(), scope: scopeLabel, expenses: input };
      return {
        filename: `${base}.json`,
        mime: "application/json",
        content: JSON.stringify(payload, null, 2),
        rows: input.length,
        preview: {
          kind: "table",
          columns: ["id", "date", "category", "amount", "description"],
          rows: input.map((e) => [e.id.slice(0, 8) + "…", e.date, e.category, e.amount.toFixed(2), e.description]),
        },
      };
    }

    case "monthly-summary": {
      const html = summaryHTML(expenses, scopeLabel);
      return { filename: `${base}.html`, mime: "text/html", content: html, rows: expenses.length, preview: { kind: "html", html } };
    }
  }
}

function summaryHTML(expenses: Expense[], scopeLabel: string): string {
  const d = buildDigest(expenses);
  const cats = totalsByCategory(expenses);
  const top = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const colors: Record<string, string> = {
    Food: "#257de0", Transportation: "#f47230", Entertainment: "#00b894", Shopping: "#f2a600", Bills: "#ee7fac", Other: "#008a17",
  };
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Spending summary — ${esc(scopeLabel)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f6fb;font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#191919}
.wrap{max-width:680px;margin:0 auto;padding:32px 20px}
.hero{background:linear-gradient(135deg,#4f46e5,#0ea5e9);color:#fff;border-radius:20px;padding:28px}
.hero small{opacity:.8;text-transform:uppercase;letter-spacing:.08em;font-size:11px}
.hero h1{margin:6px 0 0;font-size:34px;letter-spacing:-.02em}.hero p{margin:4px 0 0;opacity:.85}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px}
.card{background:#fff;border-radius:16px;padding:18px;border:1px solid #e7e9f0}
.k{font-size:12px;color:#666}.v{font-size:20px;font-weight:600;margin-top:2px}
h2{font-size:14px;margin:0 0 12px}.row{display:flex;justify-content:space-between;gap:12px;padding:6px 0}
.bar{height:6px;border-radius:4px;background:#eef0f5;margin-top:4px}.bar i{display:block;height:100%;border-radius:4px}
ul{margin:0;padding-left:18px}li{margin:6px 0}.muted{color:#666}.sec{margin-top:16px}
footer{text-align:center;color:#888;font-size:12px;margin-top:24px}
@media print{body{background:#fff}.hero{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
@media (max-width:520px){.grid{grid-template-columns:1fr}}
</style></head><body><div class="wrap">
<div class="hero"><small>Spending summary · ${esc(scopeLabel)}</small><h1>${formatCurrency(d.total)}</h1><p>${d.count} expenses</p></div>
<div class="grid">
<div class="card"><div class="k">Average expense</div><div class="v">${formatCurrency(d.average)}</div></div>
<div class="card"><div class="k">Top category</div><div class="v">${d.topCategory ? esc(d.topCategory.category) : "—"}</div></div>
<div class="card"><div class="k">Busiest month</div><div class="v">${d.busiestMonth ? formatMonthKey(d.busiestMonth.month, "long") : "—"}</div></div>
</div>
<div class="card sec"><h2>Insights</h2>${d.insights.length ? `<ul>${d.insights.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : `<p class="muted">Not enough data yet.</p>`}</div>
<div class="card sec"><h2>By category</h2>${cats
    .map(
      (c) => `<div style="margin-bottom:10px"><div class="row" style="padding:0"><span>${esc(c.category)} <span class="muted">· ${c.count}</span></span><b>${formatCurrency(c.total)}</b></div><div class="bar"><i style="width:${((c.total / (cats[0]?.total || 1)) * 100).toFixed(1)}%;background:${colors[c.category]}"></i></div></div>`,
    )
    .join("")}</div>
<div class="card sec"><h2>Largest expenses</h2>${top
    .map((e) => `<div class="row"><span>${esc(e.description)} <span class="muted">· ${formatDate(e.date)}</span></span><b>${formatCurrency(e.amount)}</b></div>`)
    .join("")}</div>
<footer>Generated by Spendwise on ${formatDate(todayISO())}</footer>
</div></body></html>`;
}

export function downloadFile(filename: string, mime: string, content: string) {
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
