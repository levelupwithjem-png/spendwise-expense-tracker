"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useCloud } from "@/hooks/useCloud";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { sum } from "@/lib/analytics";
import { CATEGORY_META } from "@/lib/categories";
import { describeDestination } from "@/lib/cloud/providers";
import { describeCadence, formatBytes, WEEKDAYS } from "@/lib/cloud/schedule";
import { applyScope, SCOPE_LABELS } from "@/lib/cloud/scope";
import { generateExport, TEMPLATES, templateMeta } from "@/lib/cloud/templates";
import type { DestinationConfig, DriveProviderId, ExportSpec, Frequency, ProviderId, ScopeKind, ScopeSpec, TemplateId } from "@/lib/cloud/types";
import { formatCurrency, todayISO } from "@/lib/format";
import { CATEGORIES, type Category } from "@/lib/types";
import { CheckIcon, XIcon } from "../Icons";
import { Modal } from "../Modal";
import { DestinationLogo, ProviderLogo } from "./ProviderLogo";

const STEPS = ["Template", "Data", "Destination", "Review"] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SCOPE_CHOICES: ScopeKind[] = ["all", "this-month", "last-month", "last-90", "ytd", "custom"];

type DestType = DestinationConfig["type"] | DriveProviderId;

const DEST_OPTIONS: { id: DestType; label: string; hint: string; provider?: ProviderId }[] = [
  { id: "download", label: "Download", hint: "Save to this device" },
  { id: "email", label: "Email", hint: "Send as an attachment" },
  { id: "sheets", label: "Google Sheets", hint: "Live spreadsheet", provider: "google-sheets" },
  { id: "google-drive", label: "Google Drive", hint: "Upload to a folder", provider: "google-drive" },
  { id: "dropbox", label: "Dropbox", hint: "Upload to a folder", provider: "dropbox" },
  { id: "onedrive", label: "OneDrive", hint: "Upload to a folder", provider: "onedrive" },
  { id: "slack", label: "Slack", hint: "Post to a channel", provider: "slack" },
];

export function ExportComposer() {
  const { composer } = useCloud();
  if (!composer) return null;
  return <ComposerBody key={JSON.stringify(composer)} />;
}

