/**
 * The evaluation panel's scenario, step by step, through the service layer:
 *
 *  1. With the test clock, raise a grievance on a Friday at 17:00 when the next Monday is a
 *     holiday, and check its deadlines.
 *  2. Put it on Awaiting contractor for 2 working days, reply, and check the deadline moved
 *     by exactly 2.
 *  3. Jump past the deadline, "restart the server" (drop every connection and cache), jump
 *     again, and check there is exactly one escalation per level, with several sweeps racing.
 *  4. As a contractor, try to read another company's grievance and an internal note.
 *
 * tests/e2e/panel.e2e.test.ts runs the same scenario against real server processes over HTTP.
 * Uses MONGODB_TEST_URI if set, otherwise an in-memory MongoDB; skipped if neither is available.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MongoMemoryReplSet } from "mongodb-memory-server";
import { ObjectId } from "mongodb";

let mem: MongoMemoryReplSet | null = null;
let uri = process.env.MONGODB_TEST_URI ?? "";
if (!uri) {
  try {
    const { MongoMemoryReplSet } = await import("mongodb-memory-server");
    mem = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    uri = mem.getUri();
  } catch (e) {
    console.warn("[panel.db.test] MongoDB not available, skipping:", (e as Error).message);
  }
}

const db = await import("@/lib/db");
const { setClock, resetClockCache } = await import("@/lib/clock");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/grievances");
const { toSessionUser } = await import("@/lib/auth");
const { istTime } = await import("@/lib/workcal");

/** End of an IST working day, as stored. */
const endOf = (key: string) => istTime(key, 23, 59, 59, 999);
const user = async (email: string) => toSessionUser((await (await db.cols()).users.findOne({ email }))!);
const load = async (id: ObjectId) => (await (await db.cols()).grievances.findOne({ _id: id }))!;

/** What a process restart does to the app: every connection, cache and in-memory state is gone. */
async function restart() {
  await db.closeDb();
  resetClockCache();
  db.setMongoUriForTests(uri, "gp_panel");
}

