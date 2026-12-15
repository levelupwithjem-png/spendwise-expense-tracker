"use client";

import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { sum } from "@/lib/analytics";
import { applyScope, SCOPE_LABELS } from "@/lib/cloud/scope";
import { buildPayload, encodeShare, QR_MAX_URL, shareBaseUrl } from "@/lib/cloud/share";
import type { ScopeKind, ScopeSpec } from "@/lib/cloud/types";
import { formatCurrency } from "@/lib/format";
import { generateId } from "@/lib/storage";
import { CopyIcon, EyeIcon, LinkIcon, LockIcon, MailIcon, ShareIcon } from "../Icons";
import { Modal } from "../Modal";

const EXPIRY = [
  { id: "1d", label: "24 hours", ms: 86_400_000 },
  { id: "7d", label: "7 days", ms: 7 * 86_400_000 },
  { id: "30d", label: "30 days", ms: 30 * 86_400_000 },
  { id: "never", label: "Never", ms: 0 },
] as const;

const SCOPES: ScopeKind[] = ["this-month", "last-month", "last-90", "ytd", "all"];

export function ShareDialog() {
  const { share } = useCloud();
  if (!share) return null;
  return <ShareBody key={JSON.stringify(share)} />;
}

function ShareBody() {
  const { share, closeShare, addLink } = useCloud();
  const { expenses } = useExpenses();
  const { toast } = useToast();
  const viewScope = share!.scope?.label ? share!.scope : null;

  const [scope, setScope] = useState<ScopeSpec>(viewScope ?? { kind: "this-month", categories: [] });
  const [title, setTitle] = useState(share!.title ?? "My spending");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"summary" | "full">("summary");
  const [expiry, setExpiry] = useState<(typeof EXPIRY)[number]["id"]>("7d");
  const [protect, setProtect] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scoped = useMemo(() => applyScope(expenses, scope), [expenses, scope]);

  useEffect(() => {
    setUrl(null);
    setQr(null);
  }, [scope, title, note, mode, expiry, protect, password]);

  const create = async () => {
    setError(null);
    if (!title.trim()) return setError("Give the link a title.");
    if (protect && password.length < 6) return setError("Use a password of at least 6 characters.");
    if (!scoped.expenses.length) return setError("No expenses in this range.");
    setBusy(true);
    try {
      const ms = EXPIRY.find((e) => e.id === expiry)!.ms;
      const expiresAt = ms ? new Date(Date.now() + ms).toISOString() : null;
      const payload = buildPayload(scoped.expenses, { title: title.trim(), note: note.trim(), scope: scoped.label, expiresAt, full: mode === "full" });
      const token = await encodeShare(payload, protect ? password : undefined);
      const link = `${shareBaseUrl()}#${token}`;
      setUrl(link);
      setQr(link.length <= QR_MAX_URL ? await QRCode.toDataURL(link, { margin: 1, width: 220, errorCorrectionLevel: "L" }) : null);
      addLink({
        id: generateId(),
        title: title.trim(),
        url: link,
        createdAt: new Date().toISOString(),
        expiresAt,
        protected: protect,
        mode,
        rows: scoped.expenses.length,
      });
    } catch {
      setError("Couldn't create the link in this browser.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast("Copy failed — select the link and copy it manually.", { kind: "error" });
    }
  };

  const nativeShare = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: title.trim(), url });
    } catch {
      /* user cancelled */
    }
  };

  return (
    <Modal open title="Share a live report" description="Anyone with the link sees a read-only report — no account needed." onClose={closeShare} size="lg">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_240px]">
        <div className="space-y-4">
          <div>
            <label htmlFor="share-title" className="label">Title</label>
            <input id="share-title" className="input mt-1.5" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <p className="label">What to share</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {viewScope && (
                <Pill active={scope === viewScope} onClick={() => setScope(viewScope)}>Current view</Pill>
              )}
              {SCOPES.map((k) => (
                <Pill key={k} active={scope !== viewScope && scope.kind === k} onClick={() => setScope({ kind: k, categories: [] })}>
                  {SCOPE_LABELS[k]}
                </Pill>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {scoped.expenses.length} expenses · {formatCurrency(sum(scoped.expenses))} · {scoped.label}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["summary", "full"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`rounded-xl border p-3 text-left text-xs transition ${mode === m ? "border-brand-500 bg-brand-50/50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300"}`}
              >
                <span className="block text-sm font-semibold text-slate-900">{m === "summary" ? "Summary only" : "Full details"}</span>
                <span className="text-slate-500">{m === "summary" ? "Totals, charts & insights. Short link with QR." : "Adds every expense and a CSV download."}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="share-expiry" className="label">Link expires</label>
              <select id="share-expiry" className="input mt-1.5" value={expiry} onChange={(e) => setExpiry(e.target.value as typeof expiry)}>
                {EXPIRY.map((e) => (
                  <option key={e.id} value={e.id}>{e.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label flex items-center gap-2">
                <input type="checkbox" checked={protect} onChange={(e) => setProtect(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                Password protect
              </label>
              <input
                type="password"
                aria-label="Link password"
                disabled={!protect}
                placeholder={protect ? "At least 6 characters" : "Off"}
                className="input mt-1.5 disabled:bg-slate-50"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label htmlFor="share-note" className="label">Note <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="share-note" className="input mt-1.5" placeholder="e.g. Here's our grocery spend for the trip" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {error && <p className="field-error">{error}</p>}
          <p className="flex gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <LockIcon width={13} height={13} className="mt-0.5 shrink-0" />
            The report lives inside the link itself{protect ? ", encrypted with your password" : ""}. Nothing is uploaded. Because of
            that, a link can&apos;t be revoked once sent — choose an expiry.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-slate-50 to-brand-50 p-4 text-center">
          {url ? (
            <>
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt="QR code for the share link" width={180} height={180} className="rounded-lg bg-white p-2 shadow-sm" />
              ) : (
                <p className="text-xs text-slate-500">This link holds too much data for a QR code. Use <b>Summary only</b> for a scannable code.</p>
              )}
              <p className="mt-3 text-xs font-medium text-slate-700">Scan to open on a phone</p>
            </>
          ) : (
            <>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm">
                <LinkIcon width={22} height={22} />
              </span>
              <p className="mt-3 text-xs text-slate-500">Your link and QR code will appear here.</p>
            </>
          )}
        </div>
      </div>

      {url && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <div className="flex gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Share link" className="input flex-1 bg-white font-mono text-xs" />
            <button onClick={copy} className="btn-primary shrink-0">
              <CopyIcon width={15} height={15} /> Copy
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            <a href={url} target="_blank" rel="noreferrer" className="btn-ghost px-2.5 py-1.5 text-xs">
              <EyeIcon width={14} height={14} /> Preview
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${note ? note + "\n\n" : ""}${url}`)}`}
              className="btn-ghost px-2.5 py-1.5 text-xs"
            >
              <MailIcon width={14} height={14} /> Email link
            </a>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button onClick={nativeShare} className="btn-ghost px-2.5 py-1.5 text-xs">
                <ShareIcon width={14} height={14} /> More…
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button onClick={closeShare} className="btn-ghost">{url ? "Done" : "Cancel"}</button>
        {!url && (
          <button onClick={create} disabled={busy} className="btn-primary">
            <LinkIcon width={16} height={16} /> {busy ? "Creating…" : "Create link"}
          </button>
        )}
      </div>
    </Modal>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${active ? "border-slate-800 bg-slate-800 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
    >
      {children}
    </button>
  );
}
