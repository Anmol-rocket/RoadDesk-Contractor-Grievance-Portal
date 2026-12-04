import type { Metadata } from "next";
import Link from "next/link";
import type { Filter } from "mongodb";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import type { AuditDoc } from "@/lib/types";
import { FIELD_LABEL } from "@/lib/labels";
import { PageHeader, fmt } from "@/components/ui";
import { IconLock } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Audit log" };

const PAGE = 100;
const ENTITY_LABEL: Record<string, string> = {
  grievance: "Grievances", user: "Users", package: "Packages", routing: "Routing", holiday: "Holidays",
  leave: "Leave", settings: "Settings", clock: "Test clock",
};

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (v instanceof Date) return fmt(v);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmt(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string; page?: string }> }) {
  await pageUser("admin");
  const sp = await searchParams;
  const page = Math.max(0, Number(sp.page ?? 0) || 0);
  const { audit, grievances } = await cols();
  const filter: Filter<AuditDoc> = sp.entity ? { entity: sp.entity } : {};
  const [rows, total, entities] = await Promise.all([
    audit.find(filter).sort({ at: -1, _id: -1 }).skip(page * PAGE).limit(PAGE).toArray(),
    audit.countDocuments(filter),
    audit.distinct("entity"),
  ]);
  const numbers = new Map(
    (await grievances.find({ _id: { $in: rows.filter((r) => r.grievanceId).map((r) => r.grievanceId!) } }, { projection: { number: 1 } }).toArray()).map((g) => [g._id.toHexString(), g.number]),
  );
  const link = (p: Record<string, string>) => "?" + new URLSearchParams({ ...(sp.entity ? { entity: sp.entity } : {}), ...p }).toString();
  const from = total ? page * PAGE + 1 : 0;
  const to = Math.min(total, (page + 1) * PAGE);

  return (
    <div>
      <PageHeader title="Audit log" subtitle="Every change in the portal: who made it, what changed, the old and new values, and when. Rows with a lock are internal and never shown to contractors." />
      <nav className="seg mb-5 max-w-full overflow-x-auto" aria-label="Filter by area">
        <Link href="?" aria-current={!sp.entity ? "page" : undefined}>Everything</Link>
        {(entities as string[]).sort().map((e) => (
          <Link key={e} href={`?entity=${e}`} aria-current={sp.entity === e ? "page" : undefined}>{ENTITY_LABEL[e] ?? e}</Link>
        ))}
      </nav>
      <div className="group overflow-x-auto">
        <table className="dtable min-w-[860px]">
          <thead>
            <tr><th className="w-[130px]">When</th><th>Who</th><th>What</th><th>Field</th><th>Before</th><th>After</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id.toHexString()}>
                <td className="num c2 whitespace-nowrap">{fmt(r.at, { year: false })}</td>
                <td className="whitespace-nowrap">
                  <div className="font-medium">{r.actorRole === "system" ? "Portal" : r.actorName}</div>
                  <div className="c2 t-foot capitalize">{r.actorRole === "system" ? "Automatic" : r.actorRole}</div>
                </td>
                <td>
                  <div className="flex items-center gap-1">
                    {r.internal ? <IconLock size={12} className="c2" /> : null}
                    <span className="first-letter:uppercase">{r.action.replace(/_/g, " ")}</span>
                  </div>
                  {r.grievanceId ? (
                    <Link className="link t-foot num" href={`/grievances/${r.grievanceId.toHexString()}`}>{numbers.get(r.grievanceId.toHexString()) ?? "Grievance"}</Link>
                  ) : <div className="c2 t-foot">{ENTITY_LABEL[r.entity] ?? r.entity}</div>}
                </td>
                <td className="c2">{r.field ? FIELD_LABEL[r.field] ?? r.field : ""}</td>
                <td className="max-w-[220px] break-words c2">{r.field ? <span className="line-through decoration-[color:var(--label-3)]">{show(r.oldValue)}</span> : ""}</td>
                <td className="max-w-[260px] break-words">{show(r.newValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="t-sub c2 num">{from}–{to} of {total}</span>
        <span className="flex gap-2">
          {page > 0 ? <Link className="btn btn-gray btn-sm" href={link({ page: String(page - 1) })}>Newer</Link> : null}
          {(page + 1) * PAGE < total ? <Link className="btn btn-gray btn-sm" href={link({ page: String(page + 1) })}>Older</Link> : null}
        </span>
      </div>
    </div>
  );
}
