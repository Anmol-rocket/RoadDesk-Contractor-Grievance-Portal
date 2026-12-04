import { Suspense } from "react";
import { after } from "next/server";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { getClockOffset, now, testClockEnabled } from "@/lib/clock";
import { maybeSweep, OPEN_STATUSES, visibilityFilter } from "@/lib/grievances";
import { ErrorToast } from "@/components/controls";
import NavProgress from "@/components/NavProgress";
import Sidebar from "./Sidebar";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  // Check deadlines after the page has been sent, so it never slows a page down.
  // Overdue grievances still escalate before anyone opens or acts on them (sweepOne).
  after(maybeSweep);
  const { outbox, grievances } = await cols();
  const [unread, openCount, offset, t] = await Promise.all([
    outbox.countDocuments({ userId: user._id, channel: "in_app", read: false }),
    grievances.countDocuments(
      user.role === "officer"
        ? { currentOfficerId: user._id, status: { $in: OPEN_STATUSES } }
        : { $and: [visibilityFilter(user), { status: { $in: OPEN_STATUSES } }] },
    ),
    getClockOffset(),
    now(),
  ]);

  return (
    <div className="min-h-screen md:grid md:grid-cols-[252px_minmax(0,1fr)]">
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <Sidebar
        user={{ name: user.name, role: user.role, detail: user.role === "contractor" ? user.company ?? "" : user.designation ?? "Administrator" }}
        unread={unread}
        openCount={openCount}
        clock={offset !== 0 ? t.toISOString() : null}
        clockAdmin={user.role === "admin" && testClockEnabled()}
      />
      <main className="min-w-0 px-5 pb-16 pt-6 md:px-10 md:pt-10">
        <div className="mx-auto max-w-[1120px]">{children}</div>
      </main>
      <ErrorToast />
    </div>
  );
}
