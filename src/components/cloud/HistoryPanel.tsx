"use client";

import { useMemo, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { describeDestination } from "@/lib/cloud/providers";
import { formatBytes } from "@/lib/cloud/schedule";
import { downloadFile, templateMeta } from "@/lib/cloud/templates";
import type { ExportJob } from "@/lib/cloud/types";
import { DownloadIcon, EyeIcon, HistoryIcon, RefreshIcon, XIcon } from "../Icons";
import { ConfirmDialog } from "../Modal";
import { EmptyState } from "../ui";
import { DestinationLogo } from "./ProviderLogo";

type Filter = "all" | "failed" | "scheduled";

const STATUS: Record<ExportJob["status"], { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "bg-slate-100 text-slate-600" },
  waiting: { label: "Waiting for network", cls: "bg-amber-50 text-amber-700" },
  preparing: { label: "Preparing", cls: "bg-sky-50 text-sky-700" },
  uploading: { label: "Uploading", cls: "bg-sky-50 text-sky-700" },
  done: { label: "Delivered", cls: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Failed", cls: "bg-red-50 text-red-700" },
};

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

export function HistoryPanel() {
  const { jobs, openResult, retryJob, dismissJob, clearHistory } = useCloud();
  const [filter, setFilter] = useState<Filter>("all");
  const [confirmClear, setConfirmClear] = useState(false);

  const groups = useMemo(() => {
    const list = jobs.filter((j) => (filter === "failed" ? j.status === "failed" : filter === "scheduled" ? j.trigger === "scheduled" : true));
    const map = new Map<string, ExportJob[]>();
    for (const j of list) {
      const k = dayLabel(j.createdAt);
      map.set(k, [...(map.get(k) ?? []), j]);
    }
    return [...map.entries()];
  }, [jobs, filter]);

  const delivered = jobs.filter((j) => j.status === "done");
  const totalBytes = delivered.reduce((t, j) => t + (j.bytes ?? 0), 0);
  const failedCount = jobs.filter((j) => j.status === "failed").length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <MiniStat label="Delivered" value={String(delivered.length)} />
        <MiniStat label="Data sent" value={formatBytes(totalBytes)} />
        <MiniStat label="Failed" value={String(failedCount)} tone={failedCount ? "red" : undefined} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="tablist" aria-label="Filter history">
          {(["all", "scheduled", "failed"] as Filter[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-md px-3 py-1 capitalize transition ${filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              {f}
            </button>
          ))}
        </div>
        {jobs.length > 0 && (
          <button onClick={() => setConfirmClear(true)} className="btn-ghost px-2.5 py-1.5 text-xs text-slate-500">
            Clear history
          </button>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <EmptyState icon={<HistoryIcon width={22} height={22} />} title={filter === "all" ? "No exports yet" : `No ${filter} exports`} message="Every export, sync and scheduled run will be logged here." />
        </div>
      ) : (
        groups.map(([day, list]) => (
          <section key={day}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{day}</h3>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
              {list.map((j) => {
                const meta = templateMeta(j.spec.templateId);
                const st = STATUS[j.status];
                return (
                  <li key={j.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <DestinationLogo destination={j.spec.destination} size={34} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {meta.icon} {meta.name} <span className="font-normal text-slate-400">→</span> {describeDestination(j.spec.destination)}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                          <span className="tabular-nums">{new Date(j.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
                          {j.trigger === "scheduled" && <span className="rounded bg-violet-50 px-1.5 text-violet-700">⏰ {j.scheduleName ?? "Scheduled"}</span>}
                          {j.trigger === "retry" && <span className="rounded bg-slate-100 px-1.5">Retry</span>}
                          {j.scopeLabel && <span className="truncate">{j.scopeLabel}</span>}
                          {j.rows !== undefined && <span>{j.rows} rows · {formatBytes(j.bytes ?? 0)}</span>}
                        </p>
                        {j.error && <p className="mt-0.5 text-[11px] text-red-600">{j.error}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 sm:justify-end">
                      <span className={`mr-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${st.cls}`}>
                        {st.label}
                        {j.status === "uploading" ? ` ${j.progress}%` : ""}
                      </span>
                      {j.status === "done" && (
                        <button onClick={() => openResult(j)} className="icon-btn" aria-label="View result" title="View">
                          <EyeIcon width={15} height={15} />
                        </button>
                      )}
                      {j.status === "done" && j.content && (
                        <button onClick={() => downloadFile(j.filename!, j.mime!, j.content!)} className="icon-btn" aria-label="Download file" title="Download this snapshot">
                          <DownloadIcon width={15} height={15} />
                        </button>
                      )}
                      {j.status === "failed" && !j.dismissed && (
                        <>
                          <button onClick={() => retryJob(j.id)} className="btn-secondary px-2.5 py-1 text-xs">
                            <RefreshIcon width={13} height={13} /> Retry
                          </button>
                          <button onClick={() => dismissJob(j.id)} className="icon-btn" aria-label="Dismiss" title="Dismiss">
                            <XIcon width={14} height={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear export history?"
        message="This removes the log and stored file snapshots on this device. Files already delivered elsewhere aren't affected."
        confirmLabel="Clear history"
        onConfirm={clearHistory}
        onClose={() => setConfirmClear(false)}
      />
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: "red" }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-card">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className={`text-lg font-semibold tabular-nums ${tone === "red" ? "text-red-600" : "text-slate-900"}`}>{value}</p>
    </div>
  );
}
