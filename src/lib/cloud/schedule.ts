import type { Frequency, Schedule } from "./types";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The first run strictly after `after` for the given cadence. */
export function computeNextRun(
  s: Pick<Schedule, "frequency" | "weekday" | "dayOfMonth" | "time">,
  after: Date = new Date(),
): string {
  const [hh, mm] = s.time.split(":").map(Number);
  const at = (date: Date) => {
    const c = new Date(date);
    c.setHours(hh, mm, 0, 0);
    return c;
  };
  let candidate = at(after);
  if (s.frequency === "daily") {
    if (candidate <= after) candidate.setDate(candidate.getDate() + 1);
  } else if (s.frequency === "weekly") {
    const diff = (s.weekday - candidate.getDay() + 7) % 7;
    candidate.setDate(candidate.getDate() + diff);
    if (candidate <= after) candidate.setDate(candidate.getDate() + 7);
  } else {
    candidate = at(new Date(after.getFullYear(), after.getMonth(), s.dayOfMonth));
    if (candidate <= after) candidate = at(new Date(after.getFullYear(), after.getMonth() + 1, s.dayOfMonth));
  }
  return candidate.toISOString();
}

export function describeCadence(s: Pick<Schedule, "frequency" | "weekday" | "dayOfMonth" | "time">): string {
  const time = formatTime(s.time);
  const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
  const byFreq: Record<Frequency, string> = {
    daily: `Every day at ${time}`,
    weekly: `Every ${WEEKDAYS[s.weekday]} at ${time}`,
    monthly: `Monthly on the ${ordinal(s.dayOfMonth)} at ${time}`,
  };
  return byFreq[s.frequency];
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return diff < 0 ? "just now" : "in a moment";
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
