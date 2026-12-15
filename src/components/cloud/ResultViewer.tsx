"use client";

import { useMemo } from "react";
import { useCloud } from "@/hooks/useCloud";
import { parseCSV } from "@/lib/cloud/csvParse";
import { describeDestination, PROVIDERS } from "@/lib/cloud/providers";
import { formatBytes } from "@/lib/cloud/schedule";
import { downloadFile, templateMeta } from "@/lib/cloud/templates";
import type { ExportJob } from "@/lib/cloud/types";
import { formatCurrency } from "@/lib/format";
import { CheckIcon, DownloadIcon } from "../Icons";
import { Modal } from "../Modal";
import { FilePreview, SheetGrid } from "./FilePreview";
import { ProviderLogo } from "./ProviderLogo";

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export function ResultViewer() {
  const { viewing, closeResult } = useCloud();
  if (!viewing) return null;
  const meta = templateMeta(viewing.spec.templateId);
  const titles: Record<ExportJob["spec"]["destination"]["type"], string> = {
    download: "Export preview",
    email: "Sent email",
    sheets: "Google Sheets (preview)",
    drive: `${viewing.spec.destination.type === "drive" ? PROVIDERS[viewing.spec.destination.provider].name : ""} files (preview)`,
    slack: "Slack message (preview)",
  };
  return (
    <Modal open title={titles[viewing.spec.destination.type]} description={`${meta.name} · ${describeDestination(viewing.spec.destination)}`} onClose={closeResult} size="xl">
      <Body job={viewing} />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span>
          Simulated delivery · {viewing.rows ?? 0} rows · {formatBytes(viewing.bytes ?? 0)} · {when(viewing.finishedAt)}
        </span>
        {viewing.content && (
          <button onClick={() => downloadFile(viewing.filename!, viewing.mime!, viewing.content!)} className="btn-secondary">
            <DownloadIcon width={15} height={15} /> Download copy
          </button>
        )}
      </div>
    </Modal>
  );
}

function Body({ job }: { job: ExportJob }) {
  const d = job.spec.destination;
  switch (d.type) {
    case "email":
      return <EmailPreview job={job} />;
    case "sheets":
      return <SheetsPreview job={job} />;
    case "drive":
      return <DriveBrowser job={job} />;
    case "slack":
      return <SlackPreview job={job} />;
    default:
      return <FilePreview mime={job.mime} content={job.content} />;
  }
}

function Timeline({ steps }: { steps: string[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-emerald-700">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5">
            <CheckIcon width={11} height={11} /> {s}
          </span>
          {i < steps.length - 1 && <span className="h-px w-4 bg-emerald-200" />}
        </li>
      ))}
    </ol>
  );
}

