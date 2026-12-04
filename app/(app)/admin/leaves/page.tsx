import type { Metadata } from "next";
import Link from "next/link";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { now } from "@/lib/clock";
import { istDateKey } from "@/lib/workcal";
import { Empty, Monogram, PageHeader, Section } from "@/components/ui";
import { ConfirmButton, SheetForm } from "@/components/controls";
import { IconLeave, IconPlus, IconTrash, IconWarning } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Officer leave" };

const day = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function LeavesPage() {
  await pageUser("admin");
  const { leaves, users } = await cols();
  const [list, officers, cfg, t] = await Promise.all([
    leaves.find().sort({ from: -1 }).toArray(),
    users.find({ role: { $in: ["officer", "admin"] }, active: true }).sort({ name: 1 }).toArray(),
    getConfig(),
    now(),
  ]);
  const today = istDateKey(t);
  const name = (id: unknown) => officers.find((o) => String(o._id) === String(id))?.name ?? "—";
  const opts = officers.map((o) => ({ value: o._id.toHexString(), label: o.name }));
  const groups = [
    { title: "On leave today", items: list.filter((l) => l.from <= today && l.to >= today) },
    { title: "Coming up", items: list.filter((l) => l.from > today).reverse() },
    { title: "Past", items: list.filter((l) => l.to < today) },
  ].filter((g) => g.items.length);

  return (
    <div className="max-w-[760px] space-y-8">
      <PageHeader title="Officer leave" subtitle="A grievance that arrives or escalates while its officer is on leave goes to the named alternate. Its history shows both names.">
        <SheetForm
          trigger={<><IconPlus size={16} />Record leave</>}
          title="Record leave"
          submitLabel="Save"
          url="/api/admin/leaves"
          sections={[
            { fields: [
              { name: "officerId", label: "Officer", type: "select", required: true, options: opts },
              { name: "alternateId", label: "Alternate", type: "select", required: true, options: opts },
            ] },
            { title: "Dates", footer: "Both dates are included.", fields: [
              { name: "from", label: "From", type: "date", required: true },
              { name: "to", label: "To", type: "date", required: true },
              { name: "reason", label: "Reason", placeholder: "Optional" },
            ] },
          ]}
        />
      </PageHeader>

      {!cfg.variants.D ? (
        <div className="flex items-start gap-3 rounded-[12px] px-4 py-3 t-callout" style={{ background: "color-mix(in srgb, var(--orange) 12%, var(--surface))" }}>
          <IconWarning size={18} style={{ color: "var(--orange)" }} className="mt-px flex-none" />
          <span>Variant D is off, so leave is recorded but grievances still go to the routed officer. <Link href="/admin/settings" className="link">Turn it on in Settings</Link>.</span>
        </div>
      ) : null}

      {groups.length === 0 ? (
        <div className="group"><Empty icon={<IconLeave size={40} strokeWidth={1.3} />} title="No leave recorded">Record leave ahead of time so grievances reach someone who can act on them.</Empty></div>
      ) : (
        groups.map((g) => (
          <Section key={g.title} title={g.title}>
            {g.items.map((l) => (
              <div key={l._id.toHexString()} className="row" style={{ ["--inset" as string]: "60px", opacity: g.title === "Past" ? 0.55 : 1 }}>
                <Monogram name={name(l.officerId)} size={32} />
                <div className="row-label">
                  <div className="t-callout"><span className="font-medium">{name(l.officerId)}</span><span className="c2"> covered by </span><span className="font-medium">{name(l.alternateId)}</span></div>
                  <div className="t-foot c2 num">{day(l.from)} to {day(l.to)}{l.reason ? `. ${l.reason}` : ""}</div>
                </div>
                <ConfirmButton
                  url={`/api/admin/leaves?id=${l._id.toHexString()}`}
                  method="DELETE"
                  label={<IconTrash size={16} />}
                  ariaLabel="Remove leave"
                  className="btn btn-icon"
                  title="Remove this leave?"
                  message="Grievances already assigned stay with whoever has them."
                  confirmLabel="Remove"
                />
              </div>
            ))}
          </Section>
        ))
      )}
    </div>
  );
}
