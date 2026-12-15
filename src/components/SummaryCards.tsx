"use client";

import { useMemo } from "react";
import { currentMonthKey, dailyAverageThisMonth, previousMonthKey, sum, totalsByCategory } from "@/lib/analytics";
import { CATEGORY_META } from "@/lib/categories";
import { formatCurrency, formatMonthKey, monthKey } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { ArrowDownIcon, ArrowUpIcon, CalendarIcon, TagIcon, TrendIcon, WalletIcon } from "./Icons";

export function SummaryCards({ expenses }: { expenses: Expense[] }) {
  const stats = useMemo(() => {
    const cur = currentMonthKey();
    const prev = previousMonthKey();
    const thisMonth = expenses.filter((e) => monthKey(e.date) === cur);
    const lastMonth = expenses.filter((e) => monthKey(e.date) === prev);
    const thisTotal = sum(thisMonth);
    const lastTotal = sum(lastMonth);
    const top = totalsByCategory(thisMonth.length ? thisMonth : expenses)[0];
    return {
      total: sum(expenses),
      count: expenses.length,
      thisTotal,
      thisCount: thisMonth.length,
      lastTotal,
      change: lastTotal > 0 ? ((thisTotal - lastTotal) / lastTotal) * 100 : null,
      dailyAvg: dailyAverageThisMonth(expenses),
      top,
      topBase: thisMonth.length ? thisTotal : sum(expenses),
      topScope: thisMonth.length ? "this month" : "all time",
      cur,
    };
  }, [expenses]);

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatCard
        icon={<WalletIcon />}
        label="Total spending"
        value={formatCurrency(stats.total)}
        foot={`${stats.count} expense${stats.count === 1 ? "" : "s"} recorded`}
      />
      <StatCard
        icon={<CalendarIcon />}
        label={`${formatMonthKey(stats.cur, "long")}`}
        value={formatCurrency(stats.thisTotal)}
        foot={
          stats.change === null ? (
            `${stats.thisCount} expense${stats.thisCount === 1 ? "" : "s"} this month`
          ) : (
            <span className="inline-flex items-center gap-1">
              <span
                className={`inline-flex items-center gap-0.5 font-medium ${stats.change > 0 ? "text-red-600" : "text-emerald-700"}`}
              >
                {stats.change > 0 ? <ArrowUpIcon width={12} height={12} /> : <ArrowDownIcon width={12} height={12} />}
                {Math.abs(stats.change).toFixed(0)}%
              </span>
              vs last month
            </span>
          )
        }
      />
      <StatCard
        icon={<TrendIcon />}
        label="Daily average"
        value={formatCurrency(stats.dailyAvg)}
        foot="This month, per day"
      />
      <StatCard
        icon={<TagIcon />}
        label="Top category"
        value={
          stats.top ? (
            <span className="flex items-center gap-2">
              <span aria-hidden>{CATEGORY_META[stats.top.category].icon}</span>
              {stats.top.category}
            </span>
          ) : (
            "—"
          )
        }
        foot={
          stats.top
            ? `${formatCurrency(stats.top.total)} · ${Math.round((stats.top.total / stats.topBase) * 100)}% ${stats.topScope}`
            : "No data yet"
        }
      />
    </div>
  );
}

function StatCard({ icon, label, value, foot }: { icon: React.ReactNode; label: string; value: React.ReactNode; foot: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center gap-2 text-slate-500">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">{icon}</span>
        <span className="truncate text-xs font-medium sm:text-sm">{label}</span>
      </div>
      <div className="mt-3 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-2xl">{value}</div>
      <div className="mt-1 truncate text-xs text-slate-500">{foot}</div>
    </div>
  );
}
