import type { Metadata } from "next";
import Link from "next/link";
import { pageUser } from "@/lib/auth";
import { dashboardStats } from "@/lib/stats";
import { Monogram, PageHeader, Section, fmt } from "@/components/ui";
import { IconWarning } from "@/components/icons";
import { AgeingColumns, LevelByCategory } from "./Charts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await pageUser("officer", "admin");
  const s = await dashboardStats(user);

  const tiles: { label: string; value: string; note: string; href?: string; alert?: boolean }[] = [
    { label: "Open", value: String(s.totals.open), note: `${s.totals.all} raised in total`, href: "/grievances?view=open" },
    { label: "Overdue now", value: String(s.totals.overdue), note: s.totals.overdue ? "Past the running deadline" : "Every clock is within its deadline", href: "/grievances?view=overdue", alert: s.totals.overdue > 0 },
    { label: "Breached", value: String(s.totals.breached), note: "Missed the Level 3 deadline", href: "/grievances?view=breached", alert: s.totals.breached > 0 },
    { label: "Average resolution", value: s.avgResolution == null ? "—" : String(s.avgResolution), note: s.avgResolution == null ? "Nothing resolved yet" : `working days, across ${s.resolvedCount} resolved` },
  ];

  return (
    <div className="space-y-9">
      <PageHeader
        title="Dashboard"
        subtitle={`${user.role === "admin" ? "All grievances on the project" : "Grievances you are handling or have handled"}. Updated ${fmt(s.now)}.`}
      />

      <section className="group grid grid-cols-2 lg:grid-cols-4" aria-label="Summary">
        {tiles.map((t, i) => {
          const inner = (
            <>
              <div className="flex items-center gap-1.5 t-sub c2">
                {t.alert ? <IconWarning size={14} style={{ color: "var(--orange)" }} aria-label="Needs attention" /> : null}
                {t.label}
              </div>
              <div className="rounded-type num mt-1 text-[34px] font-semibold leading-[1.1] tracking-[-0.02em]">{t.value}</div>
              <div className="t-foot c2 mt-1">{t.note}</div>
            </>
          );
          const cls = `relative block px-5 py-4 ${i % 2 ? "border-l-[0.5px]" : ""} ${i >= 2 ? "border-t-[0.5px] lg:border-t-0" : ""} ${i === 2 ? "lg:border-l-[0.5px]" : ""} border-[color:var(--separator-strong)]`;
          return t.href ? (
            <Link key={t.label} href={t.href} className={`${cls} press hover:bg-[color:var(--fill-2)]`}>{inner}</Link>
          ) : (
            <div key={t.label} className={cls}>{inner}</div>
          );
        })}
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section title="Open grievances by category" aside={<span className="c2">Stacked by the level they are at</span>}>
          <LevelByCategory rows={s.byLevelCategory} />
        </Section>
        <Section title="Ageing" aside={<span className="c2">Open, by working days since raised</span>}>
          <AgeingColumns buckets={Object.entries(s.ageing).map(([label, value]) => ({ label, value }))} />
        </Section>
      </div>

      <Section
        title="Officers"
        aside={<span className="c2">Breach rate = assignments where the deadline was missed</span>}
        footer="An assignment counts once it ends: resolved, escalated to the next level, or breached at Level 3."
      >
        {s.officers.length === 0 ? (
          <div className="row t-callout c2">No assignments yet.</div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1fr)_90px_minmax(0,220px)_90px] gap-4 px-4 pb-1 pt-3 t-foot c2 sm:grid">
              <span>Officer</span>
              <span className="text-right">Missed</span>
              <span>Breach rate</span>
              <span className="text-right">Holding</span>
            </div>
            {s.officers.map((o) => (
              <div key={o.id} className="row grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_90px_minmax(0,220px)_90px]">
                <span className="flex min-w-0 items-center gap-3">
                  <Monogram name={o.name} size={30} />
                  <span className="truncate t-callout font-medium">{o.name}</span>
                </span>
                <span className="text-right t-sub num c2">{o.missed} of {o.handled}</span>
                <span className="col-span-2 flex items-center gap-3 sm:col-span-1">
                  <span className="relative h-[8px] flex-1 overflow-hidden rounded-full" style={{ background: "var(--fill)" }}>
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${o.breachRate}%`, background: "var(--bar)" }} />
                  </span>
                  <span className="w-[44px] text-right t-sub num font-medium">{o.handled ? `${o.breachRate}%` : "—"}</span>
                </span>
                <span className="hidden text-right t-sub num sm:block">{o.open}</span>
              </div>
            ))}
          </>
        )}
      </Section>
    </div>
  );
}
