"use client";

import { CATEGORY_META } from "@/lib/categories";
import { toISODate, todayISO } from "@/lib/format";
import { CATEGORIES, EMPTY_FILTERS, type Category, type ExpenseFilters, type SortKey } from "@/lib/types";
import { SearchIcon, XIcon } from "./Icons";

const PRESETS = [
  { id: "all", label: "All time" },
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "ytd", label: "This year" },
  { id: "custom", label: "Custom range" },
] as const;

type PresetId = (typeof PRESETS)[number]["id"];

function presetRange(id: PresetId): { from: string; to: string } | null {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  switch (id) {
    case "all":
      return { from: "", to: "" };
    case "this-month":
      return { from: toISODate(new Date(y, m, 1)), to: todayISO() };
    case "last-month":
      return { from: toISODate(new Date(y, m - 1, 1)), to: toISODate(new Date(y, m, 0)) };
    case "30d":
      return { from: toISODate(new Date(y, m, d - 29)), to: todayISO() };
    case "90d":
      return { from: toISODate(new Date(y, m, d - 89)), to: todayISO() };
    case "ytd":
      return { from: toISODate(new Date(y, 0, 1)), to: todayISO() };
    default:
      return null;
  }
}

function detectPreset(f: ExpenseFilters): PresetId {
  for (const p of PRESETS) {
    const r = presetRange(p.id);
    if (r && r.from === f.from && r.to === f.to) return p.id;
  }
  return "custom";
}

interface Props {
  filters: ExpenseFilters;
  onChange: (f: ExpenseFilters) => void;
  sort: SortKey;
  onSortChange: (s: SortKey) => void;
}

export function FilterBar({ filters, onChange, sort, onSortChange }: Props) {
  const preset = detectPreset(filters);
  const rangeInvalid = !!filters.from && !!filters.to && filters.from > filters.to;
  const active =
    filters.search !== "" || filters.categories.length > 0 || filters.from !== "" || filters.to !== "";

  const toggleCategory = (c: Category) =>
    onChange({
      ...filters,
      categories: filters.categories.includes(c) ? filters.categories.filter((x) => x !== c) : [...filters.categories, c],
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" width={16} height={16} />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search description, category or amount…"
            aria-label="Search expenses"
            className="input pl-9"
          />
        </div>
        <select
          aria-label="Date range"
          value={preset}
          onChange={(e) => {
            const r = presetRange(e.target.value as PresetId);
            if (r) onChange({ ...filters, ...r });
          }}
          className="input md:w-44"
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id} disabled={p.id === "custom"}>
              {p.label}
            </option>
          ))}
        </select>
        <select aria-label="Sort by" value={sort} onChange={(e) => onSortChange(e.target.value as SortKey)} className="input md:w-44">
          <option value="date-desc">Newest first</option>
          <option value="date-asc">Oldest first</option>
          <option value="amount-desc">Highest amount</option>
          <option value="amount-asc">Lowest amount</option>
        </select>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {CATEGORIES.map((c) => {
            const on = filters.categories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCategory(c)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  on ? "border-slate-800 bg-slate-800 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_META[c].color }} aria-hidden />
                {c}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-500">
            From
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => onChange({ ...filters, from: e.target.value })}
              className={`input w-auto py-1.5 text-xs ${rangeInvalid ? "input-error" : ""}`}
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-500">
            To
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => onChange({ ...filters, to: e.target.value })}
              className={`input w-auto py-1.5 text-xs ${rangeInvalid ? "input-error" : ""}`}
            />
          </label>
          {active && (
            <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="btn-ghost px-2.5 py-1.5 text-xs">
              <XIcon width={14} height={14} />
              Clear filters
            </button>
          )}
        </div>
      </div>
      {rangeInvalid && <p className="field-error">The start date must be before the end date.</p>}
    </div>
  );
}
