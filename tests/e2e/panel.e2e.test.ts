/**
 * The evaluation panel's scenario, end to end, against real server processes and only through
 * the HTTP API, the same way a browser or `curl` would use it.
 *
 *   npm run test:e2e      (builds the app first)
 *
 * The test starts `next start` itself, so it can really restart the server, and then run two
 * copies of it at once against the same database. The database is E2E_MONGODB_URI or
 * MONGODB_TEST_URI if set (database gp_e2e there is dropped first), otherwise a temporary
 * in-memory MongoDB that outlives the servers.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import type { MongoMemoryReplSet } from "mongodb-memory-server";

const ROOT = path.resolve(import.meta.dirname, "../..");
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const CRON_SECRET = "e2e-cron-secret";
const INSTANCES = Number(process.env.E2E_INSTANCES ?? 2);
const PORTS = [3901, 3902];

let mem: MongoMemoryReplSet | null = null;
let mongoUri = process.env.E2E_MONGODB_URI ?? process.env.MONGODB_TEST_URI ?? "";
const servers = new Map<number, ChildProcess>();

// ---------------------------------------------------------------- servers

async function startServer(port: number) {
  const proc = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(port)], {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_ENV: "production",
      MONGODB_URI: mongoUri,
      MONGODB_DB: "gp_e2e",
      AUTH_SECRET: "e2e-auth-secret",
      CRON_SECRET,
      ENABLE_TEST_CLOCK: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  proc.stdout?.on("data", (d) => (log += d));
  proc.stderr?.on("data", (d) => (log += d));
  servers.set(port, proc);
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/login`, { redirect: "manual" });
      if (r.status < 500) return;
    } catch {
      /* not listening yet */
    }
    if (proc.exitCode !== null) throw new Error(`Server on ${port} exited:\n${log}`);
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server on ${port} did not start:\n${log}`);
}

async function stopServer(port: number) {
  const proc = servers.get(port);
  if (!proc) return;
  const exited = new Promise((r) => proc.once("exit", r));
  proc.kill();
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
  servers.delete(port);
}

// ---------------------------------------------------------------- API client with a cookie jar

class Client {
  cookie = "";
  constructor(public port: number) {}
  async login(email: string) {
    const r = await this.req("POST", "/api/auth/login", { email, password: "demo1234" });
    expect(r.status, `login ${email}`).toBe(200);
    return this;
  }
  async req(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const init: RequestInit = { method, headers: { ...headers, ...(this.cookie ? { cookie: this.cookie } : {}) }, redirect: "manual" };
    if (body instanceof FormData) init.body = body;
    else if (body !== undefined) {
      init.body = JSON.stringify(body);
      (init.headers as Record<string, string>)["content-type"] = "application/json";
    }
    const res = await fetch(`http://127.0.0.1:${this.port}${url}`, init);
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    return res;
  }
  async json<T = any>(method: string, url: string, body?: unknown): Promise<{ status: number; data: T }> {
    const r = await this.req(method, url, body);
    const text = await r.text();
    return { status: r.status, data: (text ? JSON.parse(text) : {}) as T };
  }
  action(id: string, action: string, body = "", file?: { name: string; text: string }) {
    const fd = new FormData();
    fd.set("action", action);
    fd.set("body", body);
    if (file) fd.append("files", new Blob([file.text], { type: "text/plain" }), file.name);
    return this.json("POST", `/api/grievances/${id}/actions`, fd);
  }
  /** Same client, other server: the session cookie works on every copy. */
  on(port: number) {
    const c = new Client(port);
    c.cookie = this.cookie;
    return c;
  }
}

const cron = (port: number) =>
  fetch(`http://127.0.0.1:${port}/api/cron/escalate`, { method: "POST", headers: { authorization: `Bearer ${CRON_SECRET}` } }).then((r) => r.json());

const endOf = (date: string) => new Date(`${date}T23:59:59.999+05:30`).toISOString();
const ist = (date: string, time: string) => `${date}T${time}:00+05:30`;

// ---------------------------------------------------------------- the scenario

const ready = existsSync(path.join(ROOT, ".next", "BUILD_ID"));

