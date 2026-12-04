# Architecture

- [Overview](#overview)
- [Layers](#layers)
- [Request flow](#request-flow)
- [The escalation engine](#the-escalation-engine)
- [Escalation exactly once](#escalation-exactly-once)
- [The application clock](#the-application-clock)
- [Optimistic concurrency for user actions](#optimistic-concurrency-for-user-actions)
- [Security and privacy](#security-and-privacy)
- [Deployment](#deployment)
- [Design decisions](#design-decisions)

---

## Overview

```mermaid
flowchart TB
    subgraph Browser
        UI["React pages<br/>server-rendered + small client components"]
    end

    subgraph Vercel["Vercel: serverless Node.js"]
        Pages["App Router pages<br/>app/(app)/*"]
        API["Route handlers<br/>app/api/*"]
        Services["Services<br/>lib/grievances.ts, stats.ts, exporters.ts"]
        Rules["Pure rules<br/>lib/workcal.ts, sla.ts, ring.ts, similarity.ts"]
        Clock["lib/clock.ts<br/>now()"]
    end

    subgraph Atlas["MongoDB Atlas"]
        DB[("grievances, messages, attachments,<br/>outbox, audit, routing, users,<br/>packages, holidays, leaves, settings")]
    end

    Cron["Vercel Cron<br/>daily"] -->|Bearer CRON_SECRET| API
    GHA["GitHub Actions<br/>every 5 min"] -->|Bearer CRON_SECRET| API
    UI -->|HTML / fetch| Pages
    UI -->|JSON, multipart| API
    Pages --> Services
    API --> Services
    Services --> Rules
    Services --> Clock
    Services --> DB
    Clock --> DB
```

A single Next.js application serves both the screens and the API. There is no separate backend and no long-running worker. Everything that must happen "on its own" (escalation, auto-close) runs in short requests that a scheduler triggers. Because every rule is applied idempotently, it doesn't matter which server handles that request, or how many handle it at once.

## Layers

| Layer | Files | Rule |
|---|---|---|
| **Pure rules** | `lib/workcal.ts`, `lib/sla.ts`, `lib/ring.ts`, `lib/similarity.ts` | No I/O and no clock: time is passed in. Each one is unit-tested. |
| **Services** | `lib/grievances.ts`, `lib/stats.ts`, `lib/exporters.ts`, `lib/audit.ts`, `lib/notify.ts`, `lib/config.ts` | Read and write MongoDB. Enforce visibility and permissions. Call the rules with `now()`. |
| **Infrastructure** | `lib/db.ts`, `lib/clock.ts`, `lib/auth.ts`, `lib/http.ts` | Connection pooling and indexes; the application clock; sessions; the error-to-HTTP mapping. |
| **Delivery** | `app/(app)/**` pages, `app/api/**` route handlers | Server components read through services directly. Mutations go through the API, so every write path has one set of checks. |
| **UI kit** | `components/ui.tsx`, `components/controls.tsx`, `components/icons.tsx`, `app/globals.css` | The design system. See [DESIGN.md](DESIGN.md). |

Pages and API handlers never touch collections for grievance data directly. They go through the service functions (`loadVisible`, `listMessages`, `performAction` and so on), which is where visibility rules live.

## Request flow

An officer resolving a grievance:

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (ActionPanel)
    participant R as POST /api/grievances/:id/actions
    participant S as performAction()
    participant E as sweepOne()
    participant M as MongoDB

    B->>R: multipart: action=resolve, body, files
    R->>R: requireUser() reads the session cookie
    R->>S: performAction(user, id, input, files)
    S->>M: loadVisible(user, id) (visibility filter in the query)
    S->>E: escalate first if a deadline has passed
    E->>M: compare-and-set on version (if overdue)
    S->>M: reload, check the user is the current officer
    S->>M: updateOne({_id, version}, {$set ..., $inc: {version: 1}})
    alt someone else changed it first
        M-->>S: matchedCount = 0
        S-->>B: 409 "changed by someone else, reload"
    else
        S->>M: insert message + attachments
        S->>M: insert audit rows (one per changed field)
        S->>M: insert outbox rows (email + in-app per recipient)
        S-->>B: 200 { status: "Resolved" }
        B->>B: router.refresh() re-renders the server components
    end
```

## The escalation engine

```mermaid
flowchart LR
    T1[Vercel Cron] --> SW
    T2[GitHub Actions] --> SW
    T3["Page load<br/>30 s lease"] --> SW
    T4[Test clock change] --> SW
    T5["Opening or acting on<br/>one grievance"] --> S1["sweepOne"]
    SW["runSweep"] --> Q["find nextDueAt < now<br/>(indexed)"]
    Q --> P["planEscalation<br/>pure rule"]
    S1 --> P
    P -->|level 1 or 2| ESC["move up a level<br/>new officer, new deadline"]
    P -->|level 3| BR["mark breached"]
    ESC --> CAS{{compare-and-set<br/>on version}}
    BR --> CAS
    CAS -->|won| SIDE["audit + outbox<br/>with unique keys"]
    CAS -->|lost| SKIP["another server<br/>already did it"]
    SW --> AC["find Resolved and autoCloseAt < now"] --> CAS
```

`runSweep(at)`:

1. Reads the config and the holiday calendar once.
2. Loops over `grievances.find({ nextDueAt: { $lt: now } })`, sorted and in batches of 200. `nextDueAt` is the one deadline that is currently running, or `null` when the clock is stopped, so the query never sees paused, resolved, closed or breached grievances.
3. For each, `planEscalation` (pure) decides: escalate to level *n + 1* with a fresh deadline, or breach.
4. Applies it with a compare-and-set (below).
5. Closes resolved grievances whose `autoCloseAt` has passed, again by compare-and-set.

The new deadline is counted from the moment the sweep runs. That gives the next officer their full SLA even if the scheduler was late.

## Escalation exactly once

The brief requires that escalation *"must never happen twice, even if two copies of the server run at once"*. The design:

**1. Optimistic lock on the grievance.** Every grievance has a `version` counter. An escalation is a single conditional update:

```ts
grievances.updateOne(
  { _id, version: g.version, nextDueAt: g.nextDueAt },   // the state we decided on
  { $set: { level: 2, currentOfficerId, resolve, assignments, nextDueAt, ... },
    $inc: { version: 1 } },
);
```

If two servers read the same overdue grievance and both try to escalate it, MongoDB applies the first update. The second matches nothing because `version` has changed, so `matchedCount === 0`, and that server stops. This needs no transactions and no locks, and works on a standalone MongoDB as well as Atlas.

**2. Side effects only for the winner.** Audit rows and notifications are written only after the update succeeds.

**3. Idempotency keys on side effects.** Escalation audit and outbox rows carry a deterministic `key`, for example `esc:<grievanceId>:v<version>:<field>`, behind a unique partial index. A retried request cannot insert them twice; the duplicate-key error (11000) is caught and ignored.

**4. Nothing in memory.** There are no timers or in-process queues. A server can be killed at any moment; the next sweep from any server picks up where it left off, because the only state is `nextDueAt` in the database.

The database test *"never escalates twice, even with several sweeps running at once"* starts eight `runSweep()` calls concurrently against the same overdue grievance. It asserts exactly one escalation, one `level` audit row, and six outbox rows: three recipients, two channels each.

## The application clock

Every timestamp in the app comes from one function:

```ts
// lib/clock.ts
export async function now(): Promise<Date> {
  return new Date(Date.now() + (await getClockOffset()));
}
```

The offset lives in MongoDB (`settings` document `{ _id: "clock", offsetMs }`), cached for one second per process. Because it is in the database rather than in memory, every server copy agrees on the time. Jumping a week ahead from the admin screen moves deadlines, escalations, auto-close, ageing, notifications and audit timestamps together.

The clock is active in `next dev`. In production it only works when `ENABLE_TEST_CLOCK=true`; otherwise the offset is always 0 and the admin endpoint returns 403.

## Optimistic concurrency for user actions

User actions use the same compare-and-set as escalation. If an officer resolves a grievance at the moment the sweep escalates it, one of the two updates loses:

- If the sweep wins, the officer gets HTTP 409 with "This grievance was changed by someone else (or escalated) a moment ago. Reload and try again."
- If the officer wins, the sweep sees `matchedCount === 0` and skips it.

Before any action, `performAction` also runs `sweepOne` on that grievance. That way an officer cannot resolve a grievance that should already have moved to the next level.

## Security and privacy

| Concern | How it is handled |
|---|---|
| Sign-in | Email and password. Passwords are hashed with bcrypt (cost 10). The session is a JWT signed with HS256 using `AUTH_SECRET`, in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production), valid for 12 hours. Each request reloads the user, so deactivating a user takes effect immediately. |
| Authorisation | `requireUser(...roles)` on every API route and `pageUser(...roles)` on every page. Visibility is applied inside the database query: a contractor sees their company's grievances only, and an officer sees grievances they have been assigned at any level. |
| Acting on a grievance | Only the officer currently holding it, or an admin, can change its status or reply to the contractor. |
| Internal notes | Filtered in the query for contractors on every surface. See [HOW-IT-WORKS.md](HOW-IT-WORKS.md#private-notes). |
| File downloads | Checks the file's `internal` flag **and** that the user can see its grievance. Served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`. |
| Cron endpoint | Requires `Authorization: Bearer $CRON_SECRET`, or an admin session. |
| First-run setup | `POST /api/setup/seed` only works while the users collection is empty, so it cannot be used to wipe or take over a live system. |
| Input | Server-side validation of every field: lengths, categories, amounts, dates. A 4 MB attachment limit. ObjectIds are validated before use. |
| Audit | Every change, by users and by the system, is recorded with the actor, field, old value, new value and time. |

## Deployment

```mermaid
flowchart LR
    Dev[Developer] -->|git push| GH[GitHub repository]
    GH -->|build + deploy| V["Vercel project"]
    GH -. "Actions: every 5 min" .-> CRON["POST /api/cron/escalate"]
    VC[Vercel Cron, daily] -.-> CRON
    V --- CRON
    V -->|MONGODB_URI| A[("MongoDB Atlas")]
    U[Contractors and officers] -->|HTTPS| V
```

| Setting | Purpose |
|---|---|
| `MONGODB_URI`, `MONGODB_DB` | Atlas connection. The client is cached on `globalThis` so warm serverless invocations reuse the pool (`maxPoolSize: 10`). |
| `AUTH_SECRET` | Signs session cookies. Required in production. |
| `CRON_SECRET` | Protects the sweep endpoint. Vercel Cron sends it automatically. |
| `ENABLE_TEST_CLOCK` | `true` only on a demo or evaluation deployment. |

Indexes are created idempotently on the first connection of each server instance ([DATABASE.md](DATABASE.md#indexes)).

## Design decisions

| Decision | Why | Trade-off |
|---|---|---|
| **One Next.js app, no worker** | Vercel has no long-running processes, and the brief needs escalation that survives restarts. A stateless sweep triggered by a scheduler meets both. | Escalation is only as prompt as the scheduler: 5 minutes with GitHub Actions, or the next page load. |
| **`nextDueAt` denormalised** | One indexed field answers "what is overdue now?" for any mix of levels, pauses and variants. It's recomputed by a pure function (`activeDue`) on every write. | It must be kept in step. `commit()` is the only write path for grievance changes and always recomputes it. The sweep also corrects any overdue-looking grievance whose stored value disagrees. |
| **Officers copied at creation** | Routing changes must not affect existing grievances. | Grievances keep the officers they were routed to, even if that officer is later deactivated. They still move: a missed deadline escalates them to the next level, and with Variant D, leave sends them to an alternate. |
| **Compare-and-set instead of transactions** | Works on any MongoDB deployment, with no session plumbing, and is easy to test for races. | Side effects are written after the main update. If a server crashes between the two, a notification can be lost, but never duplicated. |
| **Deadlines at end of day** | Matches how site offices read "within 2 working days". It's easy to explain and to check by hand against a calendar. | A grievance raised at 09:00 and one raised at 17:59 get the same deadline. Variant B gives hour-level precision. |
| **Pure rule functions** | Most behaviour is testable without a database: 44 of 52 tests are pure. | The services pass time and configuration explicitly, which is slightly more verbose. |
| **Attachments in MongoDB** | No extra service to configure for an assignment deployment. | A 16 MB document limit, and Vercel's 4.5 MB request cap. Object storage would be the production choice. |
| **Server components for reads** | Pages render with data on the first response: no loading spinners for content, and less JavaScript sent. | Interactive pieces (composer, filters, sheets) are separate client components. |
