"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { relativeTime } from "@/lib/cloud/schedule";
import { CloudCheckIcon, CloudIcon, CloudOffIcon, RefreshIcon } from "../Icons";

export function useSyncLabel() {
  const { syncState, lastSyncAt, activeJobs } = useCloud();
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  switch (syncState) {
    case "offline":
      return { tone: "amber", label: "Offline · exports paused", short: "Offline", Icon: CloudOffIcon } as const;
    case "syncing":
      return { tone: "blue", label: `Syncing ${activeJobs.length} export${activeJobs.length > 1 ? "s" : ""}…`, short: "Syncing", Icon: RefreshIcon } as const;
    case "attention":
      return { tone: "red", label: "An export needs attention", short: "Attention", Icon: CloudIcon } as const;
    case "synced":
      return { tone: "green", label: `Synced ${relativeTime(lastSyncAt!)}`, short: "Synced", Icon: CloudCheckIcon } as const;
    default:
      return { tone: "slate", label: "Not synced yet", short: "Cloud", Icon: CloudIcon } as const;
  }
}

const TONES = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-800",
  blue: "border-sky-200 bg-sky-50 text-sky-800",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  red: "border-red-200 bg-red-50 text-red-700",
  slate: "border-slate-200 bg-white text-slate-600",
};

const DOT = { green: "bg-emerald-500", blue: "bg-sky-500", amber: "bg-amber-500", red: "bg-red-500", slate: "bg-slate-300" };

export function SyncStatus({ compact = false }: { compact?: boolean }) {
  const s = useSyncLabel();
  return (
    <Link
      href="/exports/#history"
      title={s.label}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:brightness-95 ${TONES[s.tone]}`}
    >
      <span className="relative flex h-2 w-2">
        {s.tone === "blue" && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${DOT[s.tone]}`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${DOT[s.tone]}`} />
      </span>
      <s.Icon width={14} height={14} className={s.tone === "blue" ? "animate-spin [animation-duration:2s]" : ""} />
      <span className={compact ? "sr-only" : ""}>{s.label}</span>
    </Link>
  );
}
