"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { formatCurrency } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { ExpenseForm } from "./ExpenseForm";
import { Modal } from "./Modal";

interface ExpenseModalContextValue {
  openAdd: () => void;
  openEdit: (expense: Expense) => void;
  requestDelete: (expense: Expense) => void;
}

const ExpenseModalContext = createContext<ExpenseModalContextValue | null>(null);

type ModalState = { mode: "closed" } | { mode: "add" } | { mode: "edit"; expense: Expense };

export function ExpenseModalProvider({ children }: { children: ReactNode }) {
  const { addExpense, updateExpense, deleteExpense, restoreExpenses } = useExpenses();
  const { toast } = useToast();
  const [state, setState] = useState<ModalState>({ mode: "closed" });

  const close = useCallback(() => setState({ mode: "closed" }), []);
  const openAdd = useCallback(() => setState({ mode: "add" }), []);
  const openEdit = useCallback((expense: Expense) => setState({ mode: "edit", expense }), []);

  const requestDelete = useCallback(
    (expense: Expense) => {
      const removed = deleteExpense(expense.id);
      if (!removed) return;
      toast(`Deleted “${removed.description}”`, {
        kind: "info",
        action: { label: "Undo", onClick: () => restoreExpenses([removed]) },
      });
    },
    [deleteExpense, restoreExpenses, toast],
  );

  const value = useMemo(() => ({ openAdd, openEdit, requestDelete }), [openAdd, openEdit, requestDelete]);

  return (
    <ExpenseModalContext.Provider value={value}>
      {children}
      <Modal
        open={state.mode !== "closed"}
        title={state.mode === "edit" ? "Edit expense" : "Add expense"}
        description={state.mode === "edit" ? "Update the details of this expense." : "Record a new expense."}
        onClose={close}
      >
        {state.mode !== "closed" && (
          <ExpenseForm
            key={state.mode === "edit" ? state.expense.id : "new"}
            initial={state.mode === "edit" ? state.expense : undefined}
            submitLabel={state.mode === "edit" ? "Save changes" : "Add expense"}
            onCancel={close}
            onSubmit={(input) => {
              if (state.mode === "edit") {
                updateExpense(state.expense.id, input);
                toast("Expense updated");
              } else {
                addExpense(input);
                toast(`Added ${formatCurrency(input.amount)} · ${input.category}`);
              }
              close();
            }}
          />
        )}
      </Modal>
    </ExpenseModalContext.Provider>
  );
}

export function useExpenseModal() {
  const ctx = useContext(ExpenseModalContext);
  if (!ctx) throw new Error("useExpenseModal must be used inside <ExpenseModalProvider>");
  return ctx;
}
