"use client";

import { useState } from "react";

type Tip = { x: number; y: number; title: string; lines: string[] } | null;

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none absolute z-20 min-w-[140px] rounded-[10px] px-3 py-2 t-foot shadow-[var(--shadow-float)]"
      style={{ left: tip.x + 14, top: tip.y + 14, background: "var(--surface-raised)" }}
      role="status"
    >
      <div className="font-semibold">{tip.title}</div>
      {tip.lines.map((l, i) => <div key={i} className="c2 num">{l}</div>)}
    </div>
  );
}

const LEVELS = [
  { key: "l1", label: "Level 1", color: "var(--lv1)" },
  { key: "l2", label: "Level 2", color: "var(--lv2)" },
  { key: "l3", label: "Level 3", color: "var(--lv3)" },
] as const;

/** Open grievances per category, stacked by escalation level. Includes a table view. */
export function LevelByCategory({ rows }: { rows: { category: string; l1: number; l2: number; l3: number }[] }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [tip, setTip] = useState<Tip>(null);
  const max = Math.max(1, ...rows.map((r) => r.l1 + r.l2 + r.l3));
  const total = rows.reduce((s, r) => s + r.l1 + r.l2 + r.l3, 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <ul className="flex flex-wrap gap-4 t-foot c2" aria-label="Legend">
          {LEVELS.map((l) => (
            <li key={l.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: l.color }} />
              {l.label}
            </li>
          ))}
        </ul>
        <div className="seg" role="group" aria-label="Show as">
          <button type="button" aria-pressed={view === "chart"} onClick={() => setView("chart")}>Chart</button>
          <button type="button" aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
        </div>
      </div>
      {view === "chart" ? (
        <div className="relative px-4 pb-4 pt-3" onMouseLeave={() => setTip(null)}>
          {total === 0 ? <p className="t-callout c2 py-6 text-center">No open grievances.</p> : null}
          <ul className="space-y-2.5">
            {rows.map((r) => {
              const sum = r.l1 + r.l2 + r.l3;
              return (
                <li key={r.category} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_28px] items-center gap-3">
                  <span className="truncate t-sub">{r.category}</span>
                  <span className="relative flex h-[18px] items-center" style={{ borderLeft: "1px solid var(--grid)" }}>
                    {sum === 0 ? null : (
                      <span className="flex h-full gap-[2px]" style={{ width: `${(sum / max) * 100}%` }}>
                        {LEVELS.map((l, i) => {
                          const v = r[l.key];
                          if (!v) return null;
                          const isLast = LEVELS.slice(i + 1).every((x) => !r[x.key]);
                          return (
                            <span
                              key={l.key}
                              className="h-full"
                              style={{ width: `${(v / sum) * 100}%`, background: l.color, borderRadius: isLast ? "0 4px 4px 0" : 0, minWidth: 3 }}
                              onMouseMove={(e) => {
                                const box = (e.currentTarget.closest(".relative.px-4") as HTMLElement).getBoundingClientRect();
                                setTip({ x: e.clientX - box.left, y: e.clientY - box.top, title: r.category, lines: [`${l.label}: ${v}`, `All levels: ${sum}`] });
                              }}
                            />
                          );
                        })}
                      </span>
                    )}
                  </span>
                  <span className="text-right t-sub num c2">{sum || ""}</span>
                </li>
              );
            })}
          </ul>
          <Tooltip tip={tip} />
        </div>
      ) : (
        <div className="overflow-x-auto px-2 pb-2 pt-2">
          <table className="dtable num">
            <thead>
              <tr><th>Category</th><th className="text-right">Level 1</th><th className="text-right">Level 2</th><th className="text-right">Level 3</th><th className="text-right">Total</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.category}>
                  <td>{r.category}</td>
                  <td className="text-right">{r.l1}</td>
                  <td className="text-right">{r.l2}</td>
                  <td className="text-right">{r.l3}</td>
                  <td className="text-right font-semibold">{r.l1 + r.l2 + r.l3}</td>
                </tr>
              ))}
              <tr>
                <td className="font-semibold">Total</td>
                {(["l1", "l2", "l3"] as const).map((k) => <td key={k} className="text-right font-semibold">{rows.reduce((s, r) => s + r[k], 0)}</td>)}
                <td className="text-right font-semibold">{total}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Ageing buckets: one series, columns with the value on the cap. */
export function AgeingColumns({ buckets }: { buckets: { label: string; value: number }[] }) {
  const [tip, setTip] = useState<Tip>(null);
  const max = Math.max(1, ...buckets.map((b) => b.value));
  const total = buckets.reduce((s, b) => s + b.value, 0);
  return (
    <div className="relative px-4 pb-4 pt-5" onMouseLeave={() => setTip(null)}>
      <div className="flex h-[150px] items-end justify-around gap-4" style={{ borderBottom: "1px solid var(--grid)" }}>
        {buckets.map((b) => (
          <div
            key={b.label}
            className="flex h-full w-[28px] flex-col items-center justify-end"
            onMouseMove={(e) => {
              const box = (e.currentTarget.parentElement!.parentElement as HTMLElement).getBoundingClientRect();
              setTip({ x: e.clientX - box.left, y: e.clientY - box.top, title: `${b.label} working days`, lines: [`${b.value} open`, total ? `${Math.round((b.value / total) * 100)}% of open` : ""] });
            }}
          >
            <span className="t-sub num mb-1 font-medium">{b.value}</span>
            <span className="w-[24px] rounded-t-[4px]" style={{ height: `${(b.value / max) * 112}px`, minHeight: b.value ? 3 : 0, background: "var(--bar)" }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-around gap-4">
        {buckets.map((b) => <span key={b.label} className="w-[80px] whitespace-nowrap text-center t-foot c2">{b.label} days</span>)}
      </div>
      <Tooltip tip={tip} />
    </div>
  );
}
