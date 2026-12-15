import { CATEGORIES, type Category, type Expense, type ExpenseFilters, type SortKey } from "./types";
import { monthKey, parseISODate, toISODate } from "./format";

export function filterExpenses(expenses: Expense[], f: ExpenseFilters): Expense[] {
  const q = f.search.trim().toLowerCase();
  return expenses.filter((e) => {
    if (f.categories.length && !f.categories.includes(e.category)) return false;
    if (f.from && e.date < f.from) return false;
    if (f.to && e.date > f.to) return false;
    if (q) {
      const hay = `${e.description} ${e.category} ${e.amount.toFixed(2)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortExpenses(expenses: Expense[], key: SortKey): Expense[] {
  const out = [...expenses];
  const byCreated = (a: Expense, b: Expense) => b.createdAt.localeCompare(a.createdAt);
  switch (key) {
    case "date-desc":
      return out.sort((a, b) => b.date.localeCompare(a.date) || byCreated(a, b));
    case "date-asc":
      return out.sort((a, b) => a.date.localeCompare(b.date) || -byCreated(a, b));
    case "amount-desc":
      return out.sort((a, b) => b.amount - a.amount);
    case "amount-asc":
      return out.sort((a, b) => a.amount - b.amount);
  }
}

export const sum = (list: Expense[]) => Math.round(list.reduce((t, e) => t + e.amount, 0) * 100) / 100;

export function totalsByCategory(expenses: Expense[]): { category: Category; total: number; count: number }[] {
  const map = new Map<Category, { total: number; count: number }>();
  for (const c of CATEGORIES) map.set(c, { total: 0, count: 0 });
  for (const e of expenses) {
    const m = map.get(e.category)!;
    m.total += e.amount;
    m.count += 1;
  }
  return CATEGORIES.map((category) => ({ category, ...map.get(category)! }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.total - a.total);
}

/** Totals for the last `n` calendar months ending with the month containing `ref`. */
export function monthlyTotals(expenses: Expense[], n = 6, ref = new Date()): { month: string; total: number }[] {
  const months: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    months.push(toISODate(new Date(ref.getFullYear(), ref.getMonth() - i, 1)).slice(0, 7));
  }
  const totals = new Map(months.map((m) => [m, 0]));
  for (const e of expenses) {
    const k = monthKey(e.date);
    if (totals.has(k)) totals.set(k, totals.get(k)! + e.amount);
  }
  return months.map((month) => ({ month, total: totals.get(month)! }));
}

export function currentMonthKey(ref = new Date()): string {
  return toISODate(ref).slice(0, 7);
}

export function previousMonthKey(ref = new Date()): string {
  return toISODate(new Date(ref.getFullYear(), ref.getMonth() - 1, 1)).slice(0, 7);
}

/** Average spend per day over the current month so far. */
export function dailyAverageThisMonth(expenses: Expense[], ref = new Date()): number {
  const key = currentMonthKey(ref);
  const total = sum(expenses.filter((e) => monthKey(e.date) === key));
  return total / ref.getDate();
}

export function dateSpanDays(expenses: Expense[]): number {
  if (!expenses.length) return 0;
  const dates = expenses.map((e) => parseISODate(e.date).getTime());
  return Math.round((Math.max(...dates) - Math.min(...dates)) / 86_400_000) + 1;
}
