import type { Metadata } from "next";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { CATEGORIES } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import NewGrievanceForm from "./NewGrievanceForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Raise a grievance" };

export default async function NewGrievancePage() {
  const user = await pageUser("contractor");
  const { packages } = await cols();
  const pkgs = await packages.find({ company: user.company ?? "", active: true }).sort({ code: 1 }).toArray();
  const cfg = await getConfig();
  return (
    <div className="max-w-[720px]">
      <PageHeader
        back={{ href: "/grievances", label: "Grievances" }}
        title="Raise a grievance"
        subtitle={`The package engineer must acknowledge it within ${cfg.sla.l1Ack} working days and resolve it within ${cfg.sla.l1Resolve}. If a deadline is missed, it moves up a level on its own.`}
      />
      <NewGrievanceForm
        packages={pkgs.map((p) => ({ id: p._id.toHexString(), code: p.code, name: p.name }))}
        categories={[...CATEGORIES]}
        variantA={cfg.variants.A ? cfg.amountThreshold : null}
        duplicateDays={cfg.duplicateWindowDays}
      />
    </div>
  );
}