describe.skipIf(!ready)("panel scenario over HTTP", () => {
  let admin: Client, abc: Client, xyz: Client, pe1: Client;
  let id = "";
  let internalFileId = "";
  const clock = (at: string, sweep = true) => admin.json("POST", "/api/admin/clock", { set: at, sweep });

  beforeAll(async () => {
    if (!mongoUri) {
      const { MongoMemoryReplSet } = await import("mongodb-memory-server");
      mem = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      mongoUri = mem.getUri();
    } else if (mongoUri.startsWith("mongodb")) {
      // Start from an empty database: this test owns gp_e2e
      const { MongoClient } = await import("mongodb");
      const client = await MongoClient.connect(mongoUri, { serverSelectionTimeoutMS: 3000 }).catch(() => null);
      await client?.db("gp_e2e").dropDatabase();
      await client?.close();
    }
    await startServer(PORTS[0]);
    const seed = await new Client(PORTS[0]).json("POST", "/api/setup/seed");
    expect(seed.status, "database must be empty for this test").toBe(200);
    admin = await new Client(PORTS[0]).login("admin@portal.test");
    abc = await new Client(PORTS[0]).login("abc@contractor.test");
    xyz = await new Client(PORTS[0]).login("xyz@contractor.test");
    pe1 = await new Client(PORTS[0]).login("pe1@portal.test");
    // Monday 14 December 2026 is a holiday. Saturday 12 December is the 2nd Saturday, also off.
    expect((await admin.json("POST", "/api/admin/holidays", { date: "2026-12-14", name: "Panel test holiday" })).status).toBe(200);
  }, 300_000);

  afterAll(async () => {
    if (admin) await admin.on([...servers.keys()][0] ?? PORTS[0]).json("POST", "/api/admin/clock", { reset: true }).catch(() => {});
    for (const port of [...servers.keys()]) await stopServer(port);
    await mem?.stop();
  }, 60_000);

  it("1. Friday 17:00 before a Monday holiday: deadlines skip the weekend and the holiday", async () => {
    await clock(ist("2026-12-11", "17:00"));
    const fd = new FormData();
    const packageId = await packageIdFor(abc, "PKG-01");
    Object.entries({ packageId, category: "Payment delay", subject: "Panel e2e: RA bill 21 unpaid", description: "Raised on a Friday at 17:00.", ignoreDuplicates: "true" }).forEach(([k, v]) => fd.set(k, v));
    const created = await abc.json("POST", "/api/grievances", fd);
    expect(created.status).toBe(200);
    id = created.data.id;

    const { data } = await abc.json("GET", `/api/grievances/${id}`);
    // The test clock keeps ticking after it is set, so allow the few seconds the request took
    const raisedAt = new Date(data.grievance.createdAt).getTime() - new Date(ist("2026-12-11", "17:00")).getTime();
    expect(raisedAt).toBeGreaterThanOrEqual(0);
    expect(raisedAt).toBeLessThan(60_000);
    expect(data.grievance.ack.dueAt).toBe(endOf("2026-12-16")); // Tue 15, Wed 16
    expect(data.grievance.resolve.dueAt).toBe(endOf("2026-12-22")); // 15, 16, 17, 18, 19, 21, 22
  });

  it("2. two working days on Awaiting contractor move the deadline by exactly 2", async () => {
    await clock(ist("2026-12-15", "10:00"));
    for (const a of ["acknowledge", "start_review"]) expect((await pe1.action(id, a)).status).toBe(200);
    expect((await pe1.action(id, "internal_note", "PANEL-SECRET: recovery pending on this bill.", { name: "recovery-memo.txt", text: "PANEL-SECRET" })).status).toBe(200);
    expect((await pe1.action(id, "request_info", "Please send the measurement book pages.")).status).toBe(200);
    const officerView = await pe1.json("GET", `/api/grievances/${id}`);
    internalFileId = officerView.data.attachments.find((a: { internal: boolean }) => a.internal)._id;
    expect(internalFileId).toBeTruthy();

    await clock(ist("2026-12-17", "10:00")); // Wed 16 and Thu 17 pass while paused
    expect((await abc.action(id, "contractor_reply", "Pages attached.")).status).toBe(200);

    const { data } = await abc.json("GET", `/api/grievances/${id}`);
    expect(data.grievance.status).toBe("Under review");
    expect(data.grievance.pauses[0].amount).toBe(2);
    expect(data.grievance.resolve.originalDueAt).toBe(endOf("2026-12-22"));
    expect(data.grievance.resolve.dueAt).toBe(endOf("2026-12-24")); // moved by exactly 2: 23, 24
  });

  it(`3. past the deadline, restart, ${INSTANCES} server${INSTANCES > 1 ? "s" : ""}, past again: one escalation per level`, async () => {
    // Past the deadline. Move the clock without sweeping, then let the scheduled job race itself.
    await clock(ist("2026-12-28", "10:00"), false);
    await new Promise((r) => setTimeout(r, 1200)); // the clock offset is cached for 1 s per process
    await Promise.all(Array.from({ length: 6 }, () => cron(PORTS[0])));
    let g = (await admin.json("GET", `/api/grievances/${id}`)).data.grievance;
    expect(g.level).toBe(2);
    expect(g.resolve.dueAt).toBe(endOf("2027-01-02"));

    // Restart: stop the server, then bring up one or more fresh copies on the same database.
    await stopServer(PORTS[0]);
    for (const port of PORTS.slice(0, INSTANCES)) await startServer(port);
    const ports = PORTS.slice(0, INSTANCES);

    await admin.on(ports[0]).json("POST", "/api/admin/clock", { set: ist("2027-01-05", "10:00"), sweep: false });
    await new Promise((r) => setTimeout(r, 1200));
    await Promise.all(ports.flatMap((p) => Array.from({ length: 5 }, () => cron(p))));

    const { data } = await admin.on(ports[ports.length - 1]).json("GET", `/api/grievances/${id}`);
    g = data.grievance;
    expect(g.level).toBe(3);
    expect(g.breached).toBe(false);
    expect(g.assignments.map((a: { level: number; outcome: string | null }) => [a.level, a.outcome ?? "open"])).toEqual([[1, "escalated"], [2, "escalated"], [3, "open"]]);
    const levelRows = (action: string) => data.history.filter((h: { action: string; field: string }) => h.action === action && h.field === "level").length;
    expect(levelRows("escalated_to_level_2")).toBe(1);
    expect(levelRows("escalated_to_level_3")).toBe(1);

    // One more round of sweeps from every copy changes nothing
    await Promise.all(ports.map((p) => cron(p)));
    const again = (await admin.on(ports[0]).json("GET", `/api/grievances/${id}`)).data;
    expect(again.grievance.assignments).toHaveLength(3);
    expect(again.history.filter((h: { action: string }) => h.action.startsWith("escalated_to")).length).toBe(data.history.filter((h: { action: string }) => h.action.startsWith("escalated_to")).length);
  }, 300_000);

  it("4. through the API, a contractor cannot reach another company's grievance or an internal note", async () => {
    const port = [...servers.keys()][0];
    const other = xyz.on(port); // XYZ Constructions
    const owner = abc.on(port); // ABC Infra, who raised it

    expect((await other.req("GET", `/api/grievances/${id}`)).status).toBe(404);
    expect((await other.req("GET", `/api/grievances/${id}/ack-letter`)).status).toBe(404);
    expect((await other.req("GET", `/api/attachments/${internalFileId}`)).status).toBe(404);
    expect((await other.action(id, "comment", "Can I see this?")).status).toBe(404);
    const list = await other.json("GET", "/api/grievances");
    expect(list.data.grievances.some((g: { _id: string }) => g._id === id)).toBe(false);

    // The owner sees the grievance, but never the internal note or its file
    const res = await owner.req("GET", `/api/grievances/${id}`);
    const raw = await res.text();
    expect(res.status).toBe(200);
    expect(raw).not.toContain("PANEL-SECRET");
    expect(raw).not.toContain("recovery-memo");
    expect((await owner.req("GET", `/api/attachments/${internalFileId}`)).status).toBe(404);

    // And no contractor can use admin endpoints
    expect((await owner.req("GET", "/api/admin/users")).status).toBe(403);
    expect((await owner.req("POST", "/api/cron/escalate")).status).toBe(401);
  });
});

/** The package id comes from the contractor's own "New grievance" form, exactly what a browser would post. */
async function packageIdFor(_c: Client, code: string): Promise<string> {
  const res = await fetch(`http://127.0.0.1:${[...servers.keys()][0]}/grievances/new`, { headers: { cookie: _c.cookie } });
  const html = await res.text();
  const m = html.match(new RegExp(`<option value="([a-f0-9]{24})"[^>]*>${code}`));
  if (!m) throw new Error(`Package ${code} not found on the new-grievance form`);
  return m[1];
}
