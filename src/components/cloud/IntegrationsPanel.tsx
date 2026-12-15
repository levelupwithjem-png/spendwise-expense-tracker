"use client";

import { useEffect, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { PROVIDER_ORDER, PROVIDERS } from "@/lib/cloud/providers";
import { relativeTime } from "@/lib/cloud/schedule";
import type { DestinationConfig, ProviderId } from "@/lib/cloud/types";
import { CheckIcon, LinkIcon, MailIcon, SendIcon } from "../Icons";
import { ConfirmDialog } from "../Modal";
import { ProviderLogo } from "./ProviderLogo";

const COMING_SOON = [
  { id: "notion", name: "Notion", mark: "N", what: "Sync to a database" },
  { id: "airtable", name: "Airtable", mark: "AT", what: "Mirror to a base" },
  { id: "quickbooks", name: "QuickBooks", mark: "QB", what: "Send to bookkeeping" },
  { id: "webhooks", name: "Webhooks", mark: "{ }", what: "POST each new expense" },
];
const VOTES_KEY = "spendwise-cloud:votes";

function defaultDestination(id: ProviderId): DestinationConfig {
  if (id === "google-sheets") return { type: "sheets", mode: "new", sheetName: "Spendwise expenses" };
  if (id === "slack") return { type: "slack", channel: "#finance" };
  return { type: "drive", provider: id, folder: "/Spendwise/Exports" };
}

export function IntegrationsPanel() {
  const { providers, jobs, openConnect, disconnect, openComposer, openShare } = useCloud();
  const [confirm, setConfirm] = useState<ProviderId | null>(null);
  const [votes, setVotes] = useState<string[]>([]);

  useEffect(() => {
    try {
      setVotes(JSON.parse(localStorage.getItem(VOTES_KEY) ?? "[]"));
    } catch {
      /* ignore */
    }
  }, []);

  const vote = (id: string) => {
    const next = votes.includes(id) ? votes.filter((v) => v !== id) : [...votes, id];
    setVotes(next);
    localStorage.setItem(VOTES_KEY, JSON.stringify(next));
  };

  const exportsTo = (id: ProviderId) =>
    jobs.filter((j) => j.status === "done" && (j.spec.destination.type === "drive" ? j.spec.destination.provider === id : j.spec.destination.type === (id === "google-sheets" ? "sheets" : id))).length;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PROVIDER_ORDER.map((id) => {
          const p = PROVIDERS[id];
          const st = providers[id];
          return (
            <div key={id} className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <ProviderLogo id={id} size={40} />
                {st.connected ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Connected
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">Not connected</span>
                )}
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-900">{p.name}</p>
              <p className="text-xs text-slate-500">{p.tagline}</p>
              {st.connected && (
                <dl className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
                  <div className="flex justify-between gap-2"><dt>Account</dt><dd className="truncate font-medium text-slate-800">{st.account}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Last sync</dt><dd>{st.lastSyncAt ? relativeTime(st.lastSyncAt) : "Never"}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Exports sent</dt><dd>{exportsTo(id)}</dd></div>
                </dl>
              )}
              <div className="mt-auto flex gap-2 pt-4">
                {st.connected ? (
                  <>
                    <button onClick={() => openComposer({ destination: defaultDestination(id) })} className="btn-primary flex-1 px-3">
                      <SendIcon width={14} height={14} /> Send export
                    </button>
                    <button onClick={() => setConfirm(id)} className="btn-ghost px-3 text-slate-500">Disconnect</button>
                  </>
                ) : (
                  <button onClick={() => openConnect(id)} className="btn-secondary flex-1">Connect</button>
                )}
              </div>
            </div>
          );
        })}

        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <div className="flex items-start justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><MailIcon /></span>
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">Built in</span>
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-900">Email</p>
          <p className="text-xs text-slate-500">Send any template as an attachment, with insights in the body.</p>
          <div className="mt-auto flex gap-2 pt-4">
            <button onClick={() => openComposer({ destination: { type: "email", to: [], subject: "", message: "" } })} className="btn-secondary flex-1">
              <MailIcon width={14} height={14} /> Email an export
            </button>
            <button onClick={() => openShare()} className="btn-ghost px-3" title="Create a share link">
              <LinkIcon width={14} height={14} />
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">Coming soon</h3>
        <p className="text-xs text-slate-500">Vote for what we build next.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          {COMING_SOON.map((c) => {
            const voted = votes.includes(c.id);
            return (
              <div key={c.id} className="rounded-xl border border-dashed border-slate-300 p-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-200 text-[11px] font-bold text-slate-600">{c.mark}</span>
                <p className="mt-3 text-sm font-medium text-slate-800">{c.name}</p>
                <p className="text-[11px] text-slate-500">{c.what}</p>
                <button
                  onClick={() => vote(c.id)}
                  aria-pressed={voted}
                  className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${voted ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {voted ? <><CheckIcon width={11} height={11} /> Requested</> : "I want this"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmDialog
        open={!!confirm}
        title={confirm ? `Disconnect ${PROVIDERS[confirm].name}?` : ""}
        message="Scheduled exports to this service will fail until you reconnect. Files already sent stay where they are."
        confirmLabel="Disconnect"
        onConfirm={() => confirm && disconnect(confirm)}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
