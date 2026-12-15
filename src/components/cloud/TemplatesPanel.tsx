"use client";

import { useMemo, useRef, useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { applyScope, SCOPE_LABELS } from "@/lib/cloud/scope";
import { generateExport, TEMPLATES, type TemplateMeta } from "@/lib/cloud/templates";
import { sanitizeExpenses } from "@/lib/storage";
import type { Expense } from "@/lib/types";
import { CheckIcon, EyeIcon, UploadIcon } from "../Icons";
import { Modal } from "../Modal";
import { FilePreview } from "./FilePreview";

export function TemplatesPanel() {
  const { openComposer } = useCloud();
  const [preview, setPreview] = useState<TemplateMeta | null>(null);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {TEMPLATES.map((t) => (
        <article key={t.id} className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lg">
          <div className={`relative h-20 bg-gradient-to-br ${t.accent}`}>
            <span className="absolute -bottom-6 left-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-md">{t.icon}</span>
            <span className="absolute right-4 top-4 rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white backdrop-blur">{t.format}</span>
          </div>
          <div className="flex flex-1 flex-col px-5 pb-5 pt-9">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{t.purpose}</p>
            <h3 className="text-base font-semibold text-slate-900">{t.name}</h3>
            <p className="mt-1 text-sm text-slate-500">{t.description}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {t.includes.map((i) => (
                <li key={i} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600">
                  <CheckIcon width={10} height={10} className="text-emerald-600" /> {i}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-slate-400">Default range: {SCOPE_LABELS[t.defaultScope]}</p>
            <div className="mt-auto flex gap-2 pt-4">
              <button onClick={() => openComposer({ templateId: t.id })} className="btn-primary flex-1">Use template</button>
              <button onClick={() => setPreview(t)} className="btn-secondary px-3" aria-label={`Preview ${t.name}`}>
                <EyeIcon width={15} height={15} />
              </button>
            </div>
          </div>
        </article>
      ))}
      <RestoreCard />
      {preview && <TemplatePreview template={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

function TemplatePreview({ template, onClose }: { template: TemplateMeta; onClose: () => void }) {
  const { expenses } = useExpenses();
  const { openComposer } = useCloud();
  const file = useMemo(() => {
    const s = applyScope(expenses, { kind: template.defaultScope, categories: [] });
    return generateExport(template.id, s.expenses, s.label);
  }, [expenses, template]);
  return (
    <Modal open title={`${template.icon} ${template.name}`} description={`Live preview with your data · ${SCOPE_LABELS[template.defaultScope]} · ${file.rows} rows`} onClose={onClose} size="xl">
      <FilePreview mime={file.mime} content={file.content} maxRows={14} />
      <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button onClick={onClose} className="btn-secondary">Close</button>
        <button
          onClick={() => {
            onClose();
            openComposer({ templateId: template.id });
          }}
          className="btn-primary"
        >
          Use this template
        </button>
      </div>
    </Modal>
  );
}

function RestoreCard() {
  const { expenses, replaceAll, restoreExpenses } = useExpenses();
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ items: Expense[]; name: string; exportedAt?: string } | null>(null);

  const onFile = async (file: File) => {
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("That file is larger than 10 MB.");
      const data = JSON.parse(await file.text());
      if (data?.app !== "spendwise" || !Array.isArray(data.expenses)) throw new Error("This isn't a Spendwise backup file.");
      const items = sanitizeExpenses(data.expenses);
      if (!items.length) throw new Error("The backup has no valid expenses.");
      setPending({ items, name: file.name, exportedAt: data.exportedAt });
    } catch (err) {
      toast(err instanceof SyntaxError ? "That file isn't valid JSON." : (err as Error).message, { kind: "error" });
    }
  };

  const newCount = pending ? pending.items.filter((e) => !expenses.some((x) => x.id === e.id)).length : 0;

  return (
    <>
      <button
        onClick={() => input.current?.click()}
        className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center transition hover:border-brand-500 hover:bg-brand-50/40"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm"><UploadIcon /></span>
        <span className="text-sm font-semibold text-slate-900">Restore a backup</span>
        <span className="max-w-[16rem] text-xs text-slate-500">Import a Full Backup file to move your data to this device or recover it.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      {pending && (
        <Modal open title="Restore backup" description={pending.name} onClose={() => setPending(null)} size="sm">
          <p className="text-sm text-slate-600">
            Found <b>{pending.items.length}</b> expenses
            {pending.exportedAt ? ` from ${new Date(pending.exportedAt).toLocaleDateString("en-US", { dateStyle: "medium" })}` : ""}.{" "}
            {newCount} aren&apos;t on this device yet.
          </p>
          <div className="mt-5 grid gap-2">
            <button
              className="btn-primary"
              onClick={() => {
                restoreExpenses(pending.items);
                toast(`Merged ${newCount} expenses`);
                setPending(null);
              }}
            >
              Merge — add {newCount} new
            </button>
            <button
              className="btn-secondary text-red-600"
              onClick={() => {
                replaceAll(pending.items);
                toast(`Replaced with ${pending.items.length} expenses from backup`);
                setPending(null);
              }}
            >
              Replace everything on this device
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
