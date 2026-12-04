import type { Metadata } from "next";
import Link from "next/link";
import type { Filter } from "mongodb";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { now } from "@/lib/clock";
import { OPEN_STATUSES, visibilityFilter } from "@/lib/grievances";
import { grievanceRing } from "@/lib/view";
import { CATEGORIES, STATUSES, type GrievanceDoc } from "@/lib/types";
import { BreachedTag, DeadlineRing, Empty, LevelSteps, PageHeader, StatusLabel, fmt } from "@/components/ui";
import { IconDownload, IconPlus, IconTray } from "@/components/icons";
import FilterBar from "./FilterBar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Grievances" };

type SP = Promise<Record<string, string | undefined>>;
const LIMIT = 300;

export default async function GrievanceList({ searchParams }: { searchParams: SP }) {
  const user = await pageUser();
  const sp = await searchParams;
  const { grievances, packages } = await cols();
  const t = await now();
  const isOfficer = user.role === "officer";

  const base = visibilityFilter(user);
  const views: { key: string; label: string; filter: Filter<GrievanceDoc> }[] = [
    ...(isOfficer ? [{ key: "mine", label: "With me", filter: { currentOfficerId: user._id, status: { $in: OPEN_STATUSES } } }] : []),
    { key: "open", label: "Open", filter: { status: { $in: OPEN_STATUSES } } },
    { key: "overdue", label: "Overdue", filter: { nextDueAt: { $ne: null, $lt: t } } },
    { key: "breached", label: "Breached", filter: { breached: true } },
    { key: "all", label: "All", filter: {} },
  ];
  const view = views.find((v) => v.key === sp.view) ?? views[0];

  const and: Filter<GrievanceDoc>[] = [base, view.filter];
  if (sp.status && STATUSES.includes(sp.status as never)) and.push({ status: sp.status as GrievanceDoc["status"] });
  if (sp.category && CATEGORIES.includes(sp.category as never)) and.push({ category: sp.category as GrievanceDoc["category"] });
  if (sp.level && ["1", "2", "3"].includes(sp.level)) and.push({ level: Number(sp.level) as 1 | 2 | 3 });
  if (sp.pkg) and.push({ packageCode: sp.pkg });
  if (sp.q?.trim()) {
    const rx = new RegExp(sp.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    and.push({ $or: [{ number: rx }, { subject: rx }, { reference: rx }, { company: rx }, { currentOfficerName: rx }] });
  }

  const [list, total, counts, pkgs] = await Promise.all([
    grievances.find({ $and: and }).sort({ createdAt: -1 }).limit(LIMIT).toArray(),
    grievances.countDocuments({ $and: and }),
    Promise.all(views.map((v) => grievances.countDocuments({ $and: [base, v.filter] }))),
    packages.find(user.role === "contractor" ? { company: user.company ?? "" } : {}).sort({ code: 1 }).toArray(),
  ]);

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "?";
  };
  const filtered = Boolean(sp.status || sp.category || sp.level || sp.pkg || sp.q);
  const staff = user.role !== "contractor";

  return (
    <div>
      <PageHeader
        title={isOfficer ? "My grievances" : "Grievances"}
        subtitle={user.role === "contractor" ? `Raised by ${user.company}` : isOfficer ? "Grievances you are handling now, or have handled at any level" : "Every grievance across all packages"}
      >
        <a href="/api/export/register" className="btn btn-gray"><IconDownload size={16} />Export to Excel</a>
        {user.role === "contractor" ? <Link href="/grievances/new" className="btn btn-primary"><IconPlus size={16} />Raise a grievance</Link> : null}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="seg max-w-full overflow-x-auto" aria-label="View">
          {views.map((v, i) => (
            <Link key={v.key} href={qs({ view: v.key })} aria-current={v.key === view.key ? "page" : undefined}>
              {v.label}
              <span className="count num">{counts[i]}</span>
            </Link>
          ))}
        </nav>
        <FilterBar
          initial={{ q: sp.q ?? "", status: sp.status ?? "", category: sp.category ?? "", level: sp.level ?? "", pkg: sp.pkg ?? "" }}
          packages={pkgs.map((p) => p.code)}
          statuses={[...STATUSES]}
          categories={[...CATEGORIES]}
        />
      </div>

      <div className="group">
        {list.length === 0 ? (
          <Empty icon={<IconTray size={40} strokeWidth={1.3} />} title={filtered ? "No matches" : view.key === "overdue" ? "Nothing overdue" : view.key === "breached" ? "No breaches" : "No grievances yet"}>
            {filtered
              ? "Try a different search, or clear the filters."
              : user.role === "contractor" && view.key !== "overdue" && view.key !== "breached"
                ? "When your company raises a grievance, it appears here with its deadline."
                : "Grievances appear here as they arrive."}
          </Empty>
        ) : (
          <ul>
            <li className="hidden px-4 pb-2 pt-3 text-[12px] text-[color:var(--label-2)] lg:grid lg:grid-cols-[28px_minmax(0,1fr)_200px_170px_140px] lg:gap-4">
              <span />
              <span>Grievance</span>
              <span>Status</span>
              <span>With</span>
              <span className="text-right">Deadline</span>
            </li>
            {list.map((g) => {
              const ring = grievanceRing(g, t);
              const id = g._id.toHexString();
              return (
                <li key={id} className="row-sep relative">
                  <Link
                    href={`/grievances/${id}`}
                    className="press grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-[color:var(--fill-2)] lg:grid-cols-[28px_minmax(0,1fr)_200px_170px_140px]"
                  >
                    <DeadlineRing ring={ring} size={26} />
                    <span className="min-w-0">
                      <span className="block t-headline line-clamp-2 lg:truncate">{g.subject}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 t-sub c2">
                        <span className="num">{g.number}</span>
                        <span>{g.category}</span>
                        <span className="hidden sm:inline">{g.packageCode}</span>
                        {staff ? <span className="hidden truncate sm:inline">{g.company}</span> : null}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 t-sub lg:hidden">
                        <StatusLabel status={g.status} />
                        {g.breached ? <BreachedTag /> : null}
                        <span className="c2">{g.currentOfficerName}</span>
                      </span>
                    </span>
                    <span className="hidden flex-wrap items-center gap-x-2 gap-y-1 t-sub lg:flex">
                      <StatusLabel status={g.status} />
                      {g.breached ? <BreachedTag /> : null}
                    </span>
                    <span className="hidden min-w-0 t-sub lg:block">
                      <span className="block truncate">{g.currentOfficerName}</span>
                      <span className="c2"><LevelSteps level={g.level} /></span>
                    </span>
                    <span className="text-right t-sub">
                      <span className="block font-medium num" style={{ color: ring.state === "overdue" || ring.state === "breached" ? "var(--red-text)" : ring.state === "soon" ? "var(--orange-text)" : undefined }}>
                        {ring.short}
                      </span>
                      <span className="c2 num">{g.nextDueAt ? fmt(g.nextDueAt, { year: false }) : g.status === "Closed" ? fmt(g.closedAt, { year: false }) : g.resolvedAt ? fmt(g.resolvedAt, { year: false }) : "—"}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {total > LIMIT ? <p className="group-footer">Showing the newest {LIMIT} of {total}. Narrow the list with search or filters.</p> : null}
    </div>
  );
}
