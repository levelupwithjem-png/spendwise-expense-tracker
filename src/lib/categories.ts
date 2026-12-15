import type { Category } from "./types";

/**
 * Category colors follow a fixed, colorblind-validated categorical order.
 * Color follows the category (never its rank), so a category keeps its color
 * everywhere in the app regardless of filtering or sorting.
 */
export const CATEGORY_META: Record<Category, { color: string; soft: string; icon: string }> = {
  Food: { color: "#257de0", soft: "#e8f1fc", icon: "🍽️" },
  Transportation: { color: "#f47230", soft: "#fdeee6", icon: "🚗" },
  Entertainment: { color: "#00b894", soft: "#e0f6f1", icon: "🎬" },
  Shopping: { color: "#f2a600", soft: "#fdf4de", icon: "🛍️" },
  Bills: { color: "#ee7fac", soft: "#fcedf3", icon: "🧾" },
  Other: { color: "#008a17", soft: "#e0f1e3", icon: "📦" },
};
