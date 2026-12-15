"use client";

import { useMemo, useState } from "react";
import { currentMonthKey, monthlyTotals } from "@/lib/analytics";
import { formatCompactCurrency, formatCurrency, formatMonthKey } from "@/lib/format";
import type { Expense } from "@/lib/types";

/** Round an axis max up to a "nice" number so gridlines land on readable values. */
function niceMax(value: number): number {
  if (value <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

export function MonthlyChart({ expenses, months = 6 }: { expenses: Expense[]; months?: number }) {
  const data = useMemo(() => monthlyTotals(expenses, months), [expenses, months]);
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.total)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const cur = currentMonthKey();
  const avg = data.reduce((t, d) => t + d.total, 0) / data.length;

  return (
    <div>
      <div className="mb-6 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight text-slate-900">{formatCurrency(avg)}</span>
        <span className="text-xs text-slate-500">avg / month</span>
      </div>
      <div className="relative flex h-56 gap-3">
        {/* Y axis labels */}
        <div className="relative w-10 shrink-0 text-right text-[11px] tabular-nums text-[#666]">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>
              {formatCompactCurrency(t)}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Gridlines */}
          {ticks.map((t) => (
            <div
              key={t}
              className={`absolute inset-x-0 h-px ${t === 0 ? "bg-[#c2c2c2]" : "bg-[#e7e7e7]"}`}
              style={{ bottom: `${(t / max) * 100}%` }}
            />
          ))}

          {/* Bars */}
          <div className="absolute inset-0 flex items-end gap-2 sm:gap-4" onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => {
              const h = (d.total / max) * 100;
              const isCur = d.month === cur;
              const dim = hover !== null && hover !== i;
              return (
                <div
                  key={d.month}
                  className="group relative flex h-full flex-1 cursor-default items-end justify-center"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  tabIndex={0}
                  aria-label={`${formatMonthKey(d.month, "long")}: ${formatCurrency(d.total)}`}
                >
                  <div
                    className="w-full max-w-[44px] rounded-t transition-all duration-500"
                    style={{
                      height: `${Math.max(h, d.total > 0 ? 1 : 0)}%`,
                      backgroundColor: "#257de0",
                      opacity: dim ? 0.45 : isCur ? 1 : 0.85,
                    }}
                  />
                  {hover === i && (
                    <div
                      className="pointer-events-none absolute z-10 -translate-y-2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
                      style={{ bottom: `${h}%` }}
                    >
                      <div className="text-slate-300">{formatMonthKey(d.month, "long")}</div>
                      <div className="font-semibold tabular-nums">{formatCurrency(d.total)}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* X axis labels */}
      <div className="ml-[52px] mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => (
          <div
            key={d.month}
            className={`flex-1 whitespace-nowrap text-center text-[10px] sm:text-[11px] ${d.month === cur ? "font-semibold text-slate-800" : "text-[#666]"}`}
          >
            {formatMonthKey(d.month)}
          </div>
        ))}
      </div>
    </div>
  );
}
