"use client";

import { useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { generateSampleExpenses } from "@/lib/sampleData";
import { ConfirmDialog } from "./Modal";
import { SparkIcon, TrashIcon } from "./Icons";

export function LoadSampleButton({ className = "btn-secondary" }: { className?: string }) {
  const { replaceAll, expenses } = useExpenses();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);

  const load = () => {
    const sample = generateSampleExpenses();
    replaceAll(sample);
    toast(`Loaded ${sample.length} sample expenses`);
  };

  return (
    <>
      <button onClick={() => (expenses.length ? setConfirm(true) : load())} className={className}>
        <SparkIcon width={16} height={16} />
        Load sample data
      </button>
      <ConfirmDialog
        open={confirm}
        title="Replace your data?"
        message="Loading sample data will replace all of your current expenses. Export them first if you want to keep a copy."
        confirmLabel="Replace with sample"
        onConfirm={load}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}

export function ClearAllButton() {
  const { replaceAll, restoreExpenses, expenses } = useExpenses();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);
  if (!expenses.length) return null;

  return (
    <>
      <button onClick={() => setConfirm(true)} className="btn-ghost text-red-600 hover:bg-red-50 hover:text-red-700">
        <TrashIcon width={16} height={16} />
        Delete all
      </button>
      <ConfirmDialog
        open={confirm}
        title="Delete all expenses?"
        message={`This permanently removes all ${expenses.length} expenses stored in this browser.`}
        confirmLabel="Delete all"
        onConfirm={() => {
          const backup = expenses;
          replaceAll([]);
          toast("All expenses deleted", { kind: "info", action: { label: "Undo", onClick: () => restoreExpenses(backup) } });
        }}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}