function EmailPreview({ job }: { job: ExportJob }) {
  const d = job.spec.destination as Extract<ExportJob["spec"]["destination"], { type: "email" }>;
  return (
    <div className="space-y-4">
      <Timeline steps={["Queued", "Rendered", "Sent", `Delivered to ${d.to.length} recipient${d.to.length > 1 ? "s" : ""}`]} />
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div className="space-y-1 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-600">
          <p><span className="inline-block w-14 text-slate-400">From</span>Spendwise Reports &lt;reports@spendwise.example&gt;</p>
          <p><span className="inline-block w-14 text-slate-400">To</span>{d.to.join(", ")}</p>
          <p><span className="inline-block w-14 text-slate-400">Subject</span><b className="text-slate-900">{d.subject}</b></p>
        </div>
        <div className="space-y-4 px-5 py-5 text-sm text-slate-700">
          {d.message && <p className="whitespace-pre-line">{d.message}</p>}
          <div className="rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 p-4 text-white">
            <p className="text-[11px] uppercase tracking-wider opacity-80">{job.scopeLabel}</p>
            <p className="text-2xl font-semibold">{formatCurrency(job.total ?? 0)}</p>
            <p className="text-xs opacity-90">{job.rows} rows in this export</p>
          </div>
          {!!job.insights?.length && (
            <ul className="list-disc space-y-1 pl-5 text-[13px]">
              {job.insights.slice(0, 3).map((i) => <li key={i}>{i}</li>)}
            </ul>
          )}
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
            📎 <b>{job.filename}</b> <span className="text-slate-400">{formatBytes(job.bytes ?? 0)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SheetsPreview({ job }: { job: ExportJob }) {
  const d = job.spec.destination as Extract<ExportJob["spec"]["destination"], { type: "sheets" }>;
  const rows = useMemo(() => (job.content ? parseCSV(job.content) : []), [job.content]);
  const width = Math.max(1, ...rows.map((r) => r.length));
  return (
    <div className="space-y-3">
      <Timeline steps={[d.mode === "new" ? "Spreadsheet created" : "Spreadsheet found", `${job.rows} rows ${d.mode === "new" ? "written" : "appended"}`, "Formatting applied"]} />
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
          <ProviderLogo id="google-sheets" size={26} />
          <div>
            <p className="text-sm font-medium text-slate-900">{d.mode === "new" ? `${d.sheetName} — ${job.scopeLabel}` : d.sheetName}</p>
            <p className="text-[11px] text-slate-500">Last edit was seconds ago by Spendwise</p>
          </div>
        </div>
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[11px] text-slate-500">
          <span className="rounded bg-white px-1.5 ring-1 ring-slate-200">A1</span> fx <span className="text-slate-700">{rows[0]?.[0]}</span>
        </div>
        {job.content ? <SheetGrid rows={rows.slice(0, 16)} width={width} more={Math.max(0, rows.length - 16)} /> : <FilePreview />}
        <div className="flex gap-1 border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
          <span className="rounded-t bg-white px-3 py-1 font-medium text-emerald-700 ring-1 ring-slate-200">{templateMeta(job.spec.templateId).name}</span>
          <span className="px-3 py-1 text-slate-500">+</span>
        </div>
      </div>
    </div>
  );
}

function DriveBrowser({ job }: { job: ExportJob }) {
  const { jobs } = useCloud();
  const d = job.spec.destination as Extract<ExportJob["spec"]["destination"], { type: "drive" }>;
  const files = jobs.filter(
    (j) => j.status === "done" && j.spec.destination.type === "drive" && j.spec.destination.provider === d.provider,
  );
  return (
    <div className="space-y-3">
      <Timeline steps={["Uploaded", "Checksum verified", "Available on all devices"]} />
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <ProviderLogo id={d.provider} size={26} />
          <p className="font-mono text-xs text-slate-600">{d.folder}</p>
        </div>
        <ul className="divide-y divide-slate-100">
          {files.map((f) => {
            const folder = f.spec.destination.type === "drive" ? f.spec.destination.folder : "";
            return (
              <li key={f.id} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${f.id === job.id ? "bg-brand-50/60" : ""}`}>
                <span className="text-lg" aria-hidden>{templateMeta(f.spec.templateId).icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800">{f.filename}</p>
                  <p className="text-[11px] text-slate-500">{folder} · {formatBytes(f.bytes ?? 0)} · {when(f.finishedAt)}</p>
                </div>
                {f.id === job.id && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">New</span>}
                {f.content && (
                  <button onClick={() => downloadFile(f.filename!, f.mime!, f.content!)} className="icon-btn" aria-label={`Download ${f.filename}`}>
                    <DownloadIcon width={15} height={15} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function SlackPreview({ job }: { job: ExportJob }) {
  const d = job.spec.destination as Extract<ExportJob["spec"]["destination"], { type: "slack" }>;
  const meta = templateMeta(job.spec.templateId);
  return (
    <div className="space-y-3">
      <Timeline steps={["Posted", "File attached"]} />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-900">{d.channel}</div>
        <div className="flex gap-3 px-4 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 16l5-5 4 4 5-7" />
            </svg>
          </span>
          <div className="min-w-0 text-sm text-slate-800">
            <p>
              <b>Spendwise</b> <span className="rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">APP</span>{" "}
              <span className="text-xs text-slate-400">{when(job.finishedAt)}</span>
            </p>
            <p className="mt-1">
              {meta.icon} <b>{meta.name}</b> for <i>{job.scopeLabel}</i>: <b>{formatCurrency(job.total ?? 0)}</b> across {job.rows} rows
            </p>
            <div className="mt-2 border-l-4 border-brand-500 pl-3 text-[13px] text-slate-700">
              {(job.insights ?? []).slice(0, 3).map((i) => <p key={i}>• {i}</p>)}
            </div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
              📎 <b>{job.filename}</b> <span className="text-slate-400">{formatBytes(job.bytes ?? 0)}</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">👀 2 &nbsp; ✅ 1</p>
          </div>
        </div>
      </div>
    </div>
  );
}
