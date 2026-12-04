import type { Metadata } from "next";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import type { UserDoc } from "@/lib/types";
import { Monogram, PageHeader, Section } from "@/components/ui";
import { ApiSwitch, SheetForm } from "@/components/controls";
import { IconPlus } from "@/components/icons";
import UserEditor from "./UserEditor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const me = await pageUser("admin");
  const { users } = await cols();
  const list = (await users.find({}, { projection: { passwordHash: 0 } }).sort({ name: 1 }).toArray()) as Omit<UserDoc, "passwordHash">[];
  const officers = list.filter((u) => u.role !== "contractor" && u.active);
  const nameOf = (id: unknown) => list.find((u) => String(u._id) === String(id))?.name ?? "—";
  const officerOptions = officers.map((o) => ({ value: o._id.toHexString(), label: o.name }));
  const companies = [...new Set(list.filter((u) => u.role === "contractor").map((u) => u.company ?? ""))].sort();

  const row = (u: Omit<UserDoc, "passwordHash">) => (
    <div key={u._id.toHexString()} className="row" style={{ ["--inset" as string]: "60px", opacity: u.active ? 1 : 0.55 }}>
      <Monogram name={u.name} size={32} />
      <div className="row-label">
        <div className="t-callout font-medium">{u.name}{u._id.equals(me._id) ? <span className="c2 font-normal"> (you)</span> : null}</div>
        <div className="t-foot c2 truncate">
          {u.email}
          {u.role !== "contractor" && u.designation ? `, ${u.designation}` : ""}
        </div>
        {u.role === "officer" && u.alternateId ? <div className="t-foot c2">Alternate on leave: {nameOf(u.alternateId)}</div> : null}
      </div>
      <UserEditor
        id={u._id.toHexString()}
        initial={{ name: u.name, designation: u.designation ?? "", company: u.company ?? "", alternateId: u.alternateId?.toHexString() ?? "" }}
        officers={officerOptions.filter((o) => o.value !== u._id.toHexString())}
        role={u.role}
      />
      {u._id.equals(me._id) ? <span className="w-[42px]" /> : <ApiSwitch url={`/api/admin/users/${u._id.toHexString()}`} field="active" value={u.active} label={`${u.name} can sign in`} />}
    </div>
  );

  return (
    <div className="max-w-[860px] space-y-8">
      <PageHeader title="Users" subtitle="Contractors see only their own company’s grievances. Officers see grievances they have been assigned at any level. Switch a user off to stop them signing in.">
        <SheetForm
          trigger={<><IconPlus size={16} />Add user</>}
          title="New user"
          submitLabel="Add"
          url="/api/admin/users"
          sections={[
            { fields: [
              { name: "name", label: "Name", required: true, placeholder: "Full name" },
              { name: "email", label: "Email", type: "email", required: true, placeholder: "name@example.com" },
              { name: "password", label: "Password", type: "password", required: true, placeholder: "At least 6 characters" },
            ] },
            { title: "Role", footer: "Company is for contractors. Designation and alternate are for officers.", fields: [
              { name: "role", label: "Role", type: "select", required: true, options: [{ value: "officer", label: "Officer" }, { value: "contractor", label: "Contractor" }, { value: "admin", label: "Admin" }] },
              { name: "company", label: "Company", placeholder: companies[0] ?? "Company name" },
              { name: "designation", label: "Designation", placeholder: "Package Engineer" },
              { name: "alternateId", label: "Alternate", type: "select", options: officerOptions },
            ] },
          ]}
        />
      </PageHeader>

      <Section title="Administrators">{list.filter((u) => u.role === "admin").map(row)}</Section>
      <Section title="Officers" footer="The alternate takes new and escalated grievances while the officer is on leave (Variant D).">{list.filter((u) => u.role === "officer").map(row)}</Section>
      {companies.map((c) => (
        <Section key={c} title={c} aside={<span className="c2">Contractor</span>}>{list.filter((u) => u.role === "contractor" && u.company === c).map(row)}</Section>
      ))}
    </div>
  );
}
