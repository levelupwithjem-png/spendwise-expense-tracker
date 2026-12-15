"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { describeDestination, destinationProvider, PROVIDER_ORDER, PROVIDERS } from "@/lib/cloud/providers";
import { computeNextRun } from "@/lib/cloud/schedule";
import { buildDigest } from "@/lib/cloud/insights";
import { applyScope } from "@/lib/cloud/scope";
import { downloadFile, generateExport, templateMeta } from "@/lib/cloud/templates";
import type {
  ExportJob,
  ExportSpec,
  JobTrigger,
  ProviderId,
  ProviderState,
  Schedule,
  ScopeSpec,
  SharedLinkRecord,
} from "@/lib/cloud/types";
import { generateId } from "@/lib/storage";
import { useExpenses } from "./useExpenses";
import { useToast } from "./useToast";

const STORAGE_KEY = "spendwise-cloud:v1";
const MAX_JOBS = 40;
const MAX_JOBS_WITH_CONTENT = 15;
const MAX_CONTENT = 200_000;

export type SyncState = "synced" | "syncing" | "offline" | "attention" | "idle";

export interface ComposerPrefill {
  templateId?: ExportSpec["templateId"];
  scope?: ScopeSpec;
  destination?: ExportSpec["destination"];
}

export interface SharePrefill {
  scope?: ScopeSpec;
  title?: string;
}

interface PersistedState {
  providers: Record<ProviderId, ProviderState>;
  jobs: ExportJob[];
  schedules: Schedule[];
  links: SharedLinkRecord[];
}

interface CloudContextValue extends PersistedState {
  hydrated: boolean;
  online: boolean;
  syncState: SyncState;
  lastSyncAt?: string;
  activeJobs: ExportJob[];
  enqueue: (spec: ExportSpec, meta?: { trigger?: JobTrigger; schedule?: Schedule }) => ExportJob;
  retryJob: (id: string) => void;
  dismissJob: (id: string) => void;
  clearHistory: () => void;
  connect: (id: ProviderId, account: string) => void;
  disconnect: (id: ProviderId) => void;
  saveSchedule: (s: Omit<Schedule, "id" | "createdAt" | "nextRunAt"> & { id?: string }) => Schedule;
  removeSchedule: (id: string) => void;
  toggleSchedule: (id: string, enabled: boolean) => void;
  runScheduleNow: (id: string) => void;
  addLink: (l: SharedLinkRecord) => void;
  removeLink: (id: string) => void;
  // Global UI surfaces
  composer: ComposerPrefill | null;
  openComposer: (prefill?: ComposerPrefill) => void;
  closeComposer: () => void;
  share: SharePrefill | null;
  openShare: (prefill?: SharePrefill) => void;
  closeShare: () => void;
  viewing: ExportJob | null;
  openResult: (job: ExportJob) => void;
  closeResult: () => void;
  connecting: ProviderId | null;
  openConnect: (id: ProviderId) => void;
  closeConnect: () => void;
}

const CloudContext = createContext<CloudContextValue | null>(null);

const emptyProviders = () =>
  Object.fromEntries(PROVIDER_ORDER.map((id) => [id, { connected: false }])) as Record<ProviderId, ProviderState>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function loadState(): PersistedState {
  const empty: PersistedState = { providers: emptyProviders(), jobs: [], schedules: [], links: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      providers: { ...empty.providers, ...(parsed.providers ?? {}) },
      // Jobs interrupted by a reload go back to the queue.
      jobs: (parsed.jobs ?? []).map((j) =>
        j.status === "preparing" || j.status === "uploading" ? { ...j, status: "queued", progress: 0 } : j,
      ),
      schedules: parsed.schedules ?? [],
      links: parsed.links ?? [],
    };
  } catch {
    return empty;
  }
}

