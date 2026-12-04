"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/components/client";
import { Spinner } from "@/components/ui";
import { IconCheck } from "@/components/icons";

type Row = { category: string; level1: string; level2: string; level3: string };
const LEVELS = ["level1", "level2", "level3"] as const;

export default function RoutingTable({ packageId, title, company, officers, rows }: {
  packageId: string;
  title: string;
  company: string;
  officers: { value: string; label: string; detail: string }[];
  rows: Row[];
}) {
  const router = useRouter();
  const [state, setState] = useState(rows);
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<{ cat: string; msg: string } | null>(null);
  const dirty = (i: number) => LEVELS.some((l) => state[i][l] !== rows[i][l]);
  const missing = rows.filter((r) => !r.level1).length;

  async function save(i: number) {
    const r = state[i];
    setBusy(r.category);
    setError(null);
    try {
      await api("/api/admin/routing", "PUT", { packageId, category: r.category, level1: r.level1, level2: r.level2, level3: r.level3 });
      setSaved(r.category);
      toast(`Routing saved for ${r.category}`);
      setTimeout(() => setSaved(null), 2000);
      router.refresh();
    } catch (e) {
      setError({ cat: r.category, msg: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <div className="group-header flex flex-wrap items-baseline justify-between gap-2">
        <span>{title}</span>
        <span className="font-normal c2">{company}{missing ? <span style={{ color: "var(--orange-text)" }}>. {missing} {missing === 1 ? "category has" : "categories have"} no officers yet</span> : null}</span>
      </div>
      <div className="group overflow-x-auto">
        <div className="hidden min-w-[760px] grid-cols-[180px_repeat(3,minmax(0,1fr))_84px] gap-3 px-4 pb-1 pt-3 t-foot c2 md:grid">
          <span>Category</span><span>Level 1</span><span>Level 2</span><span>Level 3</span><span />
        </div>
        {state.map((r, i) => (
          <div key={r.category} className="row grid min-w-[760px] grid-cols-[180px_repeat(3,minmax(0,1fr))_84px] gap-3">
            <span className="t-callout">{r.category}</span>
            {LEVELS.map((l) => (
              <select
                key={l}
                aria-label={`${r.category}, ${l.replace("level", "Level ")}`}
                className="field h-[30px] text-[13px]"
                value={r[l]}
                onChange={(e) => setState(state.map((x, j) => (j === i ? { ...x, [l]: e.target.value } : x)))}
                style={!r[l] ? { boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--orange) 55%, transparent)" } : undefined}
              >
                <option value="" disabled>Choose officer</option>
                {officers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ))}
            <span className="flex justify-end">
              {dirty(i) ? (
                <button className="btn btn-primary btn-sm" disabled={busy === r.category || LEVELS.some((l) => !r[l])} onClick={() => save(i)}>{busy === r.category ? <Spinner size={13} /> : null}Save</button>
              ) : saved === r.category ? (
                <span className="inline-flex items-center gap-1 t-sub" style={{ color: "var(--green-text)" }}><IconCheck size={14} />Saved</span>
              ) : null}
            </span>
            {error?.cat === r.category ? <span className="col-span-5 t-foot" style={{ color: "var(--red-text)" }}>{error.msg}</span> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
