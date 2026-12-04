import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { cols } from "@/lib/db";
import { AppMark } from "@/components/icons";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

const DEMO = [
  { email: "abc@contractor.test", who: "Contractor", detail: "ABC Infra, package PKG-01" },
  { email: "xyz@contractor.test", who: "Contractor", detail: "XYZ Constructions, package PKG-02" },
  { email: "pe1@portal.test", who: "Level 1", detail: "Package engineer, PKG-01" },
  { email: "pd@portal.test", who: "Level 2", detail: "Project director" },
  { email: "ce@portal.test", who: "Level 3", detail: "Chief engineer, head office" },
  { email: "admin@portal.test", who: "Admin", detail: "Users, routing, holidays, test clock" },
];

export default async function LoginPage() {
  if (await getSession()) redirect("/grievances");
  const { users } = await cols();
  if ((await users.estimatedDocumentCount()) === 0) redirect("/setup");
  const demo = process.env.NODE_ENV !== "production" || process.env.ENABLE_TEST_CLOCK === "true";

  return (
    <main className="flex min-h-screen flex-col items-center px-5 pb-12 pt-[12vh]">
      <div className="w-full max-w-[380px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <AppMark size={64} />
          <h1 className="t-large mt-5">Sign in</h1>
          <p className="t-body c2 mt-1.5">Grievance Portal for the road project</p>
        </div>
        <LoginForm demo={demo ? DEMO : []} />
      </div>
    </main>
  );
}
