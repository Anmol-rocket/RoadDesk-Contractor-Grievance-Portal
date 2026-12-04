"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, toast } from "@/components/client";
import { Spinner } from "@/components/ui";

export default function MarkAllRead() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-gray"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await api("/api/notifications", "POST", { all: true });
        toast("All marked as read");
        router.refresh();
        setBusy(false);
      }}
    >
      {busy ? <Spinner size={14} /> : null}Mark all as read
    </button>
  );
}
