"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/client";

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
        router.refresh();
        setBusy(false);
      }}
    >
      Mark all as read
    </button>
  );
}
