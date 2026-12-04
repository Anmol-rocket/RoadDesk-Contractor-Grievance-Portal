import type { Metadata } from "next";
import { pageUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import SettingsForm from "./SettingsForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await pageUser("admin");
  return (
    <div className="max-w-[680px]">
      <SettingsForm initial={await getConfig()} />
    </div>
  );
}
