"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { IconSearch, IconXmark } from "@/components/icons";
import { Spinner } from "@/components/ui";

type F = { q: string; status: string; category: string; level: string; pkg: string };

export default function FilterBar({ initial, packages, statuses, categories }: { initial: F; packages: string[]; statuses: string[]; categories: string[] }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [f, setF] = useState(initial);
  const [pending, start] = useTransition();
  const [showFilters, setShowFilters] = useState(Boolean(initial.status || initial.category || initial.level || initial.pkg));

  const push = (next: F) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? p.set(k, v) : p.delete(k));
    start(() => router.replace(`${path}?${p.toString()}`, { scroll: false }));
  };

  // Search as you type, lightly debounced
  useEffect(() => {
    if (f.q === initial.q) return;
    const h = setTimeout(() => push(f), 280);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.q]);

  const set = (k: keyof F, v: string) => {
    const next = { ...f, [k]: v };
    setF(next);
    if (k !== "q") push(next);
  };
  const activeCount = [f.status, f.category, f.level, f.pkg].filter(Boolean).length;

  const sel = (k: keyof F, label: string, opts: [string, string][]) => (
    <select aria-label={label} value={f[k]} onChange={(e) => set(k, e.target.value)} className="field h-[30px] w-auto min-w-[120px] py-0 text-[13px]">
      <option value="">{label}</option>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
      <div className="flex items-center gap-2">
        <div className="relative w-full sm:w-[260px]">
          <IconSearch size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[color:var(--label-3)]" />
          <input
            type="search"
            aria-label="Search grievances"
            placeholder="Search"
            value={f.q}
            onChange={(e) => set("q", e.target.value)}
            className="field h-[30px] pl-8 pr-8 text-[13px]"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2">{pending ? <Spinner size={14} /> : null}</span>
        </div>
        <button type="button" className={`btn btn-sm ${activeCount ? "btn-tinted" : "btn-gray"}`} aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
          Filter{activeCount ? ` (${activeCount})` : ""}
        </button>
      </div>
      {showFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          {sel("status", "Any status", statuses.map((s) => [s, s]))}
          {sel("category", "Any category", categories.map((s) => [s, s]))}
          {sel("level", "Any level", [["1", "Level 1"], ["2", "Level 2"], ["3", "Level 3"]])}
          {packages.length > 1 ? sel("pkg", "Any package", packages.map((p) => [p, p])) : null}
          {activeCount ? (
            <button type="button" className="btn btn-plain btn-sm" onClick={() => { const next = { ...f, status: "", category: "", level: "", pkg: "" }; setF(next); push(next); }}>
              <IconXmark size={12} />Clear
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
