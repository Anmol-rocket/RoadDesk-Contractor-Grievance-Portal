"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/components/client";
import { Stepper, Switch } from "@/components/controls";
import { IconCheck } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import type { Config } from "@/lib/types";

const VARIANTS: { key: keyof Config["variants"]; title: string; text: string }[] = [
  { key: "A", title: "High-value grievances start at Level 2", text: "Variant A. A grievance with an amount over the threshold skips the package engineer and goes to the project director." },
  { key: "B", title: "Count deadlines in working hours", text: "Variant B. Deadlines count working hours, 09:30 to 18:00 IST, instead of whole working days. One working day is 8.5 hours. Applies to grievances raised after the change." },
  { key: "C", title: "Allow one reopen only", text: "Variant C. A contractor can reopen a grievance once. A second dispute goes straight to Level 3 with its own deadline, and there is no third." },
  { key: "D", title: "Route around officers on leave", text: "Variant D. A grievance that arrives or escalates while its officer is on leave goes to their alternate." },
];

type Status = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; msg: string };

export default function SettingsForm({ initial }: { initial: Config }) {
  const [c, setC] = useState<Config>(initial);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const lastSaved = useRef(JSON.stringify(initial));
  const [threshold, setThreshold] = useState(initial.amountThreshold.toLocaleString("en-IN"));

  useEffect(() => {
    const json = JSON.stringify(c);
    if (json === lastSaved.current) return;
    setStatus({ kind: "saving" });
    const h = setTimeout(async () => {
      try {
        await api<Config>("/api/admin/settings", "PUT", c);
        lastSaved.current = json;
        setStatus({ kind: "saved" });
      } catch (e) {
        setStatus({ kind: "error", msg: (e as Error).message });
      }
    }, 500);
    return () => clearTimeout(h);
  }, [c]);

  const sla = (k: keyof Config["sla"], label: string, sub: string) => (
    <div className="row">
      <div className="row-label">
        <div>{label}</div>
        <div className="t-foot c2">{sub}</div>
      </div>
      <Stepper value={c.sla[k]} label={label} max={60} onChange={(v) => setC({ ...c, sla: { ...c.sla, [k]: v } })} />
    </div>
  );
  const top = (k: "autoCloseDays" | "reopenWindowDays" | "duplicateWindowDays", label: string, sub: string, max = 90) => (
    <div className="row">
      <div className="row-label">
        <div>{label}</div>
        <div className="t-foot c2">{sub}</div>
      </div>
      <Stepper value={c[k]} label={label} max={max} onChange={(v) => setC({ ...c, [k]: v })} />
    </div>
  );

  return (
    <div className="space-y-8">
      <PageHeader title="Settings" subtitle="Changes save as you make them and apply to grievances raised or acted on afterwards.">
        <span className="t-sub c2 inline-flex min-w-[80px] items-center justify-end gap-1" aria-live="polite">
          {status.kind === "saving" ? "Saving…" : status.kind === "saved" ? <><IconCheck size={13} style={{ color: "var(--green)" }} />Saved</> : null}
        </span>
      </PageHeader>
      {status.kind === "error" ? <p role="alert" className="t-callout -mt-4 px-4" style={{ color: "var(--red-text)" }}>{status.msg}</p> : null}

      <section>
        <div className="group-header">Assignment variant</div>
        <div className="group">
          {VARIANTS.map((v) => (
            <div key={v.key} className="row items-start py-3">
              <div className="row-label">
                <div className="font-medium">{v.title}</div>
                <div className="t-sub c2 mt-0.5 max-w-[52ch]">{v.text}</div>
              </div>
              <Switch checked={c.variants[v.key]} label={v.title} onChange={(on) => setC({ ...c, variants: { ...c.variants, [v.key]: on } })} />
            </div>
          ))}
          <div className="row py-0" style={{ opacity: c.variants.A ? 1 : 0.5 }}>
            <label htmlFor="thr" className="row-label">Level 2 threshold</label>
            <span className="c2">₹</span>
            <input
              id="thr"
              inputMode="numeric"
              disabled={!c.variants.A}
              className="field-flush w-[140px] px-0 text-right num"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              onBlur={() => {
                const n = Number(threshold.replace(/[,\s]/g, ""));
                if (Number.isFinite(n) && n >= 0) {
                  if (n !== c.amountThreshold) setC({ ...c, amountThreshold: n });
                  setThreshold(n.toLocaleString("en-IN"));
                } else setThreshold(c.amountThreshold.toLocaleString("en-IN"));
              }}
            />
          </div>
        </div>
        <p className="group-footer">Turn on the variant you have been assigned. ₹25,00,000 is ₹25 lakh.</p>
      </section>

      <section>
        <div className="group-header">Deadlines</div>
        <div className="group">
          {sla("l1Ack", "Level 1 acknowledges within", "Package engineer, working days")}
          {sla("l1Resolve", "Level 1 resolves within", "Counted from submission, working days")}
          {sla("l2", "Level 2 resolves within", "Project director, working days")}
          {sla("l3", "Level 3 resolves within", "Chief engineer, working days. Missing this marks it breached")}
          {sla("reopenL3", "Second dispute at Level 3", "Variant C only, working days")}
        </div>
        <p className="group-footer">Working days skip Sundays, the 2nd and 4th Saturdays and the holiday list. Grievances raised after 18:00 IST count from the next working day.</p>
      </section>

      <section>
        <div className="group-header">After resolution</div>
        <div className="group">
          {top("reopenWindowDays", "Contractor can dispute for", "Working days after resolution", 60)}
          {top("autoCloseDays", "Closes on its own after", "Working days with no reply", 60)}
          {top("duplicateWindowDays", "Check for duplicates over", "Calendar days", 180)}
        </div>
      </section>
    </div>
  );
}
