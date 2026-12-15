"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { filterExpenses, sortExpenses, sum } from "@/lib/analytics";
import { downloadCSV } from "@/lib/csv";
import { formatCurrency, todayISO } from "@/lib/format";
import { EMPTY_FILTERS, type ExpenseFilters, type SortKey } from "@/lib/types";
import { ClearAllButton, LoadSampleButton } from "./DataActions";
import { ExpenseList } from "./ExpenseList";
import { useExpenseModal } from "./ExpenseModalProvider";
import { FilterBar } from "./FilterBar";
import { ExportMenu } from "./cloud/ExportMenu";
import { FilterIcon, ListIcon, PlusIcon } from "./Icons";
import { Card, EmptyState, ErrorBanner, Skeleton } from "./ui";

const PAGE_SIZE = 25;

export function ExpensesView() {
  const { expenses, status, error, retryLoad } = useExpenses();
  const { openAdd } = useExpenseModal();
  const { toast } = useToast();
  const [filters, setFilters] = useState<ExpenseFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("date-desc");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const deferredFilters = useDeferredValue(filters);

  const filtered = useMemo(
    () => sortExpenses(filterExpenses(expenses, deferredFilters), sort),
    [expenses, deferredFilters, sort],
  );
  const total = sum(filtered);
  const viewScope = useMemo(() => {
    const parts = [
      filters.search && `“${filters.search}”`,
      filters.categories.length && filters.categories.join(", "),
      (filters.from || filters.to) && `${filters.from || "start"} → ${filters.to || "today"}`,
    ].filter(Boolean);
    return {
      kind: "custom" as const,
      from: filters.from,
      to: filters.to,
      categories: filters.categories,
      search: filters.search,
      label: parts.length ? `Current view: ${parts.join(" · ")}` : "Current view: all expenses",
    };
  }, [filters]);
  const isFiltered = filtered.length !== expenses.length;

  const updateFilters = (f: ExpenseFilters) => {
    setFilters(f);
    setLimit(PAGE_SIZE);
  };

  const exportCSV = () => {
    if (!filtered.length) return;
    try {
      downloadCSV(filtered, `expenses-${todayISO()}.csv`);
      toast(`Exported ${filtered.length} expense${filtered.length === 1 ? "" : "s"} to CSV`);
    } catch {
      toast("Export failed. Please try again.", { kind: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Expenses</h1>
          <p className="text-sm text-slate-500">Search, filter, edit and export your expenses.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportMenu onQuickCSV={exportCSV} disabled={!filtered.length} viewScope={viewScope} />
          <button onClick={openAdd} className="btn-primary">
            <PlusIcon width={16} height={16} />
            Add expense
          </button>
        </div>
      </div>

      {status === "loading" && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      )}

      {status === "error" && <ErrorBanner message={error ?? "Could not load your expenses."} onRetry={retryLoad} />}

      {status === "ready" && (
        <>
          <Card className="p-4 sm:p-5">
            <FilterBar filters={filters} onChange={updateFilters} sort={sort} onSortChange={setSort} />
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-6">
              <p className="text-sm text-slate-600" aria-live="polite">
                <span className="font-semibold text-slate-900">{filtered.length}</span>{" "}
                {isFiltered ? `of ${expenses.length} ` : ""}expense{filtered.length === 1 ? "" : "s"}
              </p>
              <p className="text-sm text-slate-600">
                Total <span className="font-semibold tabular-nums text-slate-900">{formatCurrency(total)}</span>
              </p>
            </div>

            {expenses.length === 0 ? (
              <EmptyState
                icon={<ListIcon width={22} height={22} />}
                title="No expenses yet"
                message="Start tracking by adding your first expense."
              >
                <button onClick={openAdd} className="btn-primary">
                  <PlusIcon width={16} height={16} /> Add expense
                </button>
                <LoadSampleButton />
              </EmptyState>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<FilterIcon width={22} height={22} />}
                title="No matching expenses"
                message="Try a different search term, date range or category."
              >
                <button onClick={() => updateFilters(EMPTY_FILTERS)} className="btn-secondary">
                  Clear filters
                </button>
              </EmptyState>
            ) : (
              <>
                <ExpenseList expenses={filtered.slice(0, limit)} />
                {filtered.length > limit && (
                  <div className="border-t border-slate-100 p-3 text-center">
                    <button onClick={() => setLimit((l) => l + PAGE_SIZE)} className="btn-ghost">
                      Show more ({filtered.length - limit} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </Card>

          {expenses.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              <LoadSampleButton className="btn-ghost" />
              <ClearAllButton />
            </div>
          )}
        </>
      )}
    </div>
  );
}
