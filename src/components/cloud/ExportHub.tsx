"use client";

import { useEffect, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { useExpenses } from "@/hooks/useExpenses";
import { currentMonthKey } from "@/lib/analytics";
import { ClockIcon, HistoryIcon, LinkIcon, PlugIcon, PlusIcon, SparkIcon } from "../Icons";
import { Skeleton } from "../ui";
import { HistoryPanel } from "./HistoryPanel";
import { IntegrationsPanel } from "./IntegrationsPanel";
import { LinksPanel } from "./LinksPanel";
import { SchedulesPanel } from "./SchedulesPanel";
import { SyncStatus } from "./SyncStatus";
import { TemplatesPanel } from "./TemplatesPanel";

const TABS = [
  { id: "templates", label: "Templates", icon: SparkIcon },
  { id: "integrations", label: "Integrations", icon: PlugIcon },
  { id: "schedules", label: "Schedules", icon: ClockIcon },
  { id: "history", label: "History", icon: HistoryIcon },
  { id: "links", label: "Shared links", icon: LinkIcon },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function ExportHub() {
  const { hydrated, providers, schedules, jobs, links, openComposer, openShare, activeJobs } = useCloud();
  const { status } = useExpenses();
  const [tab, setTab] = useState<TabId>("templates");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as TabId;
      if (TABS.some((t) => t.id === h)) setTab(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const select = (id: TabId) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
  };

  const connected = Object.values(providers).filter((p) => p.connected).length;
  const thisMonth = jobs.filter((j) => j.status === "done" && j.createdAt.slice(0, 7) === currentMonthKey()).length;
  const activeLinks = links.filter((l) => !l.expiresAt || new Date(l.expiresAt) > new Date()).length;
  const failed = jobs.filter((j) => j.status === "failed" && !j.dismissed).length;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-brand-600 to-sky-500 p-6 text-white shadow-lg sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="[&_a]:border-white/30 [&_a]:bg-white/15 [&_a]:text-white [&_a]:backdrop-blur">
              <SyncStatus />
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">Share &amp; sync</h1>
            <p className="mt-1 max-w-md text-sm text-white/80">
              Send your expenses anywhere — your inbox, a spreadsheet, a cloud drive or a teammate — once or on autopilot.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => openComposer()} className="btn bg-white text-brand-700 shadow-sm hover:bg-brand-50">
                <PlusIcon width={16} height={16} /> New export
              </button>
              <button onClick={() => openShare()} className="btn border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20">
                <LinkIcon width={16} height={16} /> Share a report
              </button>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[460px]">
            {[
              ["Connected", `${connected}/5`],
              ["Automations", String(schedules.filter((s) => s.enabled).length)],
              ["Sent this month", String(thisMonth)],
              ["Live links", String(activeLinks)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-white/20 bg-white/10 px-3 py-2.5 backdrop-blur">
                <dt className="text-[11px] text-white/70">{k}</dt>
                <dd className="text-xl font-semibold tabular-nums">{hydrated ? v : "–"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Share and sync sections" className="flex min-w-max gap-1 border-b border-slate-200">
          {TABS.map(({ id, label, icon: Icon }) => {
            const badge = id === "history" ? (activeJobs.length || failed || null) : null;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => select(id)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
                  tab === id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon width={15} height={15} />
                {label}
                {badge !== null && (
                  <span className={`rounded-full px-1.5 text-[10px] font-semibold text-white ${activeJobs.length ? "bg-sky-500" : "bg-red-500"}`}>{badge}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!hydrated || status === "loading" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}
        </div>
      ) : (
        <div role="tabpanel" className="animate-fade-in">
          {tab === "templates" && <TemplatesPanel />}
          {tab === "integrations" && <IntegrationsPanel />}
          {tab === "schedules" && <SchedulesPanel />}
          {tab === "history" && <HistoryPanel />}
          {tab === "links" && <LinksPanel />}
        </div>
      )}
    </div>
  );
}
