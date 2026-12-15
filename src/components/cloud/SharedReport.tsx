"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CATEGORY_META } from "@/lib/categories";
import { expensesToCSV } from "@/lib/csv";
import { decodeShare, parseShareHash, WrongPasswordError, type SharePayload } from "@/lib/cloud/share";
import { downloadFile } from "@/lib/cloud/templates";
import { formatCurrency, formatDate, formatMonthKey } from "@/lib/format";
import { CATEGORIES, type Expense } from "@/lib/types";
import { DownloadIcon, LockIcon, SearchIcon } from "../Icons";
import { Skeleton } from "../ui";

type State =
  | { kind: "loading" }
  | { kind: "invalid"; message: string }
  | { kind: "locked"; token: { flags: string; data: string }; error?: string; busy?: boolean }
  | { kind: "expired"; payload: SharePayload }
  | { kind: "ok"; payload: SharePayload };

export function SharedReport() {
  const [state, setState] = useState<State>({ kind: "loading" });

  const open = async (token: { flags: string; data: string }, password?: string) => {
    try {
      const payload = await decodeShare(token, password);
      setState(payload.expiresAt && new Date(payload.expiresAt) < new Date() ? { kind: "expired", payload } : { kind: "ok", payload });
    } catch (err) {
      if (err instanceof WrongPasswordError) setState({ kind: "locked", token, error: password ? err.message : undefined });
      else setState({ kind: "invalid", message: "This link is incomplete or damaged. Ask the sender for a new one." });
    }
  };

  useEffect(() => {
    const load = () => {
      const token = parseShareHash(window.location.hash);
      if (!token) return setState({ kind: "invalid", message: "This page needs a Spendwise share link." });
      if (token.flags.includes("p")) return setState({ kind: "locked", token });
      open(token);
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-50">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 16l5-5 4 4 5-7" />
            </svg>
          </span>
          Spendwise
        </Link>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-500 shadow-sm ring-1 ring-slate-200">Read-only shared report</span>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
        {state.kind === "loading" && (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-40 rounded-3xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        )}
        {state.kind === "invalid" && <Notice title="Link not valid" message={state.message} />}
        {state.kind === "expired" && (
          <Notice
            title="This link has expired"
            message={`“${state.payload.title}” stopped being available on ${new Date(state.payload.expiresAt!).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Ask the sender for a fresh link.`}
          />
        )}
        {state.kind === "locked" && (
          <PasswordGate
            error={state.error}
            busy={state.busy}
            onSubmit={(pw) => {
              setState({ ...state, busy: true, error: undefined });
              open(state.token, pw);
            }}
          />
        )}
        {state.kind === "ok" && <Report p={state.payload} />}
      </main>
    </div>
  );
}

function Notice({ title, message }: { title: string; message: string }) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">{message}</p>
      <Link href="/" className="btn-primary mt-6">Open Spendwise</Link>
    </div>
  );
}

function PasswordGate({ onSubmit, error, busy }: { onSubmit: (pw: string) => void; error?: string; busy?: boolean }) {
  const [pw, setPw] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pw) onSubmit(pw);
  };
  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><LockIcon width={22} height={22} /></span>
      <h1 className="mt-4 text-lg font-semibold text-slate-900">This report is protected</h1>
      <p className="mt-1 text-sm text-slate-500">Enter the password the sender gave you.</p>
      <input
        type="password"
        autoFocus
        aria-label="Password"
        className={`input mt-5 text-center ${error ? "input-error" : ""}`}
        value={pw}
        onChange={(e) => setPw(e.target.value)}
      />
      {error && <p className="field-error justify-center">{error}</p>}
      <button type="submit" disabled={busy || !pw} className="btn-primary mt-4 w-full">{busy ? "Unlocking…" : "Unlock report"}</button>
    </form>
  );
}

