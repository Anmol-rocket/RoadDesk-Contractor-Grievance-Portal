import type { Metadata } from "next";
import { pageUser } from "@/lib/auth";
import { getClockOffset, testClockEnabled } from "@/lib/clock";
import { PageHeader } from "@/components/ui";
import ClockControls from "./ClockControls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Test clock" };

export default async function ClockPage() {
  await pageUser("admin");
  if (!testClockEnabled()) {
    return (
      <div className="max-w-[640px]">
        <PageHeader title="Test clock" subtitle="This deployment runs on real time. To use the test clock for a demo, set ENABLE_TEST_CLOCK=true in the environment and redeploy." />
      </div>
    );
  }
  return (
    <div className="max-w-[720px]">
      <PageHeader title="Test clock" subtitle="Moves the time the portal works to, for every user and every server copy. Deadlines, escalations and timestamps all follow it. Each jump runs the escalation check straight away." />
      <ClockControls initialOffset={await getClockOffset()} />
    </div>
  );
}
