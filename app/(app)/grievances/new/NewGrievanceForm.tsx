"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/components/client";
import { IconClip, IconLink, IconXmark } from "@/components/icons";
import { Spinner } from "@/components/ui";
import { startNavProgress } from "@/components/NavProgress";

interface Dup { id: string; number: string; subject: string; status: string; createdAt: string; score: number }

const REF_HINT: Record<string, string> = {
  "Payment delay": "Bill number, for example RA-14",
  "RFI or inspection delay": "RFI number, for example RFI/PKG01/0231",
  "Drawing approval delay": "Drawing number and revision",
  "Extension of time": "EOT application number",
};

const MAX = 4 * 1024 * 1024;

export default function NewGrievanceForm({ packages, categories, variantA, duplicateDays }: {
  packages: { id: string; code: string; name: string }[];
  categories: string[];
  variantA: number | null;
  duplicateDays: number;
}) {
  const [packageId, setPackageId] = useState(packages[0]?.id ?? "");
  const [category, setCategory] = useState(categories[0]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dups, setDups] = useState<Dup[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = setTimeout(async () => {
      if (subject.trim().length < 4 || !packageId) return setDups([]);
      try {
        const r = await api<{ duplicates: Dup[] }>(`/api/grievances/duplicates?${new URLSearchParams({ packageId, category, subject })}`);
        setDups(r.duplicates);
      } catch {
        /* the server checks again on submit */
      }
    }, 350);
    return () => clearTimeout(h);
  }, [packageId, category, subject]);

  const amt = Number(amount.replace(/[,\s]/g, ""));
  const amountInvalid = amount.trim() !== "" && (!Number.isFinite(amt) || amt < 0);
  const size = files.reduce((s, f) => s + f.size, 0);
  const ready = packageId && subject.trim() && description.trim() && !amountInvalid && size <= MAX;

  async function submit(extra: Record<string, string>, which: string) {
    if (!ready) return;
    setBusy(which);
    setError("");
    const fd = new FormData();
    Object.entries({ packageId, category, subject, description, amount: amount.replace(/[,\s]/g, ""), reference, ...extra }).forEach(([k, v]) => fd.set(k, v));
    files.forEach((f) => fd.append("files", f));
    try {
      const r = await api<{ id: string; linked: boolean }>("/api/grievances", "POST", fd);
      startNavProgress();
      window.location.href = `/grievances/${r.id}${r.linked ? "?linked=1" : "?created=1"}`;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && Array.isArray(e.data.duplicates)) {
        setDups(e.data.duplicates as Dup[]);
        setError("This looks like a grievance you raised recently. Add to it, or submit as a new grievance.");
      } else setError((e as Error).message);
      setBusy(null);
    }
  }

  if (!packages.length) {
    return <div className="group row t-callout">Your company has no active packages yet. Ask the administrator to add one.</div>;
  }

  return (
    <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); submit({}, "new"); }}>
      <section>
        <div className="group">
          <div className="row py-0">
            <label htmlFor="pkg" className="w-36 flex-none t-body">Package</label>
            <select id="pkg" className="field-flush cursor-pointer px-0 text-right text-[15px] text-[color:var(--label-2)]" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.code}, {p.name}</option>)}
            </select>
          </div>
          <div className="row py-0">
            <label htmlFor="cat" className="w-36 flex-none t-body">Category</label>
            <select id="cat" className="field-flush cursor-pointer px-0 text-right text-[15px] text-[color:var(--label-2)]" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <p className="group-footer">The package and category decide which officers handle it at each level.</p>
      </section>

      <section>
        <div className="group-header">What happened</div>
        <div className="group group-focus">
          <label htmlFor="subject" className="sr-only">Subject</label>
          <input id="subject" className="field-flush" maxLength={200} required placeholder="Subject, for example: RA bill 14 unpaid for 60 days" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <div className="mx-4 h-px bg-[color:var(--separator)]" style={{ transform: "scaleY(.5)" }} />
          <label htmlFor="desc" className="sr-only">Description</label>
          <textarea id="desc" required rows={6} placeholder="What happened, since when, and what you need from the client" value={description} onChange={(e) => setDescription(e.target.value)} className="block w-full resize-y bg-transparent px-4 py-3 text-[15px] leading-[1.47] outline-none placeholder:text-[color:var(--label-3)] focus-visible:shadow-none" />
        </div>
      </section>

      {dups.length ? (
        <section aria-live="polite">
          <div className="group-header">Similar grievance{dups.length > 1 ? "s" : ""} raised in the last {duplicateDays} days</div>
          <div className="group" style={{ boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--orange) 45%, transparent)" }}>
            {dups.map((d) => (
              <div key={d.id} className="row flex-wrap">
                <div className="row-label">
                  <Link href={`/grievances/${d.id}`} target="_blank" className="t-callout font-medium link">{d.subject}</Link>
                  <div className="t-foot c2 num">{d.number}, {d.status.toLowerCase()}, raised {new Date(d.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div>
                </div>
                <button type="button" className="btn btn-tinted btn-sm" disabled={!!busy || !ready} onClick={() => submit({ linkToId: d.id }, d.id)}>
                  {busy === d.id ? null : <IconLink size={14} />}{busy === d.id ? <Spinner size={14} /> : null}Add to this one
                </button>
              </div>
            ))}
          </div>
          <p className="group-footer">Adding puts your details and files on the earlier grievance, so it isn’t handled twice.</p>
        </section>
      ) : null}

      <section>
        <div className="group-header">Money and reference <span className="c2">Optional</span></div>
        <div className="group">
          <div className="row py-0">
            <label htmlFor="amt" className="w-36 flex-none t-body">Amount (₹)</label>
            <input id="amt" inputMode="decimal" className="field-flush px-0 text-right num" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={amountInvalid} />
          </div>
          <div className="row py-0">
            <label htmlFor="ref" className="w-36 flex-none t-body">Reference</label>
            <input id="ref" className="field-flush px-0 text-right" maxLength={100} placeholder={REF_HINT[category] ?? "Letter or record number"} value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
        </div>
        <p className="group-footer" style={amountInvalid ? { color: "var(--red-text)" } : undefined}>
          {amountInvalid
            ? "Enter the amount as a number, for example 3450000."
            : variantA != null && amt > variantA
              ? `Over ₹${variantA.toLocaleString("en-IN")}, so this goes straight to Level 2, the project director.`
              : amt > 0 ? `₹${amt.toLocaleString("en-IN")}` : "The amount at stake, if any. A bill number or RFI number helps the officer find the record."}
        </p>
      </section>

      <section>
        <div className="group-header">Attachments <span className="c2">Optional</span></div>
        <div className="group">
          {files.map((f, i) => (
            <div key={i} className="row">
              <IconClip size={16} className="c2" />
              <span className="row-label truncate t-callout">{f.name}</span>
              <span className="t-foot c2 num">{Math.max(1, Math.round(f.size / 1024))} KB</span>
              <button type="button" className="btn btn-icon" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><IconXmark size={14} /></button>
            </div>
          ))}
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
          <button type="button" className="row w-full text-left t-body link" onClick={() => fileRef.current?.click()}>Add files…</button>
        </div>
        <p className="group-footer" style={size > MAX ? { color: "var(--red-text)" } : undefined}>
          {size > MAX ? "Attachments are over 4 MB in total. Remove some, or attach them later in a comment." : "Bills, letters, photos or drawings. Up to 4 MB in total."}
        </p>
      </section>

      {error ? <p role="alert" className="t-callout px-4" style={{ color: "var(--red-text)" }}>{error}</p> : null}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link href="/grievances" className="btn btn-plain">Cancel</Link>
        {dups.length ? (
          <button type="button" className="btn btn-gray" disabled={!ready || !!busy} onClick={() => submit({ ignoreDuplicates: "true" }, "force")}>
            {busy === "force" ? <Spinner size={14} /> : null}Submit as new anyway
          </button>
        ) : null}
        <button className="btn btn-primary" disabled={!ready || !!busy || dups.length > 0}>{busy === "new" ? <Spinner size={14} /> : null}Submit grievance</button>
      </div>
    </form>
  );
}
