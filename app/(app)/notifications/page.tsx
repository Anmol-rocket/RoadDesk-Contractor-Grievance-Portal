import type { Metadata } from "next";
import Link from "next/link";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { now } from "@/lib/clock";
import { istDateKey, addCalendarDays } from "@/lib/workcal";
import { Empty, PageHeader, fmtDay } from "@/components/ui";
import { IconArrowUp, IconBell, IconBubble, IconCheckCircle, IconEnvelope, IconLock, IconPause, IconPlusCircle, IconUndo, IconWarning, IconLink, IconStar } from "@/components/icons";
import MarkAllRead from "./MarkAllRead";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notifications" };

const EVENT: Record<string, { icon: React.ReactNode; color: string }> = {
  created: { icon: <IconPlusCircle size={18} />, color: "var(--tint)" },
  acknowledge: { icon: <IconCheckCircle size={18} />, color: "var(--teal)" },
  start_review: { icon: <IconBubble size={18} />, color: "var(--tint)" },
  request_info: { icon: <IconPause size={16} />, color: "var(--orange)" },
  contractor_reply: { icon: <IconBubble size={18} />, color: "var(--tint)" },
  comment: { icon: <IconBubble size={18} />, color: "var(--gray)" },
  internal_note: { icon: <IconLock size={17} />, color: "var(--yellow)" },
  resolve: { icon: <IconCheckCircle size={18} />, color: "var(--green)" },
  accept: { icon: <IconStar size={17} />, color: "var(--green)" },
  dispute: { icon: <IconUndo size={18} />, color: "var(--purple)" },
  escalated: { icon: <IconArrowUp size={17} />, color: "var(--orange)" },
  breached: { icon: <IconWarning size={17} />, color: "var(--red)" },
  auto_closed: { icon: <IconCheckCircle size={18} />, color: "var(--gray)" },
  linked_submission: { icon: <IconLink size={17} />, color: "var(--tint)" },
};

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ channel?: string; all?: string }> }) {
  const user = await pageUser();
  const sp = await searchParams;
  const channel = sp.channel === "email" ? "email" : "in_app";
  const everyone = user.role === "admin" && sp.all === "1";
  const { outbox } = await cols();
  const [list, t] = await Promise.all([
    outbox.find({ ...(everyone ? {} : { userId: user._id }), channel }).sort({ createdAt: -1, _id: -1 }).limit(300).toArray(),
    now(),
  ]);
  const unread = channel === "in_app" && !everyone ? list.filter((n) => !n.read).length : 0;

  const today = istDateKey(t);
  const yesterday = addCalendarDays(today, -1);
  const groups = new Map<string, typeof list>();
  for (const n of list) {
    const k = istDateKey(n.createdAt);
    groups.set(k, [...(groups.get(k) ?? []), n]);
  }
  const dayLabel = (k: string) => (k === today ? "Today" : k === yesterday ? "Yesterday" : fmtDay(k + "T12:00:00+05:30"));
  const time = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const q = (patch: Record<string, string>) => "?" + new URLSearchParams({ channel, ...(everyone ? { all: "1" } : {}), ...patch }).toString();

  return (
    <div className="max-w-[820px]">
      <PageHeader
        title="Notifications"
        subtitle={channel === "email" ? "The email outbox. Every status change and escalation writes a message here; real email is not sent." : unread ? `${unread} unread` : "You’re up to date."}
      >
        {unread ? <MarkAllRead /> : null}
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <nav className="seg" aria-label="Channel">
          <Link href={q({ channel: "in_app" })} aria-current={channel === "in_app" ? "page" : undefined}><IconBell size={14} />In the app</Link>
          <Link href={q({ channel: "email" })} aria-current={channel === "email" ? "page" : undefined}><IconEnvelope size={14} />Email outbox</Link>
        </nav>
        {user.role === "admin" ? (
          <Link href={everyone ? `?channel=${channel}` : `?channel=${channel}&all=1`} className="btn btn-plain btn-sm">
            {everyone ? "Show only mine" : "Show everyone’s"}
          </Link>
        ) : null}
      </div>

      {list.length === 0 ? (
        <div className="group"><Empty icon={<IconBell size={40} strokeWidth={1.3} />} title="No notifications">Status changes, escalations and replies on your grievances appear here.</Empty></div>
      ) : (
        <div className="space-y-7">
          {[...groups.entries()].map(([day, items]) => (
            <section key={day}>
              <h2 className="group-header">{dayLabel(day)}</h2>
              <ul className="group">
                {items.map((n) => {
                  const ev = EVENT[n.event] ?? { icon: <IconBell size={17} />, color: "var(--gray)" };
                  const isUnread = channel === "in_app" && !n.read && !everyone;
                  const body = (
                    <>
                      <span className="mt-0.5 flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${ev.color} 16%, transparent)`, color: ev.color }}>
                        {ev.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className={`t-callout ${isUnread ? "font-semibold" : "font-medium"}`}>{n.subject}</span>
                          <time className="flex-none t-foot c2 num">{time(n.createdAt)}</time>
                        </span>
                        {channel === "email" || everyone ? <span className="block t-foot c2">To {n.to}</span> : null}
                        <span className="mt-0.5 block whitespace-pre-line t-sub c2 line-clamp-3">{n.body}</span>
                      </span>
                      {isUnread ? <span className="dot mt-2" style={{ background: "var(--tint)" }} aria-label="Unread" /> : <span className="w-2 flex-none" />}
                    </>
                  );
                  return (
                    <li key={n._id.toHexString()} className="row-sep relative">
                      {n.grievanceId ? (
                        <Link href={`/grievances/${n.grievanceId.toHexString()}`} className="press flex items-start gap-3 px-4 py-3 hover:bg-[color:var(--fill-2)]">{body}</Link>
                      ) : (
                        <div className="flex items-start gap-3 px-4 py-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
