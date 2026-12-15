import { toISODate } from "./format";
import { generateId } from "./storage";
import type { Category, Expense } from "./types";

const TEMPLATES: [Category, string, number, number][] = [
  ["Food", "Groceries – Whole Foods", 60, 140],
  ["Food", "Lunch with team", 12, 35],
  ["Food", "Coffee", 4, 7],
  ["Food", "Dinner out", 30, 90],
  ["Transportation", "Gas", 35, 65],
  ["Transportation", "Uber ride", 12, 40],
  ["Transportation", "Monthly transit pass", 90, 90],
  ["Entertainment", "Movie tickets", 18, 32],
  ["Entertainment", "Streaming subscription", 15.99, 15.99],
  ["Entertainment", "Concert", 60, 150],
  ["Shopping", "New sneakers", 70, 140],
  ["Shopping", "Amazon order", 20, 120],
  ["Shopping", "Home supplies", 15, 60],
  ["Bills", "Electricity bill", 70, 130],
  ["Bills", "Internet", 65, 65],
  ["Bills", "Phone plan", 45, 45],
  ["Other", "Gift for a friend", 25, 80],
  ["Other", "Haircut", 30, 45],
];

/** Generates ~6 months of realistic sample expenses ending today. */
export function generateSampleExpenses(): Expense[] {
  const out: Expense[] = [];
  const today = new Date();
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let daysAgo = 0; daysAgo < 180; daysAgo++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
    const perDay = rand() < 0.35 ? 0 : rand() < 0.7 ? 1 : 2;
    for (let i = 0; i < perDay; i++) {
      const [category, description, min, max] = TEMPLATES[Math.floor(rand() * TEMPLATES.length)];
      const amount = Math.round((min + rand() * (max - min)) * 100) / 100;
      const stamp = new Date(d.getTime() + i * 1000).toISOString();
      out.push({ id: generateId(), date: toISODate(d), amount, category, description, createdAt: stamp, updatedAt: stamp });
    }
  }
  return out;
}
