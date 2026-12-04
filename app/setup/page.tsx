import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cols } from "@/lib/db";
import { AppMark } from "@/components/icons";
import SetupButton from "./SetupButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up" };

export default async function SetupPage() {
  const { users } = await cols();
  if ((await users.estimatedDocumentCount()) > 0) redirect("/login");
  return (
    <main className="flex min-h-screen flex-col items-center px-5 pb-12 pt-[12vh]">
      <div className="w-full max-w-[440px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <AppMark size={64} />
          <h1 className="t-large mt-5">Set up the portal</h1>
          <p className="t-body c2 mt-1.5">The database is empty. Load the demo data to start.</p>
        </div>
        <div className="group">
          {[
            ["11 people", "An admin, Level 1–3 officers with alternates, and three contractor users"],
            ["2 packages", "PKG-01 for ABC Infra and PKG-02 for XYZ Constructions"],
            ["Routing", "An officer for every level, package and category"],
            ["Holidays", "Republic Day, Independence Day, Gandhi Jayanti and Christmas for 2026–27"],
            ["History", "Nine grievances from the last seven weeks: escalated, paused, disputed, resolved, closed and one breached"],
          ].map(([a, b]) => (
            <div key={a} className="row items-start">
              <span className="w-[92px] flex-none t-callout font-semibold">{a}</span>
              <span className="t-callout c2">{b}</span>
            </div>
          ))}
        </div>
        <p className="group-footer">Every demo password is demo1234. Change them from Users before real use.</p>
        <SetupButton />
      </div>
    </main>
  );
}
