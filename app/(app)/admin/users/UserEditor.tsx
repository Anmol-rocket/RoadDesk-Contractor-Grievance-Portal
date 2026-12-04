"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/components/client";
import { Spinner } from "@/components/ui";
import { Sheet } from "@/components/controls";

export default function UserEditor({ id, initial, officers, role }: {
  id: string;
  initial: { name: string; designation: string; company: string; alternateId: string };
  officers: { value: string; label: string }[];
  role: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ ...initial, password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/admin/users/${id}`, "PATCH", { ...v, alternateId: v.alternateId || null });
      setOpen(false);
      toast("Changes saved");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = (key: keyof typeof v, label: string, type = "text", placeholder = "") => (
    <div className="row py-0">
      <label htmlFor={`${id}-${key}`} className="w-36 flex-none">{label}</label>
      <input id={`${id}-${key}`} type={type} className="field-flush px-0 text-right" value={v[key]} placeholder={placeholder} onChange={(e) => setV({ ...v, [key]: e.target.value })} autoComplete={type === "password" ? "new-password" : "off"} />
    </div>
  );

  return (
    <>
      <button className="btn btn-plain btn-sm" onClick={() => { setV({ ...initial, password: "" }); setErr(""); setOpen(true); }}>Edit</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Edit user" action={<button className="btn btn-plain font-semibold" onClick={save} disabled={busy}>{busy ? <Spinner size={14} /> : null}Save</button>}>
        <div className="group">
          {input("name", "Name")}
          {role === "contractor" ? input("company", "Company") : input("designation", "Designation")}
          {role !== "contractor" ? (
            <div className="row py-0">
              <label htmlFor={`${id}-alt`} className="w-36 flex-none">Alternate</label>
              <select id={`${id}-alt`} className="field-flush cursor-pointer px-0 text-right text-[color:var(--label-2)]" value={v.alternateId} onChange={(e) => setV({ ...v, alternateId: e.target.value })}>
                <option value="">None</option>
                {officers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          ) : null}
        </div>
        <div>
          <div className="group">{input("password", "New password", "password", "Leave blank to keep")}</div>
          <p className="group-footer">At least 6 characters. The user signs in with it next time.</p>
        </div>
        {err ? <p role="alert" className="t-callout px-4" style={{ color: "var(--red-text)" }}>{err}</p> : null}
      </Sheet>
    </>
  );
}
