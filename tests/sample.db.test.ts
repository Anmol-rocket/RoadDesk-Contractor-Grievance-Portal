/**
 * The sample history ("Load demo data" / `npm run seed`) must load cleanly whatever day it is
 * run on, because it is built relative to "now": raised weeks ago, escalated, paused, resolved.
 * Uses MONGODB_TEST_URI if set, otherwise an in-memory MongoDB; skipped if neither is available.
 */
import { afterAll, describe, expect, it } from "vitest";
import type { MongoMemoryReplSet } from "mongodb-memory-server";

let mem: MongoMemoryReplSet | null = null;
let uri = process.env.MONGODB_TEST_URI ?? "";
if (!uri) {
  try {
    const { MongoMemoryReplSet } = await import("mongodb-memory-server");
    mem = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    uri = mem.getUri();
  } catch (e) {
    console.warn("[sample.db.test] MongoDB not available, skipping:", (e as Error).message);
  }
}

const db = await import("@/lib/db");
const { setClock, resetClockCache } = await import("@/lib/clock");
const { seedDemo } = await import("@/lib/seed");
const { istTime, addCalendarDays } = await import("@/lib/workcal");

describe.skipIf(!uri)("sample data", () => {
  afterAll(async () => {
    await db.closeDb();
    await mem?.stop();
  });

  // Monday 1 February 2027 to Sunday 7 February: weekdays, the 1st Saturday and a Sunday
  for (let d = 0; d < 7; d++) {
    const day = addCalendarDays("2027-02-01", d);
    it(`loads every step when run on ${day}`, async () => {
      db.setMongoUriForTests(uri, "gp_sample");
      resetClockCache();
      await seedDemo({ reset: true });
      await setClock(istTime(day, 11, 30));
      const skipped: string[] = [];
      const warn = console.warn;
      console.warn = (...a: unknown[]) => void skipped.push(a.join(" "));
      try {
        const { loadSampleHistory } = await import("@/lib/sample");
        const r = await loadSampleHistory();
        expect(r.grievances).toBe(9);
      } finally {
        console.warn = warn;
      }
      expect(skipped).toEqual([]);

      const { grievances, messages, audit, outbox } = await db.cols();
      const all = await grievances.find().toArray();
      const statuses = new Set(all.map((g) => g.status));
      for (const s of ["Submitted", "Acknowledged", "Under review", "Closed"]) expect(statuses, s).toContain(s);
      expect(all.some((g) => g.level > 1)).toBe(true);
      expect(all.filter((g) => g.breached)).toHaveLength(1);
      expect(await messages.countDocuments({ internal: true })).toBeGreaterThan(0);
      expect(await audit.countDocuments()).toBeGreaterThan(50);
      expect(await outbox.countDocuments()).toBeGreaterThan(20);
    });
  }
});
