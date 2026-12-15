"use client";

import { formatCurrency, formatDate } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { useExpenseModal } from "./ExpenseModalProvider";
import { EditIcon, TrashIcon } from "./Icons";
import { CategoryBadge, CategoryIcon } from "./ui";

export function ExpenseList({ expenses, compact = false }: { expenses: Expense[]; compact?: boolean }) {
  const { openEdit, requestDelete } = useExpenseModal();

  return (
    <>
      {/* Desktop table */}
      <div className={compact ? "hidden" : "hidden md:block"}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <th className="py-3 pl-6 pr-3 font-medium">Date</th>
              <th className="px-3 py-3 font-medium">Description</th>
              <th className="px-3 py-3 font-medium">Category</th>
              <th className="px-3 py-3 text-right font-medium">Amount</th>
              <th className="py-3 pl-3 pr-6">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {expenses.map((e) => (
              <tr key={e.id} className="group transition hover:bg-slate-50/70">
                <td className="whitespace-nowrap py-3 pl-6 pr-3 tabular-nums text-slate-500">{formatDate(e.date)}</td>
                <td className="max-w-xs truncate px-3 py-3 font-medium text-slate-800" title={e.description}>
                  {e.description}
                </td>
                <td className="px-3 py-3">
                  <CategoryBadge category={e.category} />
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {formatCurrency(e.amount)}
                </td>
                <td className="py-3 pl-3 pr-6">
                  <RowActions onEdit={() => openEdit(e)} onDelete={() => requestDelete(e)} label={e.description} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile / compact list */}
      <ul className={`divide-y divide-slate-100 ${compact ? "" : "md:hidden"}`}>
        {expenses.map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <CategoryIcon category={e.category} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{e.description}</p>
              <p className="text-xs text-slate-500">
                {formatDate(e.date)} · {e.category}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums text-slate-900">{formatCurrency(e.amount)}</p>
            </div>
            {!compact && <RowActions onEdit={() => openEdit(e)} onDelete={() => requestDelete(e)} label={e.description} />}
          </li>
        ))}
      </ul>
    </>
  );
}

function RowActions({ onEdit, onDelete, label }: { onEdit: () => void; onDelete: () => void; label: string }) {
  return (
    <div className="flex justify-end gap-0.5 md:opacity-0 md:transition md:group-hover:opacity-100 md:group-focus-within:opacity-100">
      <button onClick={onEdit} className="icon-btn" aria-label={`Edit ${label}`} title="Edit">
        <EditIcon width={16} height={16} />
      </button>
      <button onClick={onDelete} className="icon-btn hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${label}`} title="Delete">
        <TrashIcon width={16} height={16} />
      </button>
    </div>
  );
}
