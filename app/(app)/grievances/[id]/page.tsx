import type { Metadata } from "next";
import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { pageUser } from "@/lib/auth";
import { now } from "@/lib/clock";
import { getConfig } from "@/lib/config";
import { isCurrentOfficer, listAttachments, listHistory, listMessages, loadVisible, sweepOne } from "@/lib/grievances";
import { activeDeadlineKind } from "@/lib/sla";
import { grievanceRing } from "@/lib/view";
import { humanSpan } from "@/lib/ring";
import { formatPaused } from "@/lib/workcal";
import type { AuditDoc, Role } from "@/lib/types";
import { FIELD_LABEL } from "@/lib/labels";
import { BreachedTag, DeadlineRing, KV, LevelSteps, Monogram, PageHeader, Section, StatusLabel, fmt, rupees } from "@/components/ui";
import { IconClip, IconDoc, IconLock, IconPause, IconWarning, IconCheckCircle } from "@/components/icons";
import ActionPanel from "./ActionPanel";
import History, { type HistoryEvent } from "./History";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return { title: `Grievance ${(await params).id.slice(-6)}` };
}

const KIND_LABEL: Record<string, string> = {
  comment: "Reply",
  info_request: "Asked for information",
  contractor_reply: "Sent information",
  internal_note: "Internal note",
  resolution: "Resolution",
  dispute: "Disputed the resolution",
  acceptance: "Accepted the resolution",
  linked_submission: "Linked a new submission",
};
const ROLE_LABEL: Record<Role, string> = { contractor: "Contractor", officer: "Officer", admin: "Admin" };

const ACTION_LABEL: Record<string, string> = {
  created: "submitted the grievance",
  acknowledged: "acknowledged it",
  under_review: "started the review",
  info_requested: "asked the contractor for information. The clock paused.",
  contractor_replied: "replied with information. The clock resumed.",
  resolved: "resolved it",
  closed_by_contractor: "accepted the resolution and closed it",
  auto_closed: "closed it automatically after no reply",
  reopened: "disputed the resolution and reopened it",
  reopened_second_dispute_to_level3: "disputed it a second time. It went straight to Level 3.",
  escalated_to_level_2: "escalated it to Level 2 after a missed deadline",
  escalated_to_level_3: "escalated it to Level 3 after a missed deadline",
  breached: "marked it as breached after the Level 3 deadline passed",
  comment: "replied",
  internal_note: "added an internal note",
  linked_submission: "linked a new submission",
  rated: "rated the handling",
};
function showVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "none";
  if (v instanceof Date) return fmt(v);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmt(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}

function groupHistory(rows: AuditDoc[]): HistoryEvent[] {
  const out: HistoryEvent[] = [];
  for (const r of rows) {
    const key = `${r.at.getTime()}|${r.action}|${r.actorName}`;
    let ev = out[out.length - 1];
    if (!ev || ev.key !== key) {
      ev = { key, at: r.at.toISOString(), who: r.actorName, system: r.actorRole === "system", internal: r.internal, title: ACTION_LABEL[r.action] ?? r.action, changes: [], note: null };
      out.push(ev);
    }
    if (r.field && r.action !== "created") ev.changes.push({ field: FIELD_LABEL[r.field] ?? r.field, from: showVal(r.oldValue), to: showVal(r.newValue) });
    else if (!r.field && typeof r.newValue === "string" && r.newValue !== r.action) ev.note = r.newValue;
  }
  return out.reverse();
}

