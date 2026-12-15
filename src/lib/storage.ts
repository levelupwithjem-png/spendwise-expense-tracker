import { isCategory, type Expense } from "./types";
import { isValidISODate } from "./format";

const STORAGE_KEY = "expense-tracker:expenses:v1";

export class StorageError extends Error {}

function isExpense(value: unknown): value is Expense {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    typeof e.date === "string" &&
    isValidISODate(e.date) &&
    typeof e.amount === "number" &&
    Number.isFinite(e.amount) &&
    isCategory(e.category) &&
    typeof e.description === "string"
  );
}

export function loadExpenses(): Expense[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new StorageError("Saved data is corrupted and could not be read.");
  }
  if (!Array.isArray(parsed)) throw new StorageError("Saved data has an unexpected format.");
  const now = new Date().toISOString();
  return parsed.filter(isExpense).map((e) => ({
    ...e,
    createdAt: e.createdAt ?? now,
    updatedAt: e.updatedAt ?? now,
  }));
}

/** Keep only well-formed expenses from untrusted input (e.g. an imported backup). */
export function sanitizeExpenses(items: unknown[]): Expense[] {
  const now = new Date().toISOString();
  return items.filter(isExpense).map((e) => ({
    id: e.id,
    date: e.date,
    amount: Math.round(e.amount * 100) / 100,
    category: e.category,
    description: e.description.slice(0, 200),
    createdAt: typeof e.createdAt === "string" ? e.createdAt : now,
    updatedAt: typeof e.updatedAt === "string" ? e.updatedAt : now,
  }));
}

export function saveExpenses(expenses: Expense[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  } catch (err) {
    const quota = err instanceof DOMException && (err.name === "QuotaExceededError" || err.code === 22);
    throw new StorageError(quota ? "Storage is full. Export and remove old expenses." : "Could not save your changes.");
  }
}

export function clearStorage(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