function ComposerBody() {
  const { composer, closeComposer, enqueue, saveSchedule, providers, openConnect } = useCloud();
  const { expenses } = useExpenses();
  const { toast } = useToast();
  const prefill = composer!;

  const [step, setStep] = useState(prefill.templateId ? 1 : 0);
  const [templateId, setTemplateId] = useState<TemplateId>(prefill.templateId ?? "monthly-summary");
  const [scope, setScope] = useState<ScopeSpec>(
    prefill.scope ?? { kind: templateMeta(prefill.templateId ?? "monthly-summary").defaultScope, categories: [] },
  );
  const viewScope = prefill.scope?.label ? prefill.scope : null;

  const initialDest = prefill.destination;
  const [destType, setDestType] = useState<DestType>(
    initialDest ? (initialDest.type === "drive" ? initialDest.provider : initialDest.type) : "download",
  );
  const [recipients, setRecipients] = useState<string[]>(initialDest?.type === "email" ? initialDest.to : []);
  const [recipientDraft, setRecipientDraft] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("Hi! Here's my latest expense export from Spendwise.");
  const [sheetMode, setSheetMode] = useState<"new" | "append">("new");
  const [sheetName, setSheetName] = useState("Spendwise expenses");
  const [folder, setFolder] = useState("/Spendwise/Exports");
  const [channel, setChannel] = useState("#finance");
  const [recurring, setRecurring] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [recurringScope, setRecurringScope] = useState<ScopeKind>("previous-period");
  const [tried, setTried] = useState(false);

  const meta = templateMeta(templateId);
  const scoped = useMemo(() => applyScope(expenses, scope), [expenses, scope]);
  const estimate = useMemo(() => {
    const f = generateExport(templateId, scoped.expenses, scoped.label);
    return new Blob([f.content]).size;
  }, [templateId, scoped]);

  useEffect(() => {
    if (!subject || subject.startsWith("Spendwise:")) setSubject(`Spendwise: ${meta.name} (${scoped.label})`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.name, scoped.label]);

  useEffect(() => {
    if (destType === "sheets" && meta.format !== "CSV") setDestType("download");
  }, [destType, meta.format]);

  const option = DEST_OPTIONS.find((o) => o.id === destType)!;
  const needsConnect = option.provider && !providers[option.provider].connected;

  const destination: DestinationConfig = (() => {
    switch (destType) {
      case "download":
        return { type: "download" };
      case "email":
        return { type: "email", to: recipients, subject, message };
      case "sheets":
        return { type: "sheets", mode: sheetMode, sheetName };
      case "slack":
        return { type: "slack", channel };
      default:
        return { type: "drive", provider: destType as DriveProviderId, folder };
    }
  })();

  const stepError = (() => {
    if (step === 1) {
      if (scope.kind === "custom" && scope.from && scope.to && scope.from > scope.to) return "Start date must be before end date.";
      if (scoped.expenses.length === 0) return "No expenses match this selection.";
    }
    if (step === 2) {
      if (needsConnect) return `Connect ${option.label} to continue.`;
      if (destType === "email") {
        const bad = recipientDraft.split(/[,\s;]+/).find((x) => x && !EMAIL_RE.test(x));
        if (bad) return `“${bad}” isn't a valid email.`;
        if (!recipients.length && !recipientDraft.trim()) return "Add at least one recipient.";
        if (!subject.trim()) return "Add a subject.";
      }
      if (destType === "sheets" && sheetMode === "append" && !sheetName.trim()) return "Name the sheet to append to.";
      if ((destType === "google-drive" || destType === "dropbox" || destType === "onedrive") && !folder.startsWith("/"))
        return "Folder paths start with “/”.";
      if (destType === "slack" && !/^#[a-z0-9_-]+$/.test(channel)) return "Use a channel like #finance.";
    }
    return null;
  })();

  const addRecipient = () => {
    const emails = recipientDraft.split(/[,\s;]+/).map((x) => x.trim()).filter(Boolean);
    if (!emails.length || emails.some((e) => !EMAIL_RE.test(e))) {
      setTried(true);
      return;
    }
    setRecipients((r) => [...new Set([...r, ...emails])]);
    setRecipientDraft("");
  };

  const next = () => {
    if (stepError) {
      setTried(true);
      return;
    }
    if (step === 2 && destType === "email" && recipientDraft.trim()) addRecipient();
    setTried(false);
    setStep((s) => s + 1);
  };

  const submit = () => {
    const spec: ExportSpec = { templateId, scope, destination };
    enqueue(spec);
    if (recurring) {
      const now = new Date();
      saveSchedule({
        name: `${meta.name} → ${option.label}`,
        spec: { ...spec, scope: { kind: recurringScope, categories: scope.categories } },
        frequency,
        weekday: 1,
        dayOfMonth: 1,
        time: `${String(now.getHours()).padStart(2, "0")}:00`,
        enabled: true,
      });
      toast(`Scheduled: ${meta.name} ${frequency}`, { kind: "info" });
    }
    closeComposer();
  };

  return (
    <Modal open title="New export" description="Exports run in the background — keep working while they sync." onClose={closeComposer} size="lg">
      {/* Stepper */}
      <ol className="mb-6 flex items-center gap-2 text-xs font-medium">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <button
              type="button"
              disabled={i > step}
              onClick={() => setStep(i)}
              className={`flex items-center gap-2 ${i <= step ? "text-slate-900" : "text-slate-400"}`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                  i < step ? "bg-brand-600 text-white" : i === step ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500" : "bg-slate-100"
                }`}
              >
                {i < step ? <CheckIcon width={12} height={12} /> : i + 1}
              </span>
              <span className="hidden sm:inline">{label}</span>
            </button>
            {i < STEPS.length - 1 && <span className={`h-px flex-1 ${i < step ? "bg-brand-500" : "bg-slate-200"}`} />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTemplateId(t.id);
                if (!viewScope) setScope({ kind: t.defaultScope, categories: [] });
                setStep(1);
              }}
              className={`group rounded-xl border p-4 text-left transition hover:border-brand-500 hover:shadow-sm ${
                templateId === t.id ? "border-brand-500 bg-brand-50/50" : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br text-lg ${t.accent}`}>{t.icon}</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{t.format}</span>
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900">{t.name}</p>
              <p className="text-xs text-slate-500">{t.purpose}</p>
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <p className="label">Date range</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {viewScope && (
                <Chip active={scope === viewScope} onClick={() => setScope(viewScope)}>
                  Current view
                </Chip>
              )}
              {SCOPE_CHOICES.map((k) => (
                <Chip
                  key={k}
                  active={scope !== viewScope && scope.kind === k}
                  onClick={() => setScope({ kind: k, categories: scope.categories, from: scope.from, to: k === "custom" ? scope.to ?? todayISO() : undefined })}
                >
                  {SCOPE_LABELS[k]}
                </Chip>
              ))}
            </div>
            {scope.kind === "custom" && scope !== viewScope && (
              <div className="mt-3 flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  From
                  <input type="date" className="input w-auto py-1.5 text-xs" value={scope.from ?? ""} max={scope.to} onChange={(e) => setScope({ ...scope, from: e.target.value })} />
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  To
                  <input type="date" className="input w-auto py-1.5 text-xs" value={scope.to ?? ""} min={scope.from} onChange={(e) => setScope({ ...scope, to: e.target.value })} />
                </label>
              </div>
            )}
          </div>
          {scope !== viewScope && (
            <div>
              <p className="label">Categories <span className="font-normal text-slate-400">(none selected = all)</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CATEGORIES.map((c) => {
                  const on = scope.categories.includes(c);
                  return (
                    <Chip
                      key={c}
                      active={on}
                      onClick={() =>
                        setScope({ ...scope, categories: on ? scope.categories.filter((x) => x !== c) : [...scope.categories, c as Category] })
                      }
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_META[c].color }} />
                      {c}
                    </Chip>
                  );
                })}
              </div>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 text-center">
            <Stat label="Expenses" value={String(scoped.expenses.length)} />
            <Stat label="Total" value={formatCurrency(sum(scoped.expenses))} />
            <Stat label={`${meta.format} size`} value={`~${formatBytes(estimate)}`} />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DEST_OPTIONS.map((o) => {
              const connected = o.provider ? providers[o.provider].connected : true;
              const incompatible = o.id === "sheets" && meta.format !== "CSV";
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={incompatible}
                  title={incompatible ? "Google Sheets needs a CSV template" : undefined}
                  onClick={() => setDestType(o.id)}
                  aria-pressed={destType === o.id}
                  className={`relative flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    destType === o.id ? "border-brand-500 bg-brand-50/50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {o.provider ? <ProviderLogo id={o.provider} size={28} /> : <DestinationLogo destination={{ type: o.id } as DestinationConfig} size={28} />}
                  <span className="text-xs font-semibold text-slate-900">{o.label}</span>
                  <span className={`text-[11px] ${connected || incompatible ? "text-slate-500" : "text-amber-700"}`}>
                    {incompatible ? "CSV templates only" : connected ? o.hint : "Not connected"}
                  </span>
                </button>
              );
            })}
          </div>

          {needsConnect ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 p-6 text-center">
              <ProviderLogo id={option.provider!} size={40} />
              <p className="text-sm text-slate-600">Connect {option.label} once, then send exports there in one click.</p>
              <button type="button" onClick={() => openConnect(option.provider!)} className="btn-primary">
                Connect {option.label}
              </button>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl bg-slate-50 p-4">
              {option.provider && (
                <p className="text-xs text-slate-500">
                  Connected as <b className="text-slate-700">{providers[option.provider].account}</b>
                </p>
              )}
              {destType === "download" && <p className="text-sm text-slate-600">The file downloads to this device as soon as it&apos;s ready.</p>}
              {destType === "email" && (
                <>
                  <div>
                    <label htmlFor="email-to" className="label">To</label>
                    <div className="input mt-1.5 flex flex-wrap items-center gap-1.5 py-1.5">
                      {recipients.map((r) => (
                        <span key={r} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
                          {r}
                          <button type="button" aria-label={`Remove ${r}`} onClick={() => setRecipients(recipients.filter((x) => x !== r))}>
                            <XIcon width={12} height={12} />
                          </button>
                        </span>
                      ))}
                      <input
                        id="email-to"
                        type="email"
                        placeholder={recipients.length ? "Add another…" : "accountant@example.com"}
                        value={recipientDraft}
                        onChange={(e) => setRecipientDraft(e.target.value)}
                        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                          if (["Enter", ",", " "].includes(e.key) && recipientDraft.trim()) {
                            e.preventDefault();
                            addRecipient();
                          } else if (e.key === "Backspace" && !recipientDraft && recipients.length) {
                            setRecipients(recipients.slice(0, -1));
                          }
                        }}
                        onBlur={() => recipientDraft.trim() && addRecipient()}
                        className="min-w-[10rem] flex-1 border-0 bg-transparent p-0.5 text-sm focus:outline-none focus:ring-0"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Press Enter or comma to add each address.</p>
                  </div>
                  <div>
                    <label htmlFor="email-subject" className="label">Subject</label>
                    <input id="email-subject" className="input mt-1.5" value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="email-msg" className="label">Message</label>
                    <textarea id="email-msg" rows={3} className="input mt-1.5" value={message} onChange={(e) => setMessage(e.target.value)} />
                  </div>
                </>
              )}
              {destType === "sheets" && (
                <>
                  <div className="flex gap-2">
                    <Chip active={sheetMode === "new"} onClick={() => setSheetMode("new")}>Create a new spreadsheet</Chip>
                    <Chip active={sheetMode === "append"} onClick={() => setSheetMode("append")}>Append to existing</Chip>
                  </div>
                  <div>
                    <label htmlFor="sheet-name" className="label">Spreadsheet name</label>
                    <input id="sheet-name" className="input mt-1.5" value={sheetName} onChange={(e) => setSheetName(e.target.value)} />
                  </div>
                </>
              )}
              {(destType === "google-drive" || destType === "dropbox" || destType === "onedrive") && (
                <div>
                  <label htmlFor="folder" className="label">Folder</label>
                  <input id="folder" className="input mt-1.5 font-mono text-xs" value={folder} onChange={(e) => setFolder(e.target.value)} />
                  <p className="mt-1 text-[11px] text-slate-400">Files are named by template and date, so nothing gets overwritten.</p>
                </div>
              )}
              {destType === "slack" && (
                <div>
                  <label htmlFor="channel" className="label">Channel</label>
                  <input id="channel" className="input mt-1.5" value={channel} onChange={(e) => setChannel(e.target.value.toLowerCase())} />
                  <p className="mt-1 text-[11px] text-slate-400">Posts a digest with insights and attaches the file.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <ReviewRow label="Template">
              {meta.icon} {meta.name} <span className="text-slate-400">· {meta.format}</span>
            </ReviewRow>
            <ReviewRow label="Data">
              {scoped.expenses.length} expenses · {formatCurrency(sum(scoped.expenses))}
              <span className="block text-xs text-slate-500">{scoped.label}</span>
            </ReviewRow>
            <ReviewRow label="Destination">
              <span className="flex items-center gap-2">
                <DestinationLogo destination={destination} size={22} />
                {describeDestination(destination)}
              </span>
            </ReviewRow>
            <ReviewRow label="Estimated size">~{formatBytes(estimate)}</ReviewRow>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600" />
              <span>
                <span className="block text-sm font-medium text-slate-900">Make this a recurring export</span>
                <span className="block text-xs text-slate-500">Spendwise will repeat it automatically. You can change it later under Schedules.</span>
              </span>
            </label>
            {recurring && (
              <div className="mt-3 grid grid-cols-1 gap-3 pl-7 sm:grid-cols-2">
                <select aria-label="Frequency" className="input" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <select aria-label="Data for each run" className="input" value={recurringScope} onChange={(e) => setRecurringScope(e.target.value as ScopeKind)}>
                  <option value="previous-period">Previous {frequency === "daily" ? "day" : frequency === "weekly" ? "week" : "month"}</option>
                  <option value="since-last-run">New since last export</option>
                  <option value="all">All time</option>
                </select>
                <p className="text-xs text-slate-500 sm:col-span-2">
                  {describeCadence({ frequency, weekday: 1, dayOfMonth: 1, time: `${String(new Date().getHours()).padStart(2, "0")}:00` })}
                  {frequency === "weekly" && ` (${WEEKDAYS[1]}s)`}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {tried && stepError && <p className="field-error mt-4">{stepError}</p>}

      <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={() => (step === 0 ? closeComposer() : setStep(step - 1))} className="btn-ghost">
          {step === 0 ? "Cancel" : "Back"}
        </button>
        {step < 3 ? (
          step > 0 && (
            <button type="button" onClick={next} className="btn-primary">
              Continue
            </button>
          )
        ) : (
          <button type="button" onClick={submit} className="btn-primary">
            {destType === "download" ? "Export" : destType === "email" ? "Send" : "Start sync"}
            {recurring ? " & schedule" : ""}
          </button>
        )}
      </div>
    </Modal>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
        active ? "border-slate-800 bg-slate-800 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{value}</p>
    </div>
  );
}

function ReviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{children}</span>
    </div>
  );
}

