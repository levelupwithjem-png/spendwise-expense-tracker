"use client";

import { useEffect, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { useToast } from "@/hooks/useToast";
import { PROVIDERS } from "@/lib/cloud/providers";
import { CheckIcon, LockIcon } from "../Icons";
import { Modal } from "../Modal";
import { ProviderLogo } from "./ProviderLogo";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A simulated OAuth consent flow: consent → authorizing → connected. */
export function ConnectDialog() {
  const { connecting, closeConnect, connect } = useCloud();
  const { toast } = useToast();
  const [step, setStep] = useState<"consent" | "authorizing" | "done">("consent");
  const [account, setAccount] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (connecting) {
      setStep("consent");
      setAccount("");
      setTouched(false);
    }
  }, [connecting]);

  if (!connecting) return null;
  const p = PROVIDERS[connecting];
  const valid = EMAIL_RE.test(account.trim());

  const authorize = () => {
    setTouched(true);
    if (!valid) return;
    setStep("authorizing");
    setTimeout(() => {
      connect(connecting, account.trim());
      setStep("done");
      toast(`${p.name} connected`);
      setTimeout(closeConnect, 900);
    }, 1400);
  };

  return (
    <Modal open title={`Connect ${p.name}`} description="Simulated sign-in — no data leaves your browser." onClose={closeConnect} size="sm">
      <div className="flex items-center justify-center gap-3 py-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 16l5-5 4 4 5-7" />
          </svg>
        </span>
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-1.5 w-1.5 rounded-full ${step === "authorizing" ? "animate-pulse bg-brand-500" : step === "done" ? "bg-emerald-500" : "bg-slate-300"}`}
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </span>
        <ProviderLogo id={connecting} size={44} />
      </div>

      {step === "consent" && (
        <>
          <p className="mt-3 text-center text-sm text-slate-600">
            <b className="text-slate-900">Spendwise</b> wants to access your {p.name} account
          </p>
          <ul className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
            {p.scopes.map((s) => (
              <li key={s} className="flex gap-2">
                <CheckIcon width={16} height={16} className="mt-0.5 shrink-0 text-emerald-600" />
                {s}
              </li>
            ))}
          </ul>
          <label htmlFor="connect-account" className="label mt-4">
            {p.name} account email
          </label>
          <input
            id="connect-account"
            type="email"
            autoComplete="off"
            placeholder="name@example.com"
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && authorize()}
            onBlur={() => setTouched(true)}
            aria-invalid={touched && !valid}
            className={`input mt-1.5 ${touched && !valid ? "input-error" : ""}`}
          />
          {touched && !valid && <p className="field-error">Enter the email you use for {p.name}.</p>}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <LockIcon width={13} height={13} /> You can disconnect at any time from Integrations.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={closeConnect} className="btn-secondary">
              Cancel
            </button>
            <button onClick={authorize} className="btn-primary">
              Allow access
            </button>
          </div>
        </>
      )}

      {step === "authorizing" && (
        <p className="py-8 text-center text-sm text-slate-600" role="status">
          Authorizing with {p.name}…
        </p>
      )}

      {step === "done" && (
        <p className="py-8 text-center text-sm font-medium text-emerald-700" role="status">
          ✓ Connected as {account.trim()}
        </p>
      )}
    </Modal>
  );
}
