import { filterExpenses } from "../analytics";
import { formatDate, toISODate } from "../format";
import type { Expense } from "../types";
import type { Frequency, ScopeKind, ScopeSpec } from "./types";

export const SCOPE_LABELS: Record<ScopeKind, string> = {
  all: "All time",
  "this-month": "This month",
  "last-month": "Last month",
  "last-90": "Last 90 days",
  ytd: "This year",
  custom: "Custom range",
  "since-last-run": "New since last export",
  "previous-period": "Previous period",
};

interface Ctx {
  now?: Date;
  lastRunAt?: string;
  frequency?: Frequency;
}

/** Turn a relative scope into concrete dates at the moment the export runs. */
export function resolveScope(scope: ScopeSpec, ctx: Ctx = {}): { from: string; to: string; label: string } {
  const now = ctx.now ?? new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const today = toISODate(now);
  let from = "";
  let to = "";
  switch (scope.kind) {
    case "all":
      break;
    case "this-month":
      from = toISODate(new Date(y, m, 1));
      to = today;
      break;
    case "last-month":
      from = toISODate(new Date(y, m - 1, 1));
      to = toISODate(new Date(y, m, 0));
      break;
    case "last-90":
      from = toISODate(new Date(y, m, d - 89));
      to = today;
      break;
    case "ytd":
      from = toISODate(new Date(y, 0, 1));
      to = today;
      break;
    case "custom":
      from = scope.from ?? "";
      to = scope.to ?? "";
      break;
    case "since-last-run":
      from = ctx.lastRunAt ? toISODate(new Date(ctx.lastRunAt)) : "";
      to = today;
      break;
    case "previous-period":
      if (ctx.frequency === "daily") {
        from = to = toISODate(new Date(y, m, d - 1));
      } else if (ctx.frequency === "weekly") {
        from = toISODate(new Date(y, m, d - 7));
        to = toISODate(new Date(y, m, d - 1));
      } else {
        from = toISODate(new Date(y, m - 1, 1));
        to = toISODate(new Date(y, m, 0));
      }
      break;
  }
  let label = scope.label ?? SCOPE_LABELS[scope.kind];
  if (scope.kind !== "all" && (from || to) && !scope.label) {
    label = `${from ? formatDate(from) : "Start"} – ${to ? formatDate(to) : "Today"}`;
  }
  if (scope.categories.length && !scope.label) label += ` · ${scope.categories.join(", ")}`;
  return { from, to, label };
}

export function applyScope(expenses: Expense[], scope: ScopeSpec, ctx: Ctx = {}) {
  const r = resolveScope(scope, ctx);
  return {
    ...r,
    expenses: filterExpenses(expenses, { search: scope.search ?? "", categories: scope.categories, from: r.from, to: r.to }),
  };
}
