"use client";

import { useEffect, useRef, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import type { ScopeSpec } from "@/lib/cloud/types";
import { ChevronDownIcon, CloudIcon, DownloadIcon, LinkIcon } from "../Icons";

/** Split button: instant CSV of the current view, or hand the view to the cloud flows. */
export function ExportMenu({ onQuickCSV, disabled, viewScope }: { onQuickCSV: () => void; disabled: boolean; viewScope: ScopeSpec }) {
  const { openComposer, openShare } = useCloud();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50";

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} disabled={disabled} aria-haspopup="menu" aria-expanded={open} className="btn-secondary">
        <CloudIcon width={16} height={16} /> Export &amp; share <ChevronDownIcon width={14} height={14} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-72 animate-fade-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          <button role="menuitem" className={item} onClick={() => { setOpen(false); onQuickCSV(); }}>
            <DownloadIcon className="mt-0.5 text-slate-500" />
            <span><span className="block text-sm font-medium text-slate-900">Download CSV</span><span className="text-xs text-slate-500">This view, instantly</span></span>
          </button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); openComposer({ scope: viewScope }); }}>
            <CloudIcon className="mt-0.5 text-brand-600" />
            <span><span className="block text-sm font-medium text-slate-900">Send to…</span><span className="text-xs text-slate-500">Email, Sheets, Drive, Dropbox, Slack</span></span>
          </button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); openShare({ scope: viewScope, title: "Shared expenses" }); }}>
            <LinkIcon className="mt-0.5 text-brand-600" />
            <span><span className="block text-sm font-medium text-slate-900">Create share link</span><span className="text-xs text-slate-500">Read-only report with QR code</span></span>
          </button>
        </div>
      )}
    </div>
  );
}
