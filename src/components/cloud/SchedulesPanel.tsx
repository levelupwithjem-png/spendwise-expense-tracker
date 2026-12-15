"use client";

import { useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { describeDestination, PROVIDERS } from "@/lib/cloud/providers";
import { describeCadence, relativeTime, WEEKDAYS } from "@/lib/cloud/schedule";
import { SCOPE_LABELS } from "@/lib/cloud/scope";
import { TEMPLATES, templateMeta } from "@/lib/cloud/templates";
import type { DestinationConfig, ExportSpec, Frequency, ProviderId, Schedule, ScopeKind, TemplateId } from "@/lib/cloud/types";
import { ClockIcon, EditIcon, PlusIcon, TrashIcon } from "../Icons";
import { ConfirmDialog, Modal } from "../Modal";
import { EmptyState } from "../ui";
import { DestinationLogo } from "./ProviderLogo";

const RECIPES: { title: string; blurb: string; needs?: ProviderId; draft: Omit<Schedule, "id" | "createdAt" | "nextRunAt"> }[] = [
  {
    title: "Monthly digest by email",
    blurb: "Last month's summary lands in your inbox on the 1st.",
    draft: {
      name: "Monthly digest",
      spec: { templateId: "monthly-summary", scope: { kind: "previous-period", categories: [] }, destination: { type: "email", to: [], subject: "Your monthly spending summary", message: "Here's last month at a glance." } },
      frequency: "monthly", weekday: 1, dayOfMonth: 1, time: "08:00", enabled: true,
    },
  },
  {
    title: "Weekly backup to Dropbox",
    blurb: "A restorable snapshot every Sunday night.",
    needs: "dropbox",
    draft: {
      name: "Weekly backup",
      spec: { templateId: "full-backup", scope: { kind: "all", categories: [] }, destination: { type: "drive", provider: "dropbox", folder: "/Spendwise/Backups" } },
      frequency: "weekly", weekday: 0, dayOfMonth: 1, time: "22:00", enabled: true,
    },
  },
  {
    title: "Daily sync to Google Sheets",
    blurb: "Append each day's new expenses to one living sheet.",
    needs: "google-sheets",
    draft: {
      name: "Daily Sheets sync",
      spec: { templateId: "raw-csv", scope: { kind: "since-last-run", categories: [] }, destination: { type: "sheets", mode: "append", sheetName: "Spendwise expenses" } },
      frequency: "daily", weekday: 1, dayOfMonth: 1, time: "21:00", enabled: true,
    },
  },
];

export function SchedulesPanel() {
  const { schedules, toggleSchedule, runScheduleNow, removeSchedule, providers, openConnect } = useCloud();
  const [editing, setEditing] = useState<Partial<Schedule> | null>(null);
  const [deleting, setDeleting] = useState<Schedule | null>(null);

  const applyRecipe = (r: (typeof RECIPES)[number]) => {
    if (r.needs && !providers[r.needs].connected) openConnect(r.needs);
    setEditing(r.draft);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-xs text-slate-500">
          Schedules run in the background while Spendwise is open in any tab. If the app was closed when one was due, it catches
          up the next time you open it.
        </p>
        <button onClick={() => setEditing({})} className="btn-primary shrink-0">
          <PlusIcon width={16} height={16} /> New schedule
        </button>
      </div>

      {schedules.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <EmptyState icon={<ClockIcon width={22} height={22} />} title="No automations yet" message="Start from a recipe or build your own schedule." />
        </div>
      ) : (
        <ul className="space-y-3">
          {schedules.map((s) => {
            const p = s.spec.destination.type === "drive" ? s.spec.destination.provider : s.spec.destination.type === "sheets" ? "google-sheets" : s.spec.destination.type === "slack" ? "slack" : null;
            const broken = p && !providers[p].connected;
            return (
              <li key={s.id} className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-card sm:flex-row sm:items-center ${s.enabled ? "border-slate-200/80" : "border-slate-200/60 opacity-70"}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <DestinationLogo destination={s.spec.destination} size={38} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{s.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {templateMeta(s.spec.templateId).icon} {templateMeta(s.spec.templateId).name} · {SCOPE_LABELS[s.spec.scope.kind]} → {describeDestination(s.spec.destination)}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                      <span><ClockIcon width={11} height={11} className="mr-1 inline" />{describeCadence(s)}</span>
                      {s.enabled && <span>Next {relativeTime(s.nextRunAt)}</span>}
                      {s.lastRunAt && <span>Last ran {relativeTime(s.lastRunAt)}</span>}
                    </p>
                    {broken && (
                      <p className="mt-1 text-[11px] font-medium text-amber-700">
                        ⚠ {PROVIDERS[p].name} is disconnected —{" "}
                        <button className="underline" onClick={() => openConnect(p)}>reconnect</button>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => runScheduleNow(s.id)} className="btn-ghost px-2.5 py-1.5 text-xs">Run now</button>
                  <button onClick={() => setEditing(s)} className="icon-btn" aria-label={`Edit ${s.name}`}><EditIcon width={15} height={15} /></button>
                  <button onClick={() => setDeleting(s)} className="icon-btn hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${s.name}`}><TrashIcon width={15} height={15} /></button>
                  <Switch checked={s.enabled} onChange={(v) => toggleSchedule(s.id, v)} label={`${s.enabled ? "Pause" : "Resume"} ${s.name}`} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <h3 className="text-sm font-semibold text-slate-900">Recipes</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {RECIPES.map((r) => (
            <button key={r.title} onClick={() => applyRecipe(r)} className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-500 hover:shadow-sm">
              <DestinationLogo destination={r.draft.spec.destination} size={30} />
              <p className="mt-3 text-sm font-medium text-slate-900">{r.title}</p>
              <p className="text-xs text-slate-500">{r.blurb}</p>
            </button>
          ))}
        </div>
      </div>

      {editing && <ScheduleDialog initial={editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        title="Delete schedule?"
        message={`“${deleting?.name}” will stop running. Past exports stay in your history.`}
        onConfirm={() => deleting && removeSchedule(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative ml-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${checked ? "bg-brand-600" : "bg-slate-300"}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

type DestKind = "download" | "email" | "sheets" | "google-drive" | "dropbox" | "onedrive" | "slack";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function ScheduleDialog({ initial, onClose }: { initial: Partial<Schedule>; onClose: () => void }) {
  const { saveSchedule } = useCloud();
  const d0 = initial.spec?.destination;
  const [name, setName] = useState(initial.name ?? "");
  const [templateId, setTemplateId] = useState<TemplateId>(initial.spec?.templateId ?? "monthly-summary");
  const [scopeKind, setScopeKind] = useState<ScopeKind>(initial.spec?.scope.kind ?? "previous-period");
  const [dest, setDest] = useState<DestKind>(d0 ? (d0.type === "drive" ? d0.provider : d0.type) : "email");
  const [to, setTo] = useState(d0?.type === "email" ? d0.to.join(", ") : "");
  const [frequency, setFrequency] = useState<Frequency>(initial.frequency ?? "monthly");
  const [weekday, setWeekday] = useState(initial.weekday ?? 1);
  const [dayOfMonth, setDayOfMonth] = useState(initial.dayOfMonth ?? 1);
  const [time, setTime] = useState(initial.time ?? "08:00");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const emails = to.split(/[,\s;]+/).filter(Boolean);
    if (!name.trim()) return setError("Name the schedule.");
    if (dest === "email" && (!emails.length || emails.some((e) => !EMAIL_RE.test(e)))) return setError("Enter valid recipient emails.");
    if (dest === "sheets" && templateMeta(templateId).format !== "CSV") return setError("Google Sheets needs a CSV template.");
    const destination: DestinationConfig =
      dest === "download" ? { type: "download" }
      : dest === "email" ? { type: "email", to: emails, subject: d0?.type === "email" && d0.subject ? d0.subject : `Spendwise: ${name.trim()}`, message: d0?.type === "email" ? d0.message : "" }
      : dest === "sheets" ? (d0?.type === "sheets" ? d0 : { type: "sheets", mode: "append", sheetName: "Spendwise expenses" })
      : dest === "slack" ? (d0?.type === "slack" ? d0 : { type: "slack", channel: "#finance" })
      : { type: "drive", provider: dest, folder: d0?.type === "drive" ? d0.folder : "/Spendwise/Exports" };
    const spec: ExportSpec = { templateId, scope: { kind: scopeKind, categories: initial.spec?.scope.categories ?? [] }, destination };
    saveSchedule({ id: initial.id, name: name.trim(), spec, frequency, weekday, dayOfMonth, time, enabled: initial.enabled ?? true });
    onClose();
  };

  return (
    <Modal open title={initial.id ? "Edit schedule" : "New schedule"} description="Automate an export on a repeating cadence." onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label htmlFor="sch-name" className="label">Name</label>
          <input id="sch-name" className="input mt-1.5" placeholder="e.g. Monthly report for my accountant" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sch-template" className="label">Template</label>
            <select id="sch-template" className="input mt-1.5" value={templateId} onChange={(e) => setTemplateId(e.target.value as TemplateId)}>
              {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sch-scope" className="label">Data in each run</label>
            <select id="sch-scope" className="input mt-1.5" value={scopeKind} onChange={(e) => setScopeKind(e.target.value as ScopeKind)}>
              {(["previous-period", "since-last-run", "this-month", "ytd", "all"] as ScopeKind[]).map((k) => <option key={k} value={k}>{SCOPE_LABELS[k]}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="sch-dest" className="label">Send to</label>
          <select id="sch-dest" className="input mt-1.5" value={dest} onChange={(e) => setDest(e.target.value as DestKind)}>
            <option value="email">Email</option>
            <option value="download">Download (when the app is open)</option>
            <option value="sheets">Google Sheets</option>
            <option value="google-drive">Google Drive</option>
            <option value="dropbox">Dropbox</option>
            <option value="onedrive">OneDrive</option>
            <option value="slack">Slack</option>
          </select>
        </div>
        {dest === "email" && (
          <div>
            <label htmlFor="sch-to" className="label">Recipients</label>
            <input id="sch-to" className="input mt-1.5" placeholder="me@example.com, accountant@example.com" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="sch-freq" className="label">Repeats</label>
            <select id="sch-freq" className="input mt-1.5" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          {frequency === "weekly" && (
            <div>
              <label htmlFor="sch-wd" className="label">On</label>
              <select id="sch-wd" className="input mt-1.5" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                {WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}
              </select>
            </div>
          )}
          {frequency === "monthly" && (
            <div>
              <label htmlFor="sch-dom" className="label">Day</label>
              <select id="sch-dom" className="input mt-1.5" value={dayOfMonth} onChange={(e) => setDayOfMonth(Number(e.target.value))}>
                {Array.from({ length: 28 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="sch-time" className="label">At</label>
            <input id="sch-time" type="time" className="input mt-1.5" value={time} onChange={(e) => setTime(e.target.value || "08:00")} />
          </div>
        </div>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{describeCadence({ frequency, weekday, dayOfMonth, time })}</p>
        {error && <p className="field-error">{error}</p>}
      </div>
      <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={save} className="btn-primary">{initial.id ? "Save changes" : "Create schedule"}</button>
      </div>
    </Modal>
  );
}