describe.skipIf(!uri)("panel scenario", () => {
  let id: ObjectId;

  beforeAll(async () => {
    db.setMongoUriForTests(uri, "gp_panel");
    resetClockCache();
    await seedDemo({ reset: true });
    // Monday 14 December 2026 is a holiday. (Saturday 12 December is the 2nd Saturday.)
    const { holidays } = await db.cols();
    await holidays.insertOne({ _id: new ObjectId(), date: "2026-12-14", name: "Test holiday" });
  });
  afterAll(async () => {
    await db.closeDb();
    await mem?.stop();
  });

  it("1. a grievance raised Friday 17:00 before a Monday holiday gets the right deadlines", async () => {
    await setClock(istTime("2026-12-11", 17, 0)); // Friday, before 18:00: counting starts today
    const abc = await user("abc@contractor.test");
    const { packages } = await db.cols();
    const pkg = (await packages.findOne({ code: "PKG-01" }))!;
    const r = await svc.createGrievance(abc, { packageId: pkg._id.toHexString(), category: "Payment delay", subject: "Panel test: RA bill 21 unpaid", description: "Raised on a Friday at 17:00.", ignoreDuplicates: true });
    id = new ObjectId(r.id);
    const g = await load(id);

    // Sat 12 (2nd Saturday), Sun 13 and Mon 14 (holiday) are skipped:
    //   acknowledge in 2 working days -> Tue 15, Wed 16 -> end of Wed 16 December
    //   resolve in 7 working days     -> 15, 16, 17, 18, 19 (3rd Saturday works), 21, 22 -> end of Tue 22 December
    expect(g.level).toBe(1);
    expect(g.ack!.dueAt).toEqual(endOf("2026-12-16"));
    expect(g.resolve.dueAt).toEqual(endOf("2026-12-22"));
    expect(g.nextDueAt).toEqual(endOf("2026-12-16"));
  });

  it("2. two working days on Awaiting contractor move the deadline by exactly 2", async () => {
    const pe1 = await user("pe1@portal.test");
    const abc = await user("abc@contractor.test");
    await setClock(istTime("2026-12-15", 10, 0)); // Tuesday
    await svc.performAction(pe1, id, { action: "acknowledge" });
    await svc.performAction(pe1, id, { action: "start_review" });
    await svc.performAction(pe1, id, { action: "internal_note", body: "PANEL-SECRET: the bill has a recovery pending." }, [
      { name: "recovery-memo.txt", type: "text/plain", size: 13, bytes: new TextEncoder().encode("PANEL-SECRET") },
    ]);
    await svc.performAction(pe1, id, { action: "request_info", body: "Please send the measurement book pages." });
    let g = await load(id);
    expect(g.status).toBe("Awaiting contractor");
    expect(g.nextDueAt).toBeNull(); // the clock is stopped

    // Nothing escalates while paused, even well past the original deadline
    await setClock(istTime("2026-12-17", 10, 0)); // Thursday: Wed 16 and Thu 17 have passed
    expect((await svc.runSweep()).escalated).toBe(0);
    await svc.performAction(abc, id, { action: "contractor_reply", body: "Pages attached." });

    g = await load(id);
    expect(g.status).toBe("Under review");
    expect(g.pauses).toHaveLength(1);
    expect(g.pauses[0].amount).toBe(2);
    expect(g.resolve.originalDueAt).toEqual(endOf("2026-12-22")); // the original is kept
    expect(g.resolve.dueAt).toEqual(endOf("2026-12-24")); // 22 + 2 working days (23, 24)
    expect(g.ack!.dueAt).toEqual(endOf("2026-12-16")); // already met, so it does not move
  });

  it("3. exactly one escalation per level, across a restart and with sweeps racing", async () => {
    // Past the resolution deadline (end of Thu 24; Fri 25 is Christmas)
    await setClock(istTime("2026-12-28", 10, 0));
    const first = await Promise.all(Array.from({ length: 6 }, () => svc.runSweep()));
    expect(first.reduce((s, r) => s + r.escalated, 0)).toBe(1);
    let g = await load(id);
    expect(g.level).toBe(2);
    expect(g.currentOfficerName).toBe("Priya Nair");
    // Level 2 gets 5 working days from Mon 28: 29, 30, 31, Fri 1 Jan, Sat 2 Jan (1st Saturday)
    expect(g.resolve.dueAt).toEqual(endOf("2027-01-02"));

    await restart();

    // Past the Level 2 deadline. Two "servers" sweep at once, several times each.
    await setClock(istTime("2027-01-05", 10, 0));
    const second = await Promise.all(Array.from({ length: 8 }, () => svc.runSweep()));
    expect(second.reduce((s, r) => s + r.escalated, 0)).toBe(1);

    g = await load(id);
    expect(g.level).toBe(3);
    expect(g.currentOfficerName).toBe("S. Raghavan");
    expect(g.breached).toBe(false);
    expect(g.assignments.map((a) => [a.level, a.outcome ?? "open"])).toEqual([[1, "escalated"], [2, "escalated"], [3, "open"]]);

    const { audit, outbox } = await db.cols();
    expect(await audit.countDocuments({ grievanceId: id, action: "escalated_to_level_2", field: "level" })).toBe(1);
    expect(await audit.countDocuments({ grievanceId: id, action: "escalated_to_level_3", field: "level" })).toBe(1);
    // Each escalation: contractor + officer who missed it + new officer, email and in-app each
    expect(await outbox.countDocuments({ grievanceId: id, event: "escalated" })).toBe(12);

    // Sweeping again changes nothing
    expect((await svc.runSweep()).escalated).toBe(0);
  });

  it("4. a contractor cannot reach another company's grievance or any internal note", async () => {
    const xyz = await user("xyz@contractor.test"); // XYZ Constructions
    const abc = await user("abc@contractor.test"); // ABC Infra, who raised it

    await expect(svc.loadVisible(xyz, id)).rejects.toMatchObject({ status: 404 });
    await expect(svc.performAction(xyz, id, { action: "comment", body: "hello" })).rejects.toMatchObject({ status: 404 });

    const g = await svc.loadVisible(abc, id);
    const [messages, files, history] = await Promise.all([svc.listMessages(abc, g), svc.listAttachments(abc, g), svc.listHistory(abc, g)]);
    expect(messages.some((m) => m.internal)).toBe(false);
    expect(files.some((f) => f.internal)).toBe(false);
    expect(JSON.stringify([messages, files, history])).not.toContain("PANEL-SECRET");
    expect(JSON.stringify(files)).not.toContain("recovery-memo");

    // The officer does see it
    const pe1 = await user("pe1@portal.test");
    expect((await svc.listMessages(pe1, g)).some((m) => m.internal && m.body.includes("PANEL-SECRET"))).toBe(true);
  });
});
