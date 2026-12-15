import { sum, totalsByCategory } from "../analytics";
import { formatCurrency, formatDate, formatMonthKey, monthKey } from "../format";
import type { Expense } from "../types";

export interface Digest {
  total: number;
  count: number;
  average: number;
  topCategory?: { category: string; total: number; share: number };
  largest?: Expense;
  busiestMonth?: { month: string; total: number };
  insights: string[];
}

/** Plain-language findings used by summaries, emails and chat digests. */
export function buildDigest(expenses: Expense[]): Digest {
  const total = sum(expenses);
  const count = expenses.length;
  const cats = totalsByCategory(expenses);
  const largest = [...expenses].sort((a, b) => b.amount - a.amount)[0];
  const months = new Map<string, number>();
  for (const e of expenses) months.set(monthKey(e.date), (months.get(monthKey(e.date)) ?? 0) + e.amount);
  const monthList = [...months.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const busiest = [...monthList].sort((a, b) => b[1] - a[1])[0];

  const insights: string[] = [];
  if (cats[0] && total > 0) {
    insights.push(`${cats[0].category} was your biggest category at ${formatCurrency(cats[0].total)} (${Math.round((cats[0].total / total) * 100)}% of spending).`);
  }
  if (monthList.length >= 2) {
    const [prevKey, prev] = monthList[monthList.length - 2];
    const [curKey, cur] = monthList[monthList.length - 1];
    if (prev > 0) {
      const pct = Math.round(((cur - prev) / prev) * 100);
      insights.push(
        `${formatMonthKey(curKey, "long")} spending is ${pct >= 0 ? "up" : "down"} ${Math.abs(pct)}% compared with ${formatMonthKey(prevKey, "long")}.`,
      );
    }
  }
  if (largest) insights.push(`Largest single expense: ${largest.description} (${formatCurrency(largest.amount)}) on ${formatDate(largest.date)}.`);
  const small = expenses.filter((e) => e.amount < 10);
  if (small.length >= 5) {
    insights.push(`${small.length} small purchases under $10 added up to ${formatCurrency(sum(small))}.`);
  }
  const recurring = new Map<string, number>();
  for (const e of expenses) recurring.set(e.description, (recurring.get(e.description) ?? 0) + 1);
  const repeat = [...recurring.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1])[0];
  if (repeat) insights.push(`“${repeat[0]}” appears ${repeat[1]} times — a candidate for a budget.`);

  return {
    total,
    count,
    average: count ? total / count : 0,
    topCategory: cats[0] ? { category: cats[0].category, total: cats[0].total, share: total ? cats[0].total / total : 0 } : undefined,
    largest,
    busiestMonth: busiest ? { month: busiest[0], total: busiest[1] } : undefined,
    insights,
  };
}
