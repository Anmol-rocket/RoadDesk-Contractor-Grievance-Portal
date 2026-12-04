"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/components/client";
import { Spinner } from "@/components/ui";
import { IconClip, IconLock, IconStar, IconXmark } from "@/components/icons";
import type { Role, Status } from "@/lib/types";

interface Mode {
  action: string;
  label: string;
  placeholder: string;
  submit: string;
  footer: string;
  bodyRequired: boolean;
  files: boolean;
  rating?: boolean;
  tone?: "note" | "danger";
}

const DONE: Record<string, string> = {
  acknowledge: "Acknowledged",
  start_review: "Review started",
  request_info: "Request sent. Clock paused",
  resolve: "Grievance resolved",
  comment: "Message sent",
  internal_note: "Internal note added",
  contractor_reply: "Information sent. Clock resumed",
  accept: "Accepted and closed",
  dispute: "Disputed and reopened",
  rate: "Rating saved",
};

export default function ActionPanel(p: {
  id: string;
  role: Role;
  status: Status;
  canAct: boolean;
  reopenCount: number;
  variantC: boolean;
  hasRating: boolean;
  officerName: string;
  windowDays: number;
}) {
  const router = useRouter();
  const officer = p.role !== "contractor";

  const { modes, quick } = useMemo(() => {
    const reply: Mode = { action: "comment", label: "Reply", placeholder: "Write to the contractor", submit: "Send reply", footer: "The contractor sees this and gets a notification.", bodyRequired: true, files: true };
    const ask: Mode = { action: "request_info", label: "Ask for information", placeholder: "What do you need from the contractor?", submit: "Send and pause clock", footer: "Sent to the contractor. The deadline pauses until they reply, then moves forward by the working days that passed.", bodyRequired: true, files: true };
    const resolve: Mode = { action: "resolve", label: "Resolve", placeholder: "Your written reply. This is the resolution the contractor receives.", submit: "Resolve grievance", footer: `The contractor can accept it, or dispute it within ${p.windowDays} working days. With no reply it closes on its own.`, bodyRequired: true, files: true };
    const note: Mode = { action: "internal_note", label: "Internal note", placeholder: "Visible to officers and admins only", submit: "Add note", footer: "Only officers and admins can see internal notes and their files. The contractor is never notified.", bodyRequired: false, files: true, tone: "note" };
    const m: Mode[] = [];
    const q: { action: string; label: string; primary: boolean }[] = [];
    if (officer) {
      if (p.canAct) {
        if (p.status === "Submitted") q.push({ action: "acknowledge", label: "Acknowledge", primary: true });
        if (p.status === "Acknowledged" || p.status === "Reopened") q.push({ action: "start_review", label: "Start review", primary: false });
        if (p.status !== "Closed") m.push(reply);
        if (["Acknowledged", "Under review", "Reopened"].includes(p.status)) m.push(ask, resolve);
      }
      m.push(note);
    } else {
      const comment: Mode = { action: "comment", label: "Comment", placeholder: `Write to ${p.officerName}`, submit: "Send", footer: "The officer handling this sees it and gets a notification.", bodyRequired: true, files: true };
      if (p.status === "Awaiting contractor") {
        m.push({ action: "contractor_reply", label: "Send information", placeholder: "The information the officer asked for", submit: "Send", footer: "Sends your reply and restarts the deadline.", bodyRequired: true, files: true });
      }
      if (p.status === "Resolved") {
        m.push({ action: "accept", label: "Accept", placeholder: "Feedback for the client (optional)", submit: "Accept and close", footer: "Closes the grievance. The rating is optional.", bodyRequired: false, files: false, rating: true });
        if (!(p.variantC && p.reopenCount >= 2)) {
          const second = p.variantC && p.reopenCount === 1;
          m.push({ action: "dispute", label: "Dispute", placeholder: "Why the resolution is not acceptable", submit: "Dispute and reopen", footer: second ? "This is your second dispute, so it goes straight to Level 3 with a 3-working-day deadline. You can’t dispute again after this." : "Reopens the grievance with the officer who resolved it, with a fresh deadline.", bodyRequired: true, files: true, tone: "danger" });
        }
      }
      if (p.status === "Closed" && !p.hasRating) {
        m.push({ action: "rate", label: "Rate", placeholder: "Feedback (optional)", submit: "Save rating", footer: "Optional. Helps the client see how grievances are handled.", bodyRequired: false, files: false, rating: true });
      }
      if (p.status !== "Closed") m.push(comment);
    }
    return { modes: m, quick: q };
  }, [officer, p.canAct, p.status, p.variantC, p.reopenCount, p.hasRating, p.officerName, p.windowDays]);

  const [modeKey, setModeKey] = useState(modes[0]?.action ?? "");
  const mode = modes.find((m) => m.action === modeKey) ?? modes[0];
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  // After a successful action the page refreshes; keep the spinner on that button until it has.
  const [refreshing, startRefresh] = useTransition();
  const [last, setLast] = useState<string | null>(null);
  const working = (a: string) => busy === a || (refreshing && last === a);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  if (!modes.length && !quick.length) return null;

  async function send(action: string, withBody: boolean) {
    setBusy(action);
    setError("");
    const fd = new FormData();
    fd.set("action", action);
    if (withBody) {
      fd.set("body", body);
      if (mode?.rating && rating) fd.set("rating", String(rating));
      for (const f of files) fd.append("files", f);
    }
    try {
      await api(`/api/grievances/${p.id}/actions`, "POST", fd);
      if (withBody) {
        setBody("");
        setFiles([]);
        setRating(0);
      }
      toast(DONE[action] ?? "Saved");
      setLast(action);
      startRefresh(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }


  const totalSize = files.reduce((s, f) => s + f.size, 0);
  const tooBig = totalSize > 4 * 1024 * 1024;
  const canSend = mode && !busy && !refreshing && !tooBig && (!mode.bodyRequired || body.trim().length > 0) && (mode.action !== "internal_note" || body.trim() || files.length) && (mode.action !== "rate" || rating > 0);

  return (
    <section aria-label="Respond">
      <div className="group-header flex flex-wrap items-center justify-between gap-2">
        <span>{officer ? (p.canAct ? "Respond" : "Add a note") : "Respond"}</span>
        {quick.length ? (
          <span className="flex gap-2">
            {quick.map((q) => (
              <button key={q.action} type="button" className={`btn btn-sm ${q.primary ? "btn-primary" : "btn-gray"}`} disabled={!!busy || refreshing} onClick={() => send(q.action, false)}>
                {working(q.action) ? <Spinner size={14} /> : null}{q.label}
              </button>
            ))}
          </span>
        ) : null}
      </div>
      {mode ? (
        <div className="group group-focus" style={mode.tone === "note" ? { background: "var(--note)", boxShadow: "inset 0 0 0 1px var(--note-edge)" } : undefined}>
          {modes.length > 1 ? (
            <div className="overflow-x-auto px-3 pt-3">
              <div className="seg" role="group" aria-label="Response type">
                {modes.map((m) => (
                  <button key={m.action} type="button" aria-pressed={m.action === mode.action} onClick={() => { setModeKey(m.action); setError(""); }}>
                    {m.tone === "note" ? <IconLock size={12} /> : null}
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {mode.rating ? (
            <div className="flex items-center gap-1 px-4 pt-4" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} of 5`} className="p-0.5" style={{ color: n <= rating ? "var(--orange)" : "var(--label-4)" }} onClick={() => setRating(n === rating ? 0 : n)}>
                  <IconStar size={26} filled={n <= rating} strokeWidth={1.4} />
                </button>
              ))}
              <span className="t-sub c2 ml-2">{rating ? ["", "Poor", "Fair", "Good", "Very good", "Excellent"][rating] : "How was this handled?"}</span>
            </div>
          ) : null}
          <label className="sr-only" htmlFor="composer">{mode.label}</label>
          <textarea
            id="composer"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={mode.placeholder}
            rows={4}
            className="block w-full resize-y bg-transparent px-4 py-3 text-[15px] leading-[1.47] outline-none placeholder:text-[color:var(--label-3)] focus-visible:shadow-none"
          />
          {files.length ? (
            <div className="flex flex-wrap gap-2 px-4 pb-2">
              {files.map((f, i) => (
                <span key={i} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[color:var(--fill)] py-1 pl-3 pr-1.5 t-foot">
                  <span className="truncate">{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} className="rounded-full p-0.5 hover:bg-[color:var(--fill-hover)]" onClick={() => setFiles(files.filter((_, j) => j !== i))}><IconXmark size={11} /></button>
                </span>
              ))}
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3 border-t-[0.5px] border-[color:var(--separator)] px-3 py-2.5">
            <div className="flex items-center gap-2">
              {mode.files ? (
                <>
                  <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
                  <button type="button" className="btn btn-icon" aria-label="Attach files" title="Attach files" onClick={() => fileRef.current?.click()}><IconClip size={18} /></button>
                  {tooBig ? <span className="t-foot" style={{ color: "var(--red-text)" }}>Files are over 4 MB in total</span> : null}
                </>
              ) : null}
            </div>
            <button type="button" className={`btn ${mode.tone === "danger" ? "btn-destructive-filled" : "btn-primary"}`} disabled={!canSend} onClick={() => send(mode.action, true)}>
              {working(mode.action) ? <Spinner size={14} /> : null}{mode.submit}
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p role="alert" className="group-footer" style={{ color: "var(--red-text)" }}>{error}</p> : mode ? <p className="group-footer">{officer && !p.canAct ? `${p.officerName} is handling this now. ` : ""}{mode.footer}</p> : null}
    </section>
  );
}
