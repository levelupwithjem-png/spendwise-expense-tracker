"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateId, loadExpenses, saveExpenses, StorageError } from "@/lib/storage";
import type { Expense, ExpenseInput } from "@/lib/types";
import { useToast } from "./useToast";

type Status = "loading" | "ready" | "error";

interface ExpensesContextValue {
  expenses: Expense[];
  status: Status;
  error: string | null;
  addExpense: (input: ExpenseInput) => Expense;
  updateExpense: (id: string, input: ExpenseInput) => void;
  deleteExpense: (id: string) => Expense | undefined;
  restoreExpenses: (items: Expense[]) => void;
  replaceAll: (items: Expense[]) => void;
  retryLoad: () => void;
}

const ExpensesContext = createContext<ExpensesContextValue | null>(null);

export function ExpensesProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);
  const skipNextSave = useRef(false);

  const load = useCallback(() => {
    try {
      setExpenses(loadExpenses());
      setStatus("ready");
      setError(null);
      loaded.current = true;
      skipNextSave.current = true;
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to load expenses.");
    }
  }, []);

  useEffect(load, [load]);

  // Persist after every change (but not right after loading).
  useEffect(() => {
    if (!loaded.current) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    try {
      saveExpenses(expenses);
    } catch (err) {
      toast(err instanceof StorageError ? err.message : "Could not save changes.", { kind: "error" });
    }
  }, [expenses, toast]);

  // Keep multiple open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith("expense-tracker:")) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [load]);

  const addExpense = useCallback((input: ExpenseInput) => {
    const now = new Date().toISOString();
    const expense: Expense = { ...input, id: generateId(), createdAt: now, updatedAt: now };
    setExpenses((list) => [expense, ...list]);
    return expense;
  }, []);

  const updateExpense = useCallback((id: string, input: ExpenseInput) => {
    setExpenses((list) => list.map((e) => (e.id === id ? { ...e, ...input, updatedAt: new Date().toISOString() } : e)));
  }, []);

  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;

  const deleteExpense = useCallback((id: string) => {
    const removed = expensesRef.current.find((e) => e.id === id);
    setExpenses((list) => list.filter((e) => e.id !== id));
    return removed;
  }, []);

  const restoreExpenses = useCallback((items: Expense[]) => {
    setExpenses((list) => {
      const ids = new Set(list.map((e) => e.id));
      return [...items.filter((e) => !ids.has(e.id)), ...list];
    });
  }, []);

  const replaceAll = useCallback((items: Expense[]) => {
    // Also recovers from a load error (e.g. corrupted storage) by overwriting it.
    loaded.current = true;
    skipNextSave.current = false;
    setStatus("ready");
    setError(null);
    setExpenses(items);
  }, []);

  const value = useMemo(
    () => ({ expenses, status, error, addExpense, updateExpense, deleteExpense, restoreExpenses, replaceAll, retryLoad: load }),
    [expenses, status, error, addExpense, updateExpense, deleteExpense, restoreExpenses, replaceAll, load],
  );

  return <ExpensesContext.Provider value={value}>{children}</ExpensesContext.Provider>;
}

export function useExpenses() {
  const ctx = useContext(ExpensesContext);
  if (!ctx) throw new Error("useExpenses must be used inside <ExpensesProvider>");
  return ctx;
}
