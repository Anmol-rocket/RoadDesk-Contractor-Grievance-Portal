"use client";

import { useState } from "react";
import { api } from "@/components/client";
import { Spinner } from "@/components/ui";

export default function SetupButton() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="mt-8">
      <button
        className="btn btn-primary btn-lg w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/api/setup/seed", "POST");
            window.location.href = "/login";
          } catch (e) {
            setErr((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? <><Spinner size={16} />Loading demo data</> : "Load demo data"}
      </button>
      {err ? <p role="alert" className="t-sub mt-3 text-center" style={{ color: "var(--red-text)" }}>{err}</p> : null}
    </div>
  );
}
