import type { Metadata } from "next";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { CATEGORIES } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { SheetForm } from "@/components/controls";
import RoutingTable from "./RoutingTable";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Routing" };

export default async function RoutingPage() {
  await pageUser("admin");
  const { routing, packages, users } = await cols();
  const [rows, pkgs, officers] = await Promise.all([
    routing.find().toArray(),
    packages.find({ active: true }).sort({ code: 1 }).toArray(),
    users.find({ role: { $in: ["officer", "admin"] }, active: true }).sort({ name: 1 }).toArray(),
  ]);
  const opts = officers.map((o) => ({ value: o._id.toHexString(), label: o.name, detail: o.designation ?? "" }));

  return (
    <div className="space-y-9">
      <PageHeader title="Routing" subtitle="The package and category of a grievance decide its officer at each level. Changes apply to new grievances only. Existing grievances keep the officers they were routed to.">
        <SheetForm
          trigger="Set for a whole package"
          triggerClass="btn btn-gray"
          title="Set routing for every category"
          submitLabel="Apply"
          url="/api/admin/routing"
          method="PUT"
          extra={{ category: "*" }}
          sections={[
            { fields: [{ name: "packageId", label: "Package", type: "select", required: true, options: pkgs.map((p) => ({ value: p._id.toHexString(), label: `${p.code}, ${p.name}` })) }] },
            { title: "Officers", footer: "Overwrites all seven categories of this package.", fields: [
              { name: "level1", label: "Level 1", type: "select", required: true, options: opts },
              { name: "level2", label: "Level 2", type: "select", required: true, options: opts },
              { name: "level3", label: "Level 3", type: "select", required: true, options: opts },
            ] },
          ]}
        />
      </PageHeader>
      {pkgs.map((p) => (
        <RoutingTable
          key={p._id.toHexString()}
          packageId={p._id.toHexString()}
          title={`${p.code}, ${p.name}`}
          company={p.company}
          officers={opts}
          rows={CATEGORIES.map((c) => {
            const r = rows.find((x) => x.packageId.equals(p._id) && x.category === c);
            return { category: c, level1: r?.level1.toHexString() ?? "", level2: r?.level2.toHexString() ?? "", level3: r?.level3.toHexString() ?? "" };
          })}
        />
      ))}
    </div>
  );
}