export default async function GrievancePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await pageUser();
  const { id } = await params;
  const sp = await searchParams;
  if (!ObjectId.isValid(id)) notFound();
  const _id = new ObjectId(id);
  try {
    await loadVisible(user, _id);
  } catch {
    notFound();
  }
  await sweepOne(_id);
  const g = await loadVisible(user, _id);
  const [messages, attachments, history, cfg, t] = await Promise.all([listMessages(user, g), listAttachments(user, g), listHistory(user, g), getConfig(), now()]);
  const ring = grievanceRing(g, t);
  const kind = activeDeadlineKind(g);
  const staff = user.role !== "contractor";
  const files = new Map(attachments.map((a) => [a._id.toHexString(), a]));
  const msgFileIds = new Set(messages.flatMap((m) => m.attachmentIds.map((x) => x.toHexString())));
  const topFiles = attachments.filter((a) => !msgFileIds.has(a._id.toHexString()));
  const moved = g.resolve.dueAt.getTime() !== g.resolve.originalDueAt.getTime();
  const totalPaused = g.pauses.reduce((s, p) => s + (p.amount ?? 0), 0);
  const left = g.nextDueAt ? g.nextDueAt.getTime() - t.getTime() : null;
  const bigNumber = left == null ? null : humanSpan(left).split(" ");

  const banner = sp.created ? (
    <Banner tone="green" icon={<IconCheckCircle size={18} />}>Submitted as {g.number}. {g.currentOfficerName} has been notified.</Banner>
  ) : sp.linked ? (
    <Banner tone="green" icon={<IconCheckCircle size={18} />}>Your submission was added to {g.number} instead of opening a new grievance.</Banner>
  ) : g.breached ? (
    <Banner tone="red" icon={<IconWarning size={18} />}>The Level 3 deadline passed on {fmt(g.breachedAt)} without a resolution. This grievance is marked as breached and can still be resolved.</Banner>
  ) : g.pausedAt ? (
    <Banner tone="orange" icon={<IconPause size={16} />}>
      {user.role === "contractor"
        ? "The officer has asked you for information. The deadline is paused until you reply."
        : `Waiting for the contractor since ${fmt(g.pausedAt)}. The deadline is paused and moves forward by the working days that pass.`}
    </Banner>
  ) : g.status === "Resolved" && g.autoCloseAt ? (
    <Banner tone="green" icon={<IconCheckCircle size={18} />}>
      {user.role === "contractor"
        ? `Resolved on ${fmt(g.resolvedAt)}. Accept it, or dispute it by ${fmt(g.autoCloseAt)}. After that it closes on its own.`
        : `Resolved on ${fmt(g.resolvedAt)}. Closes on its own after ${fmt(g.autoCloseAt)} unless the contractor replies.`}
    </Banner>
  ) : null;

  const clockCard = (
    <section className="group flex flex-col items-center px-5 pb-5 pt-6 text-center">
            <DeadlineRing ring={ring} size={148} stroke={14} animate>
              {bigNumber && ring.state !== "paused" ? (
                <>
                  <span className="rounded-type num text-[34px] font-semibold leading-none tracking-[-0.02em]" style={{ color: ring.state === "overdue" ? "var(--red-text)" : undefined }}>{bigNumber[0]}</span>
                  <span className="t-sub c2 mt-1">{bigNumber[1]} {left! < 0 ? "overdue" : "left"}</span>
                </>
              ) : (
                <span className="t-headline" style={{ color: ring.state === "breached" ? "var(--red-text)" : undefined }}>{ring.short}</span>
              )}
            </DeadlineRing>
            <div className="mt-4 t-headline">
              {kind === "acknowledge" ? "Acknowledge by" : kind === "resolve" ? "Resolve by" : g.pausedAt ? "Clock paused" : g.status === "Closed" ? "Closed" : g.status === "Resolved" ? "Resolved" : "Clock stopped"}
            </div>
            <div className="t-callout c2 num">
              {g.nextDueAt ? fmt(g.nextDueAt) : g.pausedAt ? `since ${fmt(g.pausedAt)}` : g.closedAt ? fmt(g.closedAt) : g.resolvedAt ? fmt(g.resolvedAt) : g.breachedAt ? `breached ${fmt(g.breachedAt)}` : ""}
            </div>
            <div className="mt-3 flex items-center gap-2 t-sub">
              <LevelSteps level={g.level} />
              <span className="c2">with {g.currentOfficerName}</span>
            </div>
          </section>
  );

  return (
    <div>
      <PageHeader
        back={{ href: "/grievances", label: "Grievances" }}
        title={g.subject}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusLabel status={g.status} className="font-medium text-[color:var(--label)]" />
            {g.breached ? <BreachedTag /> : null}
            <span className="num">{g.number}</span>
            <span>{g.category}</span>
            <span>{g.packageCode}, {g.company}</span>
          </span>
        }
      >
        {g.acknowledgedAt ? (
          <a className="btn btn-gray" href={`/api/grievances/${id}/ack-letter`}><IconDoc size={16} />Acknowledgement letter</a>
        ) : null}
      </PageHeader>

      {banner ? <div className="mb-6">{banner}</div> : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-8">
          <div className="lg:hidden">{clockCard}</div>
          <Section title="Details">
            <div className="row block">
              <p className="t-body max-w-[72ch] whitespace-pre-wrap">{g.description}</p>
            </div>
            <KV label="Amount involved">{rupees(g.amount)}{g.amount != null && g.amount >= 1_00_000 ? <span className="c2 num"> (₹{g.amount.toLocaleString("en-IN")})</span> : null}</KV>
            <KV label="Reference">{g.reference ?? "None"}</KV>
            <KV label="Raised by">{g.contractorName}</KV>
            <KV label="Raised on">{fmt(g.createdAt)}</KV>
            {topFiles.map((a) => <FileRow key={a._id.toHexString()} a={a} />)}
          </Section>

          <Section title="Conversation" aside={<span className="c2">{messages.length === 0 ? "" : `${messages.length} ${messages.length === 1 ? "message" : "messages"}`}</span>}>
            {messages.length === 0 ? (
              <div className="row t-callout c2">No messages yet. Replies, information requests and the resolution appear here.</div>
            ) : (
              messages.map((m) => (
                <article key={m._id.toHexString()} className="row block py-4" style={m.internal ? { background: "var(--note)" } : undefined}>
                  <div className="flex items-start gap-3">
                    <Monogram name={m.authorName} size={34} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <div className="t-sub">
                          <span className="font-semibold">{m.authorName}</span>
                          <span className="c2"> {ROLE_LABEL[m.authorRole]}</span>
                        </div>
                        <time className="t-foot c2 num" dateTime={m.createdAt.toISOString()}>{fmt(m.createdAt)}</time>
                      </div>
                      <div className="t-foot mt-0.5 flex items-center gap-1 font-medium" style={{ color: m.internal ? "var(--orange-text)" : m.kind === "resolution" ? "var(--green-text)" : m.kind === "dispute" ? "var(--purple-text)" : m.kind === "info_request" ? "var(--orange-text)" : "var(--label-2)" }}>
                        {m.internal ? <><IconLock size={12} />Internal note. Only officers can see this.</> : KIND_LABEL[m.kind]}
                      </div>
                      {m.body ? <p className="t-body mt-2 max-w-[72ch] whitespace-pre-wrap">{m.body}</p> : null}
                      {m.attachmentIds.length ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {m.attachmentIds.map((fid) => files.get(fid.toHexString())).filter(Boolean).map((a) => (
                            <a key={a!._id.toHexString()} href={`/api/attachments/${a!._id.toHexString()}`} className="btn btn-gray btn-sm max-w-full">
                              {a!.internal ? <IconLock size={13} /> : <IconClip size={13} />}
                              <span className="truncate">{a!.filename}</span>
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))
            )}
          </Section>

          <ActionPanel
            id={id}
            role={user.role}
            status={g.status}
            canAct={isCurrentOfficer(user, g)}
            reopenCount={g.reopenCount}
            variantC={cfg.variants.C}
            hasRating={g.rating != null}
            officerName={g.currentOfficerName}
            windowDays={cfg.reopenWindowDays}
          />

          <History events={groupHistory(history)} />
        </div>

        <aside className="space-y-8 lg:sticky lg:top-8 lg:self-start">
          <div className="hidden lg:block">{clockCard}</div>

          <Section title="Deadlines" footer={g.slaUnit === "hours" ? "Counted in working hours, 09:30 to 18:00 IST." : "Counted in working days. Sundays, 2nd and 4th Saturdays and holidays are skipped."}>
            {g.ack ? (
              <DeadlineRow label="Acknowledge" sub="Level 1" original={g.ack.originalDueAt} current={g.ack.dueAt} done={g.acknowledgedAt} />
            ) : null}
            <DeadlineRow label="Resolve" sub={`Level ${g.level}`} original={g.resolve.originalDueAt} current={g.resolve.dueAt} done={g.status === "Resolved" || g.status === "Closed" ? g.resolvedAt ?? g.closedAt : null} />
            {moved && totalPaused ? (
              <div className="row t-sub" style={{ color: "var(--orange-text)" }}>Moved forward {formatPaused(totalPaused, g.slaUnit)} for time spent waiting on the contractor.</div>
            ) : null}
            {g.pauses.map((p, i) => (
              <div key={i} className="row t-sub">
                <IconPause size={13} className="c3 flex-none" />
                <span className="row-label c2 num">{fmt(p.pausedAt, { year: false })} to {p.resumedAt ? fmt(p.resumedAt, { year: false }) : "now"}</span>
                <span className="num">{p.amount != null ? formatPaused(p.amount, g.slaUnit).replace(" working time", "") : "Paused"}</span>
              </div>
            ))}
          </Section>

          <Section title="Officers" footer={staff ? `Routed at submission: ${g.routed.map((r) => `Level ${r.level}, ${r.officerName}`).join("; ")}.` : undefined}>
            <ol className="px-4 py-3">
              {g.assignments.map((a, i) => {
                const last = i === g.assignments.length - 1;
                const color = a.outcome === "resolved" ? "var(--green)" : a.outcome ? "var(--red)" : "var(--tint)";
                return (
                  <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                    {!last ? <span className="absolute left-[5px] top-4 h-[calc(100%-10px)] w-px bg-[color:var(--separator-strong)]" aria-hidden="true" /> : null}
                    <span className="mt-[5px] h-[11px] w-[11px] flex-none rounded-full" style={{ background: a.outcome ? color : "transparent", boxShadow: `inset 0 0 0 2px ${color}` }} />
                    <div className="min-w-0 t-sub">
                      <div className="font-semibold">{a.officerName}</div>
                      <div className="c2">Level {a.level}{a.onBehalfOf ? `, alternate for ${a.onBehalfOf.officerName} (on leave)` : ""}</div>
                      <div className="c2 num">From {fmt(a.assignedAt, { year: false })}</div>
                      <div className="mt-0.5 font-medium" style={{ color: a.outcome === "resolved" ? "var(--green-text)" : a.outcome ? "var(--red-text)" : "var(--tint-text)" }}>
                        {a.outcome === "resolved" ? `Resolved ${fmt(a.endedAt, { year: false })}` : a.outcome === "escalated" ? `Missed the deadline. Escalated ${fmt(a.endedAt, { year: false })}` : a.outcome === "breached" ? `Missed the Level 3 deadline ${fmt(a.endedAt, { year: false })}` : "Handling it now"}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Section>

          {g.rating ? (
            <Section title="Contractor rating">
              <div className="row">
                <span className="text-[18px] tracking-[0.12em]" style={{ color: "var(--orange)" }} aria-label={`${g.rating} out of 5`}>{"★".repeat(g.rating)}<span className="c3">{"★".repeat(5 - g.rating)}</span></span>
              </div>
              {g.ratingComment ? <div className="row t-callout c2">{g.ratingComment}</div> : null}
            </Section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Banner({ tone, icon, children }: { tone: "green" | "orange" | "red"; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[12px] px-4 py-3 t-callout" style={{ background: `color-mix(in srgb, var(--${tone}) 12%, var(--surface))`, color: `var(--${tone}-text)` }}>
      <span className="mt-px flex-none">{icon}</span>
      <span className="text-[color:var(--label)]">{children}</span>
    </div>
  );
}

function DeadlineRow({ label, sub, original, current, done }: { label: string; sub: string; original: Date; current: Date; done: Date | null }) {
  const moved = original.getTime() !== current.getTime();
  return (
    <div className="row items-start">
      <div className="row-label">
        <div className="t-callout font-medium">{label}</div>
        <div className="t-foot c2">{sub}</div>
      </div>
      <div className="text-right t-sub num">
        <div className={moved ? "c3 line-through" : ""}>{fmt(original, { year: false })}</div>
        {moved ? <div className="font-medium">{fmt(current, { year: false })}</div> : null}
        {done ? <div className="t-foot" style={{ color: "var(--green-text)" }}>Done {fmt(done, { year: false })}</div> : null}
      </div>
    </div>
  );
}

function FileRow({ a }: { a: { _id: ObjectId; filename: string; size: number; internal: boolean } }) {
  return (
    <a href={`/api/attachments/${a._id.toHexString()}`} className="row">
      {a.internal ? <IconLock size={16} className="c2" /> : <IconClip size={16} className="c2" />}
      <span className="row-label truncate t-callout link">{a.filename}</span>
      <span className="t-foot c2 num">{a.size >= 1024 * 1024 ? `${(a.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(a.size / 1024))} KB`}</span>
    </a>
  );
}
