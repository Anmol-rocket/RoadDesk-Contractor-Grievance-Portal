import type { Metadata } from "next";
import Link from "next/link";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { CATEGORIES } from "@/lib/types";
import { PageHeader, Section } from "@/components/ui";
import { ApiSwitch, SheetForm } from "@/components/controls";
import { IconBox, IconPlus } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Packages" };

export default async function PackagesPage() {
  await pageUser("admin");
  const { packages, users, routing, grievances } = await cols();
  const [list, companies, routes, counts] = await Promise.all([
    packages.find().sort({ code: 1 }).toArray(),
    users.distinct("company", { role: "contractor" }),
    routing.find({}, { projection: { packageId: 1 } }).toArray(),
    grievances.aggregate<{ _id: unknown; n: number }>([{ $group: { _id: "$packageId", n: { $sum: 1 } } }]).toArray(),
  ]);
  const routed = (id: string) => routes.filter((r) => r.packageId.toHexString() === id).length;
  const raised = (id: string) => counts.find((c) => String(c._id) === id)?.n ?? 0;

  return (
    <div className="max-w-[860px] space-y-8">
      <PageHeader title="Packages" subtitle="Each package belongs to one contractor company. Set up its routing before contractors can raise grievances on it.">
        <SheetForm
          trigger={<><IconPlus size={16} />Add package</>}
          title="New package"
          submitLabel="Add"
          url="/api/admin/packages"
          sections={[{ footer: "Next, open Routing and choose an officer for each level.", fields: [
            { name: "code", label: "Code", required: true, placeholder: "PKG-03" },
            { name: "name", label: "Name", required: true, placeholder: "NH-48 Km 88–130" },
            { name: "company", label: "Contractor", type: "select", required: true, options: (companies.filter(Boolean) as string[]).map((c) => ({ value: c, label: c })) },
          ] }]}
        />
      </PageHeader>
      <Section footer="A package that is switched off no longer appears to contractors. Its grievances stay as they are.">
        {list.map((p) => {
          const id = p._id.toHexString();
          const r = routed(id);
          return (
            <div key={id} className="row" style={{ ["--inset" as string]: "60px" }}>
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[8px]" style={{ background: "var(--tint-soft)", color: "var(--tint)" }}><IconBox size={18} /></span>
              <div className="row-label">
                <div className="t-callout font-medium">{p.code} <span className="font-normal">{p.name}</span></div>
                <div className="t-foot c2">
                  {p.company}. {raised(id)} grievance{raised(id) === 1 ? "" : "s"}.{" "}
                  {r < CATEGORIES.length ? <Link href="/admin/routing" style={{ color: "var(--orange-text)" }}>Routing set for {r} of {CATEGORIES.length} categories</Link> : "Routing complete"}
                </div>
              </div>
              <ApiSwitch url={`/api/admin/packages/${id}`} field="active" value={p.active} label={`${p.code} active`} />
            </div>
          );
        })}
      </Section>
    </div>
  );
}
