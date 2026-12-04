/** Pure helpers that describe a grievance's SLA clock for display (deadline ring, list rows). */
import type { Status } from "./types";

export type RingState = "ontrack" | "soon" | "overdue" | "paused" | "resolved" | "closed" | "breached";

export interface RingInput {
  status: Status;
  breached: boolean;
  nextDueAt: Date | string | null;
  pausedAt: Date | string | null;
  /** When the current officer got it: the start of the running window. */
  windowStart: Date | string | null;
  /** The running deadline while paused (the clock is stopped, so nextDueAt is null). */
  pausedDue?: Date | string | null;
}

export interface Ring {
  state: RingState;
  /** Share of the window still left, 0..1. */
  remaining: number;
  /** Short phrase: "2 days left", "Overdue 5 h", "Paused", "Resolved". */
  short: string;
}

const t = (d: Date | string | null | undefined) => (d ? new Date(d).getTime() : null);

export function humanSpan(ms: number): string {
  const abs = Math.abs(ms);
  const min = Math.round(abs / 60_000);
  if (min < 60) return `${Math.max(1, min)} min`;
  const h = Math.round(abs / 3_600_000);
  if (h < 48) return `${h} h`;
  const d = Math.round(abs / 86_400_000);
  return `${d} days`;
}

export function ringFor(g: RingInput, now: Date | string): Ring {
  const n = t(now)!;
  if (g.breached) return { state: "breached", remaining: 0, short: "Breached" };
  if (g.status === "Closed") return { state: "closed", remaining: 1, short: "Closed" };
  if (g.status === "Resolved") return { state: "resolved", remaining: 1, short: "Resolved" };
  const start = t(g.windowStart);
  if (g.pausedAt) {
    const due = t(g.pausedDue ?? null);
    const p = t(g.pausedAt)!;
    const remaining = due && start && due > start ? Math.min(1, Math.max(0, (due - p) / (due - start))) : 0.5;
    return { state: "paused", remaining, short: "Paused" };
  }
  const due = t(g.nextDueAt);
  if (!due) return { state: "closed", remaining: 1, short: g.status };
  const left = due - n;
  if (left < 0) return { state: "overdue", remaining: 0, short: `Overdue ${humanSpan(left)}` };
  const total = start && due > start ? due - start : left;
  const remaining = total > 0 ? Math.min(1, left / total) : 0;
  const soon = remaining < 0.3 || left < 24 * 3_600_000;
  return { state: soon ? "soon" : "ontrack", remaining, short: `${humanSpan(left)} left` };
}

export const RING_COLOR: Record<RingState, string> = {
  ontrack: "var(--green)",
  soon: "var(--orange)",
  overdue: "var(--red)",
  paused: "var(--gray)",
  resolved: "var(--green)",
  closed: "var(--gray)",
  breached: "var(--red)",
};

export const STATUS_COLOR: Record<Status, string> = {
  Submitted: "var(--gray)",
  Acknowledged: "var(--teal)",
  "Under review": "var(--tint)",
  "Awaiting contractor": "var(--orange)",
  Resolved: "var(--green)",
  Closed: "var(--label-3)",
  Reopened: "var(--purple)",
};