export function CloudProvider({ children }: { children: ReactNode }) {
  const { expenses, status: expensesStatus } = useExpenses();
  const { toast } = useToast();
  const [state, setState] = useState<PersistedState>({ providers: emptyProviders(), jobs: [], schedules: [], links: [] });
  const [hydrated, setHydrated] = useState(false);
  const [online, setOnline] = useState(true);
  const [composer, setComposer] = useState<ComposerPrefill | null>(null);
  const [share, setShare] = useState<SharePrefill | null>(null);
  const [viewing, setViewing] = useState<ExportJob | null>(null);
  const [connecting, setConnecting] = useState<ProviderId | null>(null);

  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;
  const stateRef = useRef(state);
  stateRef.current = state;
  const activeRef = useRef<string | null>(null);

  // ---- hydration & persistence ------------------------------------------------
  useEffect(() => {
    setState(loadState());
    setHydrated(true);
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const jobs = state.jobs.slice(0, MAX_JOBS).map((j, i) =>
      i >= MAX_JOBS_WITH_CONTENT || (j.content && j.content.length > MAX_CONTENT) ? { ...j, content: undefined } : j,
    );
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, jobs }));
    } catch {
      /* storage full: history is best-effort */
    }
  }, [state, hydrated]);

  const patchJob = useCallback((id: string, patch: Partial<ExportJob>) => {
    setState((s) => ({ ...s, jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));
  }, []);

  // ---- job queue ----------------------------------------------------------------
  const enqueue = useCallback<CloudContextValue["enqueue"]>((spec, meta = {}) => {
    const job: ExportJob = {
      id: generateId(),
      spec,
      trigger: meta.trigger ?? "manual",
      scheduleId: meta.schedule?.id,
      scheduleName: meta.schedule?.name,
      scopeCtx: meta.schedule ? { lastRunAt: meta.schedule.lastRunAt, frequency: meta.schedule.frequency } : undefined,
      status: "queued",
      progress: 0,
      createdAt: new Date().toISOString(),
    };
    setState((s) => ({ ...s, jobs: [job, ...s.jobs].slice(0, MAX_JOBS) }));
    return job;
  }, []);

  const run = useCallback(
    async (job: ExportJob) => {
      const meta = templateMeta(job.spec.templateId);
      patchJob(job.id, { status: "preparing", progress: 5, startedAt: new Date().toISOString(), error: undefined });
      await sleep(700);

      const scoped = applyScope(expensesRef.current, job.spec.scope, job.scopeCtx);
      const file = generateExport(job.spec.templateId, scoped.expenses, scoped.label);
      const bytes = new Blob([file.content]).size;
      const digest = buildDigest(scoped.expenses);
      patchJob(job.id, {
        total: digest.total,
        insights: digest.insights,
        progress: 20,
        rows: file.rows,
        bytes,
        filename: file.filename,
        mime: file.mime,
        content: file.content,
        scopeLabel: scoped.label,
      });

      const providerId = destinationProvider(job.spec.destination);
      const fail = (error: string) => {
        patchJob(job.id, { status: "failed", error, finishedAt: new Date().toISOString() });
        toast(`${meta.name} export failed: ${error}`, { kind: "error" });
      };

      if (providerId && !stateRef.current.providers[providerId].connected) {
        await sleep(300);
        return fail(`${PROVIDERS[providerId].name} is disconnected. Reconnect it, then retry.`);
      }
      if (job.spec.destination.type === "email" && job.spec.destination.to.length === 0) {
        return fail("No recipients.");
      }

      // Simulated transfer: speed loosely tracks file size.
      patchJob(job.id, { status: "uploading" });
      const steps = Math.min(18, 6 + Math.ceil(bytes / 4000));
      for (let i = 1; i <= steps; i++) {
        await sleep(120 + Math.random() * 120);
        if (!navigator.onLine && job.spec.destination.type !== "download") {
          patchJob(job.id, { status: "waiting", progress: 0 });
          return;
        }
        patchJob(job.id, { progress: Math.round(20 + (i / steps) * 80) });
      }

      const finishedAt = new Date().toISOString();
      const done: ExportJob = {
        ...job,
        status: "done",
        progress: 100,
        finishedAt,
        rows: file.rows,
        bytes,
        filename: file.filename,
        mime: file.mime,
        content: file.content,
        scopeLabel: scoped.label,
        total: digest.total,
        insights: digest.insights,
      };
      setState((s) => ({
        ...s,
        jobs: s.jobs.map((j) => (j.id === job.id ? done : j)),
        providers: providerId ? { ...s.providers, [providerId]: { ...s.providers[providerId], lastSyncAt: finishedAt } } : s.providers,
      }));

      const dest = job.spec.destination;
      if (dest.type === "download") {
        downloadFile(file.filename, file.mime, file.content);
        toast(`${meta.name} downloaded · ${file.rows} rows`);
      } else {
        const verb = dest.type === "email" ? "Sent" : dest.type === "slack" ? "Posted" : "Synced";
        toast(`${verb}: ${meta.name} → ${describeDestination(dest)}`, {
          action: { label: "View", onClick: () => setViewing(done) },
        });
      }
    },
    [patchJob, toast],
  );

  // Process one job at a time, oldest first.
  useEffect(() => {
    if (!hydrated || expensesStatus !== "ready" || activeRef.current) return;
    const next = [...state.jobs].reverse().find((j) => j.status === "queued");
    if (!next) return;
    if (!online && next.spec.destination.type !== "download") {
      patchJob(next.id, { status: "waiting" });
      return;
    }
    activeRef.current = next.id;
    run(next).finally(() => {
      activeRef.current = null;
      setState((s) => ({ ...s })); // nudge the queue
    });
  }, [state.jobs, online, hydrated, expensesStatus, run, patchJob]);

  // Jobs waiting for a connection resume when we're back online.
  useEffect(() => {
    if (!online) return;
    setState((s) =>
      s.jobs.some((j) => j.status === "waiting")
        ? { ...s, jobs: s.jobs.map((j) => (j.status === "waiting" ? { ...j, status: "queued" } : j)) }
        : s,
    );
  }, [online]);

  // ---- scheduler ----------------------------------------------------------------
  const tick = useCallback(() => {
    const now = new Date();
    const due = stateRef.current.schedules.filter((s) => s.enabled && new Date(s.nextRunAt) <= now);
    if (!due.length) return;
    for (const s of due) enqueue(s.spec, { trigger: "scheduled", schedule: s });
    setState((st) => ({
      ...st,
      schedules: st.schedules.map((s) =>
        due.some((d) => d.id === s.id) ? { ...s, lastRunAt: now.toISOString(), nextRunAt: computeNextRun(s, now) } : s,
      ),
    }));
    if (due.length) toast(`Running ${due.length} scheduled export${due.length > 1 ? "s" : ""}`, { kind: "info" });
  }, [enqueue, toast]);

  useEffect(() => {
    if (!hydrated || expensesStatus !== "ready") return;
    tick(); // catch up on anything missed while the app was closed
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, [hydrated, expensesStatus, tick]);

  // ---- actions --------------------------------------------------------------------
  const retryJob = useCallback(
    (id: string) => {
      const job = stateRef.current.jobs.find((j) => j.id === id);
      if (!job) return;
      patchJob(id, { dismissed: true });
      enqueue(job.spec, { trigger: "retry" });
    },
    [enqueue, patchJob],
  );

  const dismissJob = useCallback((id: string) => patchJob(id, { dismissed: true }), [patchJob]);

  const clearHistory = useCallback(
    () => setState((s) => ({ ...s, jobs: s.jobs.filter((j) => !["done", "failed"].includes(j.status)) })),
    [],
  );

  const connect = useCallback((id: ProviderId, account: string) => {
    setState((s) => ({
      ...s,
      providers: { ...s.providers, [id]: { connected: true, account, connectedAt: new Date().toISOString() } },
    }));
  }, []);

  const disconnect = useCallback((id: ProviderId) => {
    setState((s) => ({ ...s, providers: { ...s.providers, [id]: { connected: false } } }));
  }, []);

  const saveSchedule = useCallback<CloudContextValue["saveSchedule"]>((input) => {
    const existing = input.id ? stateRef.current.schedules.find((s) => s.id === input.id) : undefined;
    const schedule: Schedule = {
      ...input,
      id: input.id ?? generateId(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      lastRunAt: existing?.lastRunAt,
      nextRunAt: computeNextRun(input),
    };
    setState((s) => ({
      ...s,
      schedules: existing ? s.schedules.map((x) => (x.id === schedule.id ? schedule : x)) : [schedule, ...s.schedules],
    }));
    return schedule;
  }, []);

  const removeSchedule = useCallback(
    (id: string) => setState((s) => ({ ...s, schedules: s.schedules.filter((x) => x.id !== id) })),
    [],
  );

  const toggleSchedule = useCallback((id: string, enabled: boolean) => {
    setState((s) => ({
      ...s,
      schedules: s.schedules.map((x) => (x.id === id ? { ...x, enabled, nextRunAt: computeNextRun(x) } : x)),
    }));
  }, []);

  const runScheduleNow = useCallback(
    (id: string) => {
      const s = stateRef.current.schedules.find((x) => x.id === id);
      if (!s) return;
      enqueue(s.spec, { trigger: "scheduled", schedule: s });
      setState((st) => ({
        ...st,
        schedules: st.schedules.map((x) => (x.id === id ? { ...x, lastRunAt: new Date().toISOString() } : x)),
      }));
    },
    [enqueue],
  );

  const addLink = useCallback((l: SharedLinkRecord) => setState((s) => ({ ...s, links: [l, ...s.links].slice(0, 50) })), []);
  const removeLink = useCallback((id: string) => setState((s) => ({ ...s, links: s.links.filter((l) => l.id !== id) })), []);

  // ---- derived --------------------------------------------------------------------
  const activeJobs = useMemo(
    () => state.jobs.filter((j) => ["queued", "waiting", "preparing", "uploading"].includes(j.status)),
    [state.jobs],
  );
  const lastSyncAt = useMemo(
    () => state.jobs.find((j) => j.status === "done" && j.spec.destination.type !== "download")?.finishedAt,
    [state.jobs],
  );
  const syncState: SyncState = !online
    ? "offline"
    : activeJobs.length
      ? "syncing"
      : state.jobs.some((j) => j.status === "failed" && !j.dismissed)
        ? "attention"
        : lastSyncAt
          ? "synced"
          : "idle";

  const value: CloudContextValue = {
    ...state,
    hydrated,
    online,
    syncState,
    lastSyncAt,
    activeJobs,
    enqueue,
    retryJob,
    dismissJob,
    clearHistory,
    connect,
    disconnect,
    saveSchedule,
    removeSchedule,
    toggleSchedule,
    runScheduleNow,
    addLink,
    removeLink,
    composer,
    openComposer: (p = {}) => setComposer(p),
    closeComposer: () => setComposer(null),
    share,
    openShare: (p = {}) => setShare(p),
    closeShare: () => setShare(null),
    viewing,
    openResult: setViewing,
    closeResult: () => setViewing(null),
    connecting,
    openConnect: setConnecting,
    closeConnect: () => setConnecting(null),
  };

  return <CloudContext.Provider value={value}>{children}</CloudContext.Provider>;
}

export function useCloud() {
  const ctx = useContext(CloudContext);
  if (!ctx) throw new Error("useCloud must be used inside <CloudProvider>");
  return ctx;
}
