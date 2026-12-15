"use client";

import { useEffect, useMemo, useState } from "react";
import { useToast } from "@/hooks/useToast";
import { filterExpenses, sum } from "@/lib/analytics";
import { CATEGORY_META } from "@/lib/categories";
import {
  buildExport,
  buildRows,
  defaultFilename,
  downloadText,
  FIELDS,
  FORMAT_META,
  loadSavedOptions,
  printHTML,
  sanitizeFilename,
  saveOptions,
  type DateStyle,
  type Delimiter,
  type ExportFormat,
  type ExportOptions,
  type FieldKey,
} from "@/lib/exportOptions";
import { formatCurrency, formatDate, toISODate, todayISO } from "@/lib/format";
import { CATEGORIES, type Category, type Expense, type ExpenseFilters, type SortKey } from "@/lib/types";
import { DownloadIcon } from "./Icons";
import { Modal } from "./Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  expenses: Expense[];
  /** The Expenses page's current filters, used as the starting selection. */
  initialFilters: ExpenseFilters;
  initialSort: SortKey;
}

const PRESETS = [
  { id: "all", label: "All time" },
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "ytd", label: "This year" },
] as const;

function presetRange(id: (typeof PRESETS)[number]["id"]) {
  const n = new Date();
  if (id === "this-month") return { from: toISODate(new Date(n.getFullYear(), n.getMonth(), 1)), to: todayISO() };
  if (id === "last-month") return { from: toISODate(new Date(n.getFullYear(), n.getMonth() - 1, 1)), to: toISODate(new Date(n.getFullYear(), n.getMonth(), 0)) };
  if (id === "ytd") return { from: toISODate(new Date(n.getFullYear(), 0, 1)), to: todayISO() };
  return { from: "", to: "" };
}

export function ExportModal(props: Props) {
  if (!props.open) return null;
  return <ExportModalBody {...props} />;
}

