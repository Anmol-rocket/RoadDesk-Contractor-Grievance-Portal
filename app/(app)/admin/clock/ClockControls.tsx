"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/client";
import { Spinner } from "@/components/ui";
import { IconArrowUp, IconCheckCircle, IconClock, IconUndo, IconWarning } from "@/components/icons";

interface Sweep { escalated: number; breached: number; closed: number }
interface LogEntry { label: string; at: string; sweep: Sweep | null; error?: string }

const TZ = "Asia/Kolkata";
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

const toIstInput = (ms: number) => new Date(ms + 330 * 60000).toISOString().slice(0, 16);
const fromIstInput = (v: string) => new Date(v + ":00+05:30").toISOString();

function describeOffset(ms: number) {
  if (Math.abs(ms) < 60_000) return "Real time";
  const totalHours = Math.round(Math.abs(ms) / 3_600_000);
  const d = Math.floor(totalHours / 24);
  const h = totalHours % 24;
  const parts = [d ? `${d} day${d === 1 ? "" : "s"}` : "", h ? `${h} hour${h === 1 ? "" : "s"}` : ""].filter(Boolean).join(" ");
  return `${parts || "Under an hour"} ${ms > 0 ? "ahead of" : "behind"} real time`;
}

export default function ClockControls({ initialOffset }: { initialOffset: number }) {
  const router = useRouter();
  const [offset, setOffset] = useState(initialOffset);
  const [tick, setTick] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setTick(Date.now());
    setInput(toIstInput(Date.now() + initialOffset));
    const h = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(h);
  }, [initialOffset]);
  const appNow = (tick ?? 0) + offset;

  async function go(body: Record<string, unknown>, label: string) {
    setBusy(label);
    try {
      const r = await api<{ now: string; sweep: Sweep }>("/api/admin/clock", "POST", body);
      const newOffset = new Date(r.now).getTime() - Date.now();
      setOffset(body.reset ? 0 : newOffset);
      setInput(toIstInput(new Date(r.now).getTime()));
      setLog((l) => [{ label, at: r.now, sweep: r.sweep }, ...l].slice(0, 20));
      router.refresh();
    } catch (e) {
      setLog((l) => [{ label, at: new Date(appNow).toISOString(), sweep: null, error: (e as Error).message }, ...l]);
    } finally {
      setBusy(null);
    }
  }

  async function sweepNow() {
    setBusy("sweep");
    try {
      const r = await api<Sweep>("/api/cron/escalate", "POST");
      setLog((l) => [{ label: "Checked deadlines", at: new Date(appNow).toISOString(), sweep: r }, ...l].slice(0, 20));
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const jumps: [number, string][] = [[60, "1 hour"], [6 * 60, "6 hours"], [24 * 60, "1 day"], [3 * 24 * 60, "3 days"], [7 * 24 * 60, "1 week"], [14 * 24 * 60, "2 weeks"]];
  const shifted = Math.abs(offset) >= 60_000;

  return (
    <div className="space-y-8">
      <section className="group flex flex-col items-center px-6 py-9 text-center">
        <div className="rounded-type num text-[64px] font-semibold leading-none tracking-[-0.03em] sm:text-[80px]" aria-live="off">{tick == null ? "\u00a0" : timeFmt.format(appNow)}</div>
        <div className="t-title3 mt-3 font-medium">{tick == null ? "\u00a0" : dateFmt.format(appNow)}</div>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 t-sub font-medium" style={shifted ? { background: "color-mix(in srgb, var(--orange) 14%, transparent)", color: "var(--orange-text)" } : { background: "var(--fill)", color: "var(--label-2)" }}>
          <IconClock size={14} />
          {describeOffset(offset)}, IST
        </div>
      </section>

      <section>
        <div className="group-header">Jump forward</div>
        <div className="group p-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {jumps.map(([min, label]) => (
              <button key={label} className="btn btn-gray h-[44px] rounded-[12px]" disabled={!!busy} onClick={() => go({ addMinutes: min }, `Forward ${label}`)}>
                {busy === `Forward ${label}` ? <Spinner size={14} /> : null}{`+${label}`}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="group-header">Set an exact time</div>
        <div className="group">
          <div className="row">
            <label htmlFor="clock-input" className="row-label">Date and time (IST)</label>
            <input id="clock-input" type="datetime-local" className="field h-[32px] w-auto" value={input} onChange={(e) => setInput(e.target.value)} />
            <button className="btn btn-primary btn-sm" disabled={!!busy || !input} onClick={() => go({ set: fromIstInput(input) }, "Set time")}>{busy === "Set time" ? <Spinner size={14} /> : null}Set</button>
          </div>
          <button className="row w-full text-left" disabled={!!busy || !shifted} onClick={() => go({ reset: true }, "Back to real time")} style={{ opacity: shifted ? 1 : 0.4 }}>
            <IconUndo size={18} className="c2" />
            <span className="row-label link">Back to real time</span>
            {busy === "Back to real time" ? <Spinner size={14} /> : null}
          </button>
          <button className="row w-full text-left" disabled={!!busy} onClick={sweepNow}>
            <IconCheckCircle size={18} className="c2" />
            <span className="row-label link">Check deadlines now</span>
            {busy === "sweep" ? <Spinner size={14} /> : <span className="t-foot c2">Same as the scheduled job</span>}
          </button>
        </div>
      </section>

      {log.length ? (
        <section>
          <div className="group-header">This session</div>
          <div className="group">
            {log.map((e, i) => (
              <div key={i} className="row items-start">
                <span className="mt-0.5 flex-none" style={{ color: e.error ? "var(--red)" : e.sweep && (e.sweep.escalated || e.sweep.breached) ? "var(--orange)" : "var(--green)" }}>
                  {e.error ? <IconWarning size={18} /> : e.sweep && (e.sweep.escalated || e.sweep.breached) ? <IconArrowUp size={18} /> : <IconCheckCircle size={18} />}
                </span>
                <div className="row-label t-sub">
                  <div className="font-medium">{e.label} <span className="c2 font-normal num">to {shortFmt.format(new Date(e.at))}</span></div>
                  <div className="c2">
                    {e.error ?? (e.sweep ? [
                      e.sweep.escalated ? `${e.sweep.escalated} escalated` : "",
                      e.sweep.breached ? `${e.sweep.breached} breached` : "",
                      e.sweep.closed ? `${e.sweep.closed} closed on their own` : "",
                    ].filter(Boolean).join(", ") || "No deadlines passed" : "")}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
