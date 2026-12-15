"use client";

import { useMemo } from "react";
import { totalsByCategory } from "@/lib/analytics";
import { CATEGORY_META } from "@/lib/categories";
import { formatCurrency } from "@/lib/format";
import type { Expense } from "@/lib/types";

/**
 * Proportion bar + ranked horizontal bars. Every row is directly labeled with
 * name, amount and share, so identity never depends on color alone.
 */
export function CategoryBreakdown({ expenses }: { expenses: Expense[] }) {
  const rows = useMemo(() => totalsByCategory(expenses), [expenses]);
  const total = rows.reduce((t, r) => t + r.total, 0);
  const max = rows[0]?.total ?? 0;

  if (!rows.length) {
    return <p className="py-10 text-center text-sm text-slate-500">No expenses in this period.</p>;
  }

  return (
    <div>
      {/* Share-of-total strip; 2px surface gap between segments */}
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Share of spending by category">
        {rows.map((r) => (
          <div
            key={r.category}
            title={`${r.category}: ${((r.total / total) * 100).toFixed(1)}%`}
            className="h-full transition-all duration-500"
            style={{ width: `${(r.total / total) * 100}%`, backgroundColor: CATEGORY_META[r.category].color }}
          />
        ))}
      </div>

      <ul className="mt-5 space-y-3.5">
        {rows.map((r) => {
          const pct = (r.total / total) * 100;
          return (
            <li key={r.category} title={`${r.count} expense${r.count === 1 ? "" : "s"}`}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-slate-700">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: CATEGORY_META[r.category].color }} />
                  <span className="truncate">{r.category}</span>
                  <span className="text-xs text-slate-400">· {r.count}</span>
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-medium text-slate-900">{formatCurrency(r.total)}</span>
                  <span className="ml-2 inline-block w-10 text-right text-xs text-slate-500">{pct.toFixed(0)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${(r.total / max) * 100}%`, backgroundColor: CATEGORY_META[r.category].color }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