function Report({ p }: { p: SharePayload }) {
  const [q, setQ] = useState("");
  const items: Expense[] = useMemo(
    () =>
      (p.items ?? []).map(([date, amount, ci, description], i) => ({
        id: String(i),
        date,
        amount,
        category: CATEGORIES[ci] ?? "Other",
        description,
        createdAt: "",
        updatedAt: "",
      })),
    [p.items],
  );
  const shown = items.filter((e) => `${e.description} ${e.category}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
  const maxMonth = Math.max(1, ...p.months.map((m) => m[1]));
  const maxCat = Math.max(1, ...p.categories.map((c) => c[1]));

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-brand-600 to-sky-500 p-6 text-white shadow-lg sm:p-8">
        <p className="text-xs uppercase tracking-wider text-white/70">{p.scope}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{p.title}</h1>
        {p.note && <p className="mt-2 max-w-xl text-sm text-white/85">“{p.note}”</p>}
        <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-3">
          <div><p className="text-xs text-white/70">Total spent</p><p className="text-4xl font-semibold tracking-tight">{formatCurrency(p.total)}</p></div>
          <div><p className="text-xs text-white/70">Expenses</p><p className="text-xl font-semibold">{p.count}</p></div>
          <div><p className="text-xs text-white/70">Average</p><p className="text-xl font-semibold">{formatCurrency(p.count ? p.total / p.count : 0)}</p></div>
        </div>
        <p className="mt-5 text-[11px] text-white/60">
          Shared {new Date(p.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" })}
          {p.expiresAt ? ` · available until ${new Date(p.expiresAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}` : ""}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">By category</h2>
          <ul className="mt-4 space-y-3">
            {p.categories.map(([c, total, count]) => (
              <li key={c}>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CATEGORY_META[c].color }} />
                    {c} <span className="text-xs text-slate-400">· {count}</span>
                  </span>
                  <span className="tabular-nums"><b className="font-medium">{formatCurrency(total)}</b> <span className="ml-1 text-xs text-slate-500">{Math.round((total / (p.total || 1)) * 100)}%</span></span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${(total / maxCat) * 100}%`, background: CATEGORY_META[c].color }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Monthly trend</h2>
          <div className="mt-4 flex h-44 items-end gap-3 border-b border-[#c2c2c2]">
            {p.months.map(([m, total]) => (
              <div key={m} className="group relative flex h-full flex-1 items-end justify-center" title={`${formatMonthKey(m, "long")}: ${formatCurrency(total)}`}>
                <div className="w-full max-w-[36px] rounded-t bg-[#257de0]" style={{ height: `${Math.max(total > 0 ? 2 : 0, (total / maxMonth) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3">
            {p.months.map(([m]) => <span key={m} className="flex-1 whitespace-nowrap text-center text-[10px] text-[#666]">{formatMonthKey(m)}</span>)}
          </div>
        </section>
      </div>

      {p.insights.length > 0 && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Highlights</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {p.insights.map((i) => <li key={i} className="flex gap-2"><span aria-hidden>✨</span>{i}</li>)}
          </ul>
        </section>
      )}

      {items.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-slate-900">All expenses</h2>
            <div className="flex gap-2">
              <div className="relative">
                <SearchIcon width={14} height={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="search" aria-label="Search expenses" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="input py-1.5 pl-8 text-xs" />
              </div>
              <button onClick={() => downloadFile(`${p.title.replace(/[^\w-]+/g, "-").toLowerCase()}.csv`, "text/csv", expensesToCSV(items))} className="btn-secondary px-3 py-1.5 text-xs">
                <DownloadIcon width={14} height={14} /> CSV
              </button>
            </div>
          </div>
          <ul className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
            {shown.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CATEGORY_META[e.category].color }} />
                <span className="min-w-0 flex-1 truncate text-slate-800">{e.description}</span>
                <span className="hidden text-xs text-slate-500 sm:inline">{e.category}</span>
                <span className="w-24 text-right text-xs tabular-nums text-slate-500">{formatDate(e.date)}</span>
                <span className="w-20 text-right font-medium tabular-nums">{formatCurrency(e.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="pt-4 text-center text-xs text-slate-400">
        This report was generated in the sender&apos;s browser and lives entirely inside this link. <Link href="/" className="underline">Track your own expenses with Spendwise →</Link>
      </p>
    </div>
  );
}
