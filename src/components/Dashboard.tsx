"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { currentMonthKey, sortExpenses } from "@/lib/analytics";
import { monthKey } from "@/lib/format";
import { CategoryBreakdown } from "./CategoryBreakdown";
import { LoadSampleButton } from "./DataActions";
import { ExpenseList } from "./ExpenseList";
import { useExpenseModal } from "./ExpenseModalProvider";
import { ChartIcon, PlusIcon } from "./Icons";
import { MonthlyChart } from "./MonthlyChart";
import { SummaryCards } from "./SummaryCards";
import { Card, CardHeader, EmptyState, ErrorBanner, Skeleton } from "./ui";

export function Dashboard() {
  const { expenses, status, error, retryLoad } = useExpenses();
  const { openAdd } = useExpenseModal();
  const [scope, setScope] = useState<"month" | "all">("month");

  const recent = useMemo(() => sortExpenses(expenses, "date-desc").slice(0, 6), [expenses]);
  const scoped = useMemo(() => {
    const cur = currentMonthKey();
    return scope === "month" ? expenses.filter((e) => monthKey(e.date) === cur) : expenses;
  }, [expenses, scope]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">An overview of where your money goes.</p>
        </div>
      </div>

      {status === "loading" && <DashboardSkeleton />}

      {status === "error" && (
        <ErrorBanner message={error ?? "Could not load your expenses."} onRetry={retryLoad}>
          <LoadSampleButton />
        </ErrorBanner>
      )}

      {status === "ready" && expenses.length === 0 && (
        <Card>
          <EmptyState
            icon={<ChartIcon width={22} height={22} />}
            title="No expenses yet"
            message="Add your first expense to see spending summaries and charts — or load sample data to explore the app."
          >
            <button onClick={openAdd} className="btn-primary">
              <PlusIcon width={16} height={16} /> Add expense
            </button>
            <LoadSampleButton />
          </EmptyState>
        </Card>
      )}

      {status === "ready" && expenses.length > 0 && (
        <>
          <SummaryCards expenses={expenses} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader title="Monthly spending" subtitle="Last 6 months" />
              <div className="px-5 pb-5 pt-4 sm:px-6">
                <MonthlyChart expenses={expenses} />
              </div>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="By category"
                subtitle={scope === "month" ? "This month" : "All time"}
                action={
                  <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="tablist">
                    {(["month", "all"] as const).map((s) => (
                      <button
                        key={s}
                        role="tab"
                        aria-selected={scope === s}
                        onClick={() => setScope(s)}
                        className={`rounded-md px-2.5 py-1 transition ${
                          scope === s ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        {s === "month" ? "Month" : "All time"}
                      </button>
                    ))}
                  </div>
                }
              />
              <div className="px-5 pb-5 pt-4 sm:px-6">
                <CategoryBreakdown expenses={scoped} />
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Recent expenses"
              action={
                <Link href="/expenses" className="text-sm font-medium text-brand-600 hover:text-brand-700">
                  View all →
                </Link>
              }
            />
            <div className="pb-2 pt-2">
              <ExpenseList expenses={recent} compact />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Skeleton className="h-80 rounded-2xl lg:col-span-3" />
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
      </div>
    </div>
  );
}
