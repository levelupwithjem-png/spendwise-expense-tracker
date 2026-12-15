"use client";

import { useState, type FormEvent } from "react";
import { CATEGORY_META } from "@/lib/categories";
import { CURRENCY, isValidISODate, todayISO } from "@/lib/format";
import { CATEGORIES, isCategory, type Category, type ExpenseInput } from "@/lib/types";

const MAX_AMOUNT = 1_000_000;
const MAX_DESCRIPTION = 120;
const MIN_DATE = "2000-01-01";

interface FormValues {
  date: string;
  amount: string;
  category: Category | "";
  description: string;
}

type Errors = Partial<Record<keyof FormValues, string>>;

export function validateExpense(v: FormValues): Errors {
  const errors: Errors = {};
  const today = todayISO();

  if (!v.date) errors.date = "Date is required.";
  else if (!isValidISODate(v.date)) errors.date = "Enter a valid date.";
  else if (v.date > today) errors.date = "Date can't be in the future.";
  else if (v.date < MIN_DATE) errors.date = "Date must be after 2000.";

  const trimmed = v.amount.trim();
  if (!trimmed) errors.amount = "Amount is required.";
  else if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) errors.amount = "Enter a number with up to 2 decimals.";
  else if (Number(trimmed) <= 0) errors.amount = "Amount must be greater than zero.";
  else if (Number(trimmed) > MAX_AMOUNT) errors.amount = "Amount must be under $1,000,000.";

  if (!v.category) errors.category = "Choose a category.";

  const desc = v.description.trim();
  if (!desc) errors.description = "Description is required.";
  else if (desc.length < 2) errors.description = "Description is too short.";
  else if (desc.length > MAX_DESCRIPTION) errors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;

  return errors;
}

interface Props {
  initial?: ExpenseInput;
  submitLabel: string;
  onSubmit: (input: ExpenseInput) => void;
  onCancel: () => void;
}

export function ExpenseForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<FormValues>({
    date: initial?.date ?? todayISO(),
    amount: initial ? initial.amount.toFixed(2) : "",
    category: initial?.category ?? "",
    description: initial?.description ?? "",
  });
  const [touched, setTouched] = useState<Partial<Record<keyof FormValues, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const errors = validateExpense(values);
  const show = (k: keyof FormValues) => (touched[k] || submitted) && errors[k];

  const set = <K extends keyof FormValues>(k: K, v: FormValues[K]) => setValues((s) => ({ ...s, [k]: v }));
  const blur = (k: keyof FormValues) => setTouched((t) => ({ ...t, [k]: true }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) {
      const firstInvalid = (["date", "amount", "category", "description"] as const).find((k) => errors[k]);
      document.getElementById(`expense-${firstInvalid}`)?.focus();
      return;
    }
    if (!isCategory(values.category)) return;
    setSaving(true);
    onSubmit({
      date: values.date,
      amount: Math.round(Number(values.amount) * 100) / 100,
      category: values.category,
      description: values.description.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="expense-amount" label="Amount" error={show("amount")}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">$</span>
            <input
              id="expense-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={values.amount}
              onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={() => {
                blur("amount");
                const n = Number(values.amount);
                if (values.amount && !Number.isNaN(n) && !errors.amount) set("amount", n.toFixed(2));
              }}
              aria-invalid={!!show("amount")}
              aria-describedby={show("amount") ? "expense-amount-error" : undefined}
              className={`input pl-7 tabular-nums ${show("amount") ? "input-error" : ""}`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">
              {CURRENCY}
            </span>
          </div>
        </Field>

        <Field id="expense-date" label="Date" error={show("date")}>
          <input
            id="expense-date"
            type="date"
            value={values.date}
            min={MIN_DATE}
            max={todayISO()}
            onChange={(e) => set("date", e.target.value)}
            onBlur={() => blur("date")}
            aria-invalid={!!show("date")}
            aria-describedby={show("date") ? "expense-date-error" : undefined}
            className={`input ${show("date") ? "input-error" : ""}`}
          />
        </Field>
      </div>

      <fieldset>
        <legend className="label">Category</legend>
        <div
          id="expense-category"
          tabIndex={-1}
          className="mt-1.5 grid grid-cols-2 gap-2 outline-none sm:grid-cols-3"
          role="radiogroup"
          aria-invalid={!!show("category")}
        >
          {CATEGORIES.map((c) => {
            const active = values.category === c;
            return (
              <label
                key={c}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition focus-within:ring-2 focus-within:ring-brand-500/40 ${
                  active
                    ? "border-brand-500 bg-brand-50 font-medium text-slate-900"
                    : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="category"
                  value={c}
                  checked={active}
                  onChange={() => {
                    set("category", c);
                    blur("category");
                  }}
                  className="sr-only"
                />
                <span aria-hidden>{CATEGORY_META[c].icon}</span>
                <span className="truncate">{c}</span>
              </label>
            );
          })}
        </div>
        {show("category") && <p className="field-error">{errors.category}</p>}
      </fieldset>

      <Field id="expense-description" label="Description" error={show("description")}>
        <input
          id="expense-description"
          type="text"
          placeholder="e.g. Groceries at Trader Joe's"
          maxLength={MAX_DESCRIPTION + 20}
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          onBlur={() => blur("description")}
          aria-invalid={!!show("description")}
          aria-describedby={show("description") ? "expense-description-error" : undefined}
          className={`input ${show("description") ? "input-error" : ""}`}
        />
        <p className="mt-1 text-right text-xs tabular-nums text-slate-400">
          {values.description.trim().length}/{MAX_DESCRIPTION}
        </p>
      </Field>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string | false; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
