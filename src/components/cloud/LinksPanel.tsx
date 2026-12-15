"use client";

import { useCloud } from "@/hooks/useCloud";
import { useToast } from "@/hooks/useToast";
import { relativeTime } from "@/lib/cloud/schedule";
import { CopyIcon, EyeIcon, LinkIcon, LockIcon, PlusIcon, TrashIcon } from "../Icons";
import { EmptyState } from "../ui";

export function LinksPanel() {
  const { links, removeLink, openShare } = useCloud();
  const { toast } = useToast();

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast("Copy failed", { kind: "error" });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-xs text-slate-500">
          Share links open a read-only report — no sign-in needed. The data travels inside the link (optionally encrypted), so
          nothing is stored on a server.
        </p>
        <button onClick={() => openShare()} className="btn-primary shrink-0">
          <PlusIcon width={16} height={16} /> New share link
        </button>
      </div>
      {links.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <EmptyState icon={<LinkIcon width={22} height={22} />} title="No shared links" message="Share a month's spending with a partner, roommate or accountant in seconds." />
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
          {links.map((l) => {
            const expired = !!l.expiresAt && new Date(l.expiresAt) < new Date();
            return (
              <li key={l.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${expired ? "bg-slate-100 text-slate-400" : "bg-brand-50 text-brand-600"}`}>
                    {l.protected ? <LockIcon width={16} height={16} /> : <LinkIcon width={16} height={16} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{l.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {l.mode === "full" ? "Full details" : "Summary"} · {l.rows} expenses · created {relativeTime(l.createdAt)} ·{" "}
                      {l.expiresAt ? (expired ? <span className="text-red-600">expired</span> : `expires ${relativeTime(l.expiresAt)}`) : "never expires"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {!expired && (
                    <>
                      <button onClick={() => copy(l.url)} className="btn-secondary px-2.5 py-1 text-xs">
                        <CopyIcon width={13} height={13} /> Copy
                      </button>
                      <a href={l.url} target="_blank" rel="noreferrer" className="icon-btn" aria-label={`Open ${l.title}`}>
                        <EyeIcon width={15} height={15} />
                      </a>
                    </>
                  )}
                  <button onClick={() => removeLink(l.id)} className="icon-btn hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${l.title} from list`} title="Remove from this list">
                    <TrashIcon width={15} height={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