function ExportModalBody({ onClose, expenses, initialFilters, initialSort }: Props) {
  const { toast } = useToast();
  const [opts, setOpts] = useState<ExportOptions>(() => ({ ...loadSavedOptions(), sort: initialSort }));
  const [from, setFrom] = useState(initialFilters.from);
  const [to, setTo] = useState(initialFilters.to);
  const [categories, setCategories] = useState<Category[]>(initialFilters.categories);
  const [search] = useState(initialFilters.search);
  const [filenameTouched, setFilenameTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const set = <K extends keyof ExportOptions>(k: K, v: ExportOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));

  useEffect(() => {
    if (!filenameTouched) setOpts((o) => ({ ...o, filename: defaultFilename(from, to) }));
  }, [from, to, filenameTouched]);

  const selected = useMemo(() => filterExpenses(expenses, { search, categories, from, to }), [expenses, search, categories, from, to]);
  const preview = useMemo(() => buildRows(selected.slice(0, 200), opts), [selected, opts]);
  const built = useMemo(
    () => buildExport(selected, opts, rangeTitle(from, to, categories)),
    [selected, opts, from, to, categories],
  );
  const size = new Blob([built.content]).size;

  const errors: string[] = [];
  if (from && to && from > to) errors.push("The start date must be before the end date.");
  if (!opts.fields.length) errors.push("Choose at least one column.");
  if (!sanitizeFilename(opts.filename)) errors.push("Enter a file name.");
  if (!selected.length) errors.push("No expenses match these options.");

  const run = () => {
    setTried(true);
    if (errors.length) return;
    setBusy(true);
    saveOptions(opts);
    // Yield so the button shows its busy state before a large export blocks the thread.
    setTimeout(() => {
      try {
        if (opts.format === "pdf") {
          printHTML(built.content);
          toast("Print dialog opened — choose “Save as PDF”");
        } else {
          downloadText(built.filename, built.mime, built.content);
          toast(`Exported ${selected.length} expense${selected.length === 1 ? "" : "s"} as ${FORMAT_META[opts.format].label}`);
        }
        onClose();
      } catch {
        toast("Export failed. Please try again.", { kind: "error" });
        setBusy(false);
      }
    }, 50);
  };

  const toggleField = (k: FieldKey) => set("fields", opts.fields.includes(k) ? opts.fields.filter((f) => f !== k) : [...opts.fields, k]);

  return (
    <Modal open title="Export expenses" description="Choose exactly what to export and how it's formatted." onClose={onClose} size="lg">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Options */}
        <div className="space-y-5">
          <Section title="Format">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Format">
              {(Object.keys(FORMAT_META) as ExportFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={opts.format === f}
                  onClick={() => set("format", f)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${opts.format === f ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300"}`}
                >
                  <span className="block text-sm font-semibold text-slate-900">{FORMAT_META[f].label}</span>
                  <span className="block text-[11px] leading-snug text-slate-500">{FORMAT_META[f].blurb}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Date range">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => {
                const r = presetRange(p.id);
                const on = r.from === from && r.to === to;
                return (
                  <button key={p.id} type="button" aria-pressed={on} onClick={() => { setFrom(r.from); setTo(r.to); }} className={chip(on)}>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-xs text-slate-500">
                From
                <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`input mt-1 py-1.5 text-xs ${from && to && from > to ? "input-error" : ""}`} />
              </label>
              <label className="text-xs text-slate-500">
                To
                <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`input mt-1 py-1.5 text-xs ${from && to && from > to ? "input-error" : ""}`} />
              </label>
            </div>
          </Section>

          <Section title="Categories" hint={categories.length ? `${categories.length} selected` : "All"}>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => {
                const on = categories.includes(c);
                return (
                  <button key={c} type="button" aria-pressed={on} onClick={() => setCategories(on ? categories.filter((x) => x !== c) : [...categories, c])} className={chip(on)}>
                    <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_META[c].color }} />
                    {c}
                  </button>
                );
              })}
            </div>
            {search && <p className="mt-2 text-[11px] text-slate-500">Also matching your search “{search}”.</p>}
          </Section>

          <Section title="Columns">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
              {FIELDS.map((f) => (
                <label key={f.key} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={opts.fields.includes(f.key)} onChange={() => toggleField(f.key)} className="h-4 w-4 rounded border-slate-300" />
                  {f.label}
                </label>
              ))}
            </div>
          </Section>

          <Section title="Formatting">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-slate-500">
                Date format
                <select className="input mt-1 py-1.5 text-xs" value={opts.dateStyle} onChange={(e) => set("dateStyle", e.target.value as DateStyle)}>
                  <option value="iso">2026-12-31 (ISO)</option>
                  <option value="us">12/31/2026 (US)</option>
                  <option value="eu">31/12/2026 (EU)</option>
                  <option value="long">December 31, 2026</option>
                </select>
              </label>
              <label className="text-xs text-slate-500">
                Sort by
                <select className="input mt-1 py-1.5 text-xs" value={opts.sort} onChange={(e) => set("sort", e.target.value as SortKey)}>
                  <option value="date-desc">Newest first</option>
                  <option value="date-asc">Oldest first</option>
                  <option value="amount-desc">Highest amount</option>
                  <option value="amount-asc">Lowest amount</option>
                </select>
              </label>
              {opts.format === "csv" && (
                <label className="text-xs text-slate-500">
                  Separator
                  <select className="input mt-1 py-1.5 text-xs" value={opts.delimiter} onChange={(e) => set("delimiter", e.target.value as Delimiter)}>
                    <option value=",">Comma ( , )</option>
                    <option value=";">Semicolon ( ; ) — European Excel</option>
                    <option value={"\t"}>Tab</option>
                  </select>
                </label>
              )}
            </div>
            <div className="mt-3 space-y-1.5">
              {opts.format === "csv" && <Toggle label="Include header row" checked={opts.includeHeader} onChange={(v) => set("includeHeader", v)} />}
              <Toggle label="Add subtotals and grand total" checked={opts.includeSummary} onChange={(v) => set("includeSummary", v)} />
              {opts.format !== "json" && <Toggle label="Show amounts with $ symbol" checked={opts.currencySymbol} onChange={(v) => set("currencySymbol", v)} />}
            </div>
          </Section>

          <Section title="File name">
            <div className="flex items-center rounded-lg border border-slate-200 bg-white shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
              <input
                aria-label="File name"
                className="min-w-0 flex-1 rounded-l-lg border-0 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-0"
                value={opts.filename}
                onChange={(e) => {
                  setFilenameTouched(true);
                  set("filename", e.target.value);
                }}
              />
              <span className="px-3 text-sm text-slate-400">.{FORMAT_META[opts.format].ext}</span>
            </div>
          </Section>
        </div>

        {/* Preview */}
        <div className="flex min-w-0 flex-col">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
            <Stat label="Expenses" value={String(selected.length)} />
            <Stat label="Total" value={formatCurrency(sum(selected))} />
            <Stat label={opts.format === "pdf" ? "Pages (est.)" : "File size"} value={opts.format === "pdf" ? String(Math.max(1, Math.ceil(selected.length / 38))) : formatBytes(size)} />
          </div>
          <p className="mt-4 text-xs font-medium text-slate-500">Preview</p>
          <div className="mt-1.5 max-h-[420px] flex-1 overflow-auto rounded-xl border border-slate-200">
            {opts.format === "json" ? (
              <pre className="whitespace-pre-wrap break-all bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">{built.content.slice(0, 2500)}{built.content.length > 2500 ? "\n…" : ""}</pre>
            ) : (
              <table className="w-full text-xs">
                {(opts.includeHeader || opts.format === "pdf") && (
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>{preview.header.map((h) => <th key={h} className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 text-left font-semibold text-slate-700">{h}</th>)}</tr>
                  </thead>
                )}
                <tbody>
                  {preview.rows.slice(0, 12).map((r, i) => (
                    <tr key={i} className="border-b border-slate-100">{r.map((v, j) => <td key={j} className="max-w-[180px] truncate whitespace-nowrap px-2.5 py-1.5 tabular-nums text-slate-700">{v}</td>)}</tr>
                  ))}
                  {selected.length > 12 && (
                    <tr><td colSpan={preview.header.length} className="px-2.5 py-1.5 text-center text-[11px] text-slate-400">…{selected.length - 12} more rows</td></tr>
                  )}
                  {preview.summary.filter((r) => r.some(Boolean)).map((r, i) => (
                    <tr key={`s${i}`} className="bg-slate-50 font-semibold">{r.map((v, j) => <td key={j} className="whitespace-nowrap px-2.5 py-1.5 tabular-nums">{v}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {rangeTitle(from, to, categories)} · Your choices are remembered for next time.
          </p>
        </div>
      </div>

      {tried && errors.length > 0 && <p className="field-error mt-4" role="alert">{errors[0]}</p>}

      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="hidden text-xs text-slate-500 sm:block">{sanitizeFilename(opts.filename) || "…"}.{FORMAT_META[opts.format].ext}</span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={run} disabled={busy} className="btn-primary">
            <DownloadIcon width={16} height={16} />
            {busy ? "Preparing…" : opts.format === "pdf" ? "Open print dialog" : `Download ${FORMAT_META[opts.format].label}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function rangeTitle(from: string, to: string, categories: Category[]) {
  const range = from || to ? `${from ? formatDate(from) : "Start"} – ${to ? formatDate(to) : "Today"}` : "All time";
  return categories.length ? `${range} · ${categories.join(", ")}` : range;
}

const chip = (on: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${on ? "border-slate-800 bg-slate-800 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`;

function formatBytes(n: number) {
  return n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium text-slate-800">
        {title}
        {hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
      {label}
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="text-sm font-semibold tabular-nums text-slate-900">{value}</p>
    </div>
  );
}
