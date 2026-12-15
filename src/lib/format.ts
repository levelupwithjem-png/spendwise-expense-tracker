export const CURRENCY = "USD";
export const LOCALE = "en-US";

const currencyFmt = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });
const compactFmt = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number): string {
  return currencyFmt.format(value);
}

export function formatCompactCurrency(value: number): string {
  return Math.abs(value) < 1000 ? currencyFmt.format(Math.round(value)).replace(/\.00$/, "") : compactFmt.format(value);
}

/** Parse YYYY-MM-DD as a *local* date (avoids the UTC off-by-one bug). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function formatDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString(LOCALE, { month: "short", day: "numeric", year: "numeric" });
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7); // YYYY-MM
}

export function formatMonthKey(key: string, style: "short" | "long" = "short"): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(LOCALE, {
    month: style,
    year: style === "long" ? "numeric" : "2-digit",
  });
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = parseISODate(iso);
  return !Number.isNaN(d.getTime()) && toISODate(d) === iso;
}
