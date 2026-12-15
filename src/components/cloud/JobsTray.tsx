"use client";

import { useEffect, useRef, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { destinationShortName } from "@/lib/cloud/providers";
import { templateMeta } from "@/lib/cloud/templates";
import type { ExportJob } from "@/lib/cloud/types";
import { CheckIcon, ChevronDownIcon } from "../Icons";
import { DestinationLogo } from "./ProviderLogo";

const STATUS_TEXT: Record<ExportJob["status"], string> = {
  queued: "Queued",
  waiting: "Waiting for connection",
  preparing: "Preparing file",
  uploading: "Uploading",
  done: "Done",
  failed: "Failed",
};

/** A floating "background activity" panel, like a cloud drive's upload tray. */
export function JobsTray() {
  const { activeJobs, jobs } = useCloud();
  const [collapsed, setCollapsed] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const watched = useRef<string[]>([]);

  useEffect(() => {
    if (activeJobs.length) {
      watched.current = [...new Set([...watched.current, ...activeJobs.map((j) => j.id)])];
      setShowDone(false);
      return;
    }
    if (!watched.current.length) return;
    setShowDone(true);
    const t = setTimeout(() => {
      setShowDone(false);
      watched.current = [];
    }, 4000);
    return () => clearTimeout(t);
  }, [activeJobs]);

  const visible = activeJobs.length > 0 || showDone;
  if (!visible) return null;
  const list = jobs.filter((j) => watched.current.includes(j.id)).slice(0, 5);
  const running = activeJobs.length;
  const failed = list.filter((j) => j.status === "failed").length;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-4 z-[55] w-[calc(100%-2rem)] max-w-xs animate-slide-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:bottom-6 sm:left-6"
    >
      <button onClick={() => setCollapsed((c) => !c)} className="flex w-full items-center justify-between bg-slate-900 px-4 py-2.5 text-left text-xs font-medium text-white">
        <span className="flex items-center gap-2">
          {running ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          ) : failed ? (
            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold">!</span>
          ) : (
            <CheckIcon width={14} height={14} className="text-emerald-400" />
          )}
          {running
            ? `${running} export${running > 1 ? "s" : ""} in progress`
            : failed
              ? `${failed} export${failed > 1 ? "s" : ""} failed — see History`
              : "All exports finished"}
        </span>
        <ChevronDownIcon width={14} height={14} className={`transition ${collapsed ? "rotate-180" : ""}`} />
      </button>
      {!collapsed && (
        <ul className="divide-y divide-slate-100">
          {list.map((j) => (
            <li key={j.id} className="flex items-center gap-3 px-4 py-2.5">
              <DestinationLogo destination={j.spec.destination} size={26} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-800">
                  {templateMeta(j.spec.templateId).name} → {destinationShortName(j.spec.destination)}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${j.status === "failed" ? "bg-red-500" : j.status === "done" ? "bg-emerald-500" : "bg-brand-500"}`}
                      style={{ width: `${j.status === "failed" ? 100 : j.progress}%` }}
                    />
                  </div>
                  <span className={`shrink-0 text-[10px] ${j.status === "failed" ? "text-red-600" : "text-slate-500"}`}>
                    {STATUS_TEXT[j.status]}
                    {j.status === "uploading" ? ` ${j.progress}%` : ""}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
