"use client";

import { parseCSV } from "@/lib/cloud/csvParse";

/** Renders an export's content: HTML in a sandboxed frame, CSV/JSON as a table. */
export function FilePreview({ mime, content, maxRows = 12 }: { mime?: string; content?: string; maxRows?: number }) {
  if (!content) {
    return <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">This older export&apos;s file is no longer stored on this device.</p>;
  }
  if (mime === "text/html") {
    return <iframe title="Report preview" sandbox="" srcDoc={content} className="h-[420px] w-full rounded-xl border border-slate-200 bg-white" />;
  }
  if (mime === "application/json") {
    return (
      <pre className="max-h-[420px] overflow-auto rounded-xl bg-slate-900 p-4 text-[11px] leading-relaxed text-slate-100">
        {content.slice(0, 4000)}
        {content.length > 4000 ? "\n…" : ""}
      </pre>
    );
  }
  const rows = parseCSV(content);
  const width = Math.max(...rows.map((r) => r.length));
  return <SheetGrid rows={rows.slice(0, maxRows + 1)} width={width} more={Math.max(0, rows.length - maxRows - 1)} />;
}

export function SheetGrid({ rows, width, more = 0 }: { rows: string[][]; width: number; more?: number }) {
  const letters = Array.from({ length: width }, (_, i) => String.fromCharCode(65 + (i % 26)));
  return (
    <div className="overflow-auto rounded-xl border border-slate-200">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="bg-slate-50 text-[10px] text-slate-400">
            <th className="w-8 border-b border-r border-slate-200" />
            {letters.map((l) => (
              <th key={l} className="border-b border-r border-slate-200 px-2 py-1 font-medium">{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i === 0 ? "bg-slate-50/70 font-semibold text-slate-800" : "text-slate-700"}>
              <td className="border-b border-r border-slate-200 bg-slate-50 px-1.5 text-center text-[10px] text-slate-400">{i + 1}</td>
              {Array.from({ length: width }, (_, j) => (
                <td key={j} className="max-w-[200px] truncate whitespace-nowrap border-b border-r border-slate-100 px-2 py-1 tabular-nums">
                  {r[j] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {more > 0 && <p className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500">…and {more} more rows</p>}
    </div>
  );
}
