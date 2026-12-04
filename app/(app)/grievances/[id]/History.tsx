"use client";

import { useState } from "react";
import { IconLock } from "@/components/icons";

export interface HistoryEvent {
  key: string;
  at: string;
  who: string;
  system: boolean;
  internal: boolean;
  title: string;
  changes: { field: string; from: string; to: string }[];
  note: string | null;
}

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export default function History({ events }: { events: HistoryEvent[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? events : events.slice(0, 6);
  return (
    <section>
      <div className="group-header flex items-baseline justify-between">
        <span>History</span>
        <span className="font-normal c2">Every change, newest first</span>
      </div>
      <div className="group">
        {shown.map((e) => (
          <div key={e.key} className="row items-start py-3">
            <time className="w-[92px] flex-none t-foot c2 num pt-0.5" dateTime={e.at}>{when(e.at)}</time>
            <div className="min-w-0 flex-1 t-sub">
              <div>
                <span className="font-semibold">{e.system ? "Portal" : e.who}</span>{" "}
                <span>{e.title}</span>
                {e.internal ? <IconLock size={12} className="ml-1 inline c2" /> : null}
              </div>
              {e.changes.length ? (
                <ul className="mt-1 space-y-0.5">
                  {e.changes.map((c, i) => (
                    <li key={i} className="c2">
                      {c.field}: <span className="line-through decoration-[color:var(--label-3)]">{c.from}</span> <span className="text-[color:var(--label)]">{c.to}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {e.note ? <p className="mt-1 c2 line-clamp-2">{e.note}</p> : null}
            </div>
          </div>
        ))}
        {events.length > 6 ? (
          <button type="button" className="row w-full justify-center t-callout link" onClick={() => setAll((a) => !a)}>
            {all ? "Show fewer" : `Show all ${events.length} changes`}
          </button>
        ) : null}
      </div>
    </section>
  );
}
