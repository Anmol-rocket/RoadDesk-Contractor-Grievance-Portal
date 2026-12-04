/** Display helpers shared by pages: turn a grievance into ring input. */
import type { GrievanceDoc } from "./types";
import { ringFor, type Ring } from "./ring";

export function currentWindowStart(g: Pick<GrievanceDoc, "assignments" | "createdAt">): Date {
  const open = [...g.assignments].reverse().find((a) => !a.endedAt);
  return open?.assignedAt ?? g.assignments[g.assignments.length - 1]?.assignedAt ?? g.createdAt;
}

export function grievanceRing(g: GrievanceDoc, now: Date): Ring {
  const ackRunning = g.level === 1 && !g.acknowledgedAt && g.ack;
  return ringFor(
    {
      status: g.status,
      breached: g.breached,
      nextDueAt: g.nextDueAt,
      pausedAt: g.pausedAt,
      windowStart: currentWindowStart(g),
      pausedDue: ackRunning ? g.ack!.dueAt : g.resolve.dueAt,
    },
    now,
  );
}
