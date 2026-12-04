# Testing

- [Running the tests](#running-the-tests)
- [What is covered](#what-is-covered)
- [The panel scenario](#the-panel-scenario)
- [Sample data](#sample-data)
- [Latest results](#latest-results)
- [Browser walkthrough](#browser-walkthrough)
- [Continuous integration](#continuous-integration)
- [Manual checks for the panel](#manual-checks-for-the-panel)

---

## Running the tests

```bash
npm test             # all suites, once
npm run test:watch   # re-run on save
npm run typecheck    # TypeScript, no emit
npm run test:e2e     # builds the app, then runs the panel scenario against real servers over HTTP
```

The **unit suites** need nothing but Node.

The **database suites** (`tests/escalation.db.test.ts`, `tests/panel.db.test.ts`, `tests/sample.db.test.ts`) need a MongoDB, and find one in this order:

1. `MONGODB_TEST_URI`, if set. They use the databases `gp_test`, `gp_panel` and `gp_sample` there and **wipe them**, so never point it at real data.
2. Otherwise it starts a temporary single-node replica set with `mongodb-memory-server`, which downloads a `mongod` binary (about 100 MB) the first time.
3. If neither is possible, for example offline, the suite is **skipped** with a warning rather than failing the run.

```bash
# PowerShell: run the database suite against a local or Atlas test database
$env:MONGODB_TEST_URI="mongodb://localhost:27017"
npm test
```

The **end-to-end suite** (`tests/e2e/panel.e2e.test.ts`) needs a built app (`npm run test:e2e` builds it first). It uses `E2E_MONGODB_URI` or `MONGODB_TEST_URI` (database `gp_e2e`, dropped first), otherwise an in-memory MongoDB. Set `E2E_INSTANCES=1` to run one server instead of two.

## What is covered

The rules are pure functions, so most behaviour is tested without a database. The database suite then checks the same behaviour end to end through the service layer, the way the app runs it.

| Requirement | Tests |
|---|---|
| Sundays, 2nd/4th Saturdays and DB holidays are skipped | `working dates › …` (4) |
| IST, not UTC | `uses IST dates, not UTC` |
| After 18:00 counts from the next working day; exactly 18:00 counts the same day | `day-mode deadlines › …` (9) |
| Pause: same-day costs nothing, weekends and holidays don't count, deadline moves, original kept, met deadlines don't move | `pauses › …` (5), `pause and resume › …` |
| L1 ack 2 / resolve 7; L2 and L3 5 each; fresh deadline on escalation | `creation › …`, `escalation rules › …` |
| No escalation before or exactly at the deadline, or while paused, resolved or closed | `escalation rules › …` |
| Breach after Level 3 | `after Level 3 it is a breach`, DB `L1 -> L2 -> L3 -> Breached` |
| **Escalation never happens twice, even with parallel servers** | DB `never escalates twice, even with several sweeps running at once`: 8 concurrent sweeps → 1 escalation, 1 audit row per field, 6 outbox rows |
| Escalation survives restarts | DB suite: every escalation is driven only by state in MongoDB, with no in-process timers |
| Routing changes affect new grievances only | DB `routing changes only affect new grievances` |
| Internal notes and files never reach the contractor | DB `internal notes never reach the contractor`: messages, files, history and outbox |
| Duplicate detection | `duplicate subjects › …` (3), DB `flags a duplicate within 30 days` |
| Auto-close after 10 working days | DB `auto-closes a resolved grievance after 10 working days` |
| Variant A | `creation › Variant A …` (3) |
| Variant B | `hours mode › …` (6) |
| Variant C | `reopen › Variant C …` (2), `without Variant C repeated disputes are allowed` |
| Variant D | DB `Variant D: grievance arriving while the officer is on leave goes to the alternate` |
| The panel's scenario, step by step | `panel scenario › …` (4) in the service layer, and again over HTTP against real servers in `panel scenario over HTTP › …` (4) |
| Sample data loads on any day of the week | `sample data › loads every step when run on …` (7) |

## The panel scenario

The evaluation panel's script is automated twice. `tests/panel.db.test.ts` runs it through the service layer, which is fast and shows each rule. `tests/e2e/panel.e2e.test.ts` runs it the way the panel would: it starts the built app with `next start`, signs in with real cookies, and uses only the HTTP API.

| Step | What the test does | What it checks |
|---|---|---|
| 1 | Adds Monday 14 December 2026 as a holiday. Sets the test clock to **Friday 11 December, 17:00 IST**. `abc` raises a payment grievance on PKG-01. | Saturday 12 (2nd Saturday), Sunday 13 and Monday 14 are skipped. Acknowledge by **end of Wed 16 Dec**, resolve by **end of Tue 22 Dec**. |
| 2 | Tue 15 Dec: `pe1` acknowledges, starts review, adds an internal note with a file, then asks for information. Thu 17 Dec: `abc` replies. | The pause is **2 working days** (Wed 16 and Thu 17). Original deadline 22 Dec is kept; the new one is **end of Thu 24 Dec**, exactly 2 working days later. The met acknowledgement deadline does not move. |
| 3 | Jumps to Mon 28 Dec without sweeping, then fires six `/api/cron/escalate` calls at once. Stops the server and starts **two fresh copies** on the same database. Jumps to Tue 5 Jan 2027 and fires five cron calls at **each** server at once. Then fires one more round. | Level 2 after the first jump, Level 3 after the second. Assignments read L1 escalated, L2 escalated, L3 open. History has **exactly one** `escalated_to_level_2` and one `escalated_to_level_3` row. The extra round changes nothing. |
| 4 | Signed in as `xyz` (XYZ Constructions), requests ABC's grievance, its acknowledgement letter, the internal note's file, and posts a comment. Then, as `abc`, reads the grievance and the file. Tries admin and cron endpoints as a contractor. | Every `xyz` request gets **404**, and the grievance is not in `xyz`'s list. `abc` gets the grievance but the raw JSON contains neither the note's text nor the file name, and the file itself is **404**. `/api/admin/users` is **403**, `/api/cron/escalate` is **401**. |

The clock is moved with `"sweep": false` so that the escalations are done by the scheduled job racing itself on several servers, not by the clock screen. A 404 rather than 403 is deliberate: a contractor cannot even learn that another company's grievance exists.

## Sample data

**Load demo data** on the setup screen, and `npm run seed`, add nine grievances with seven weeks of history on top of the users, packages and routing: escalations, a pause and reply, internal notes, a resolution that was disputed, a linked duplicate, a rated closure, an auto-closed one and one breach. Everything is built by the real service functions with the clock pinned in the past, so the audit trail, outbox and deadlines are what the app would have produced. `npm run seed -- --empty` loads only the configuration.

`tests/sample.db.test.ts` loads the history on each day from Monday to Sunday and checks that no step was skipped.

## Latest results

Recorded on 5 December 2026 with Node 22.23 and Vitest 5.1.2.

### Unit suites

```
✓ tests/sla.test.ts > creation > Level 1: acknowledge in 2 and resolve in 7 working days
✓ tests/sla.test.ts > creation > Variant A: over ₹25 lakh starts at Level 2 with 5 working days
✓ tests/sla.test.ts > creation > Variant A: exactly ₹25 lakh stays at Level 1
✓ tests/sla.test.ts > creation > Variant A off: amount is ignored
✓ tests/sla.test.ts > escalation rules > nothing before or exactly at the deadline
✓ tests/sla.test.ts > escalation rules > missed acknowledgement moves to Level 2 with a fresh 5-day deadline
✓ tests/sla.test.ts > escalation rules > acknowledged on time but not resolved: escalates on the 7-day deadline
✓ tests/sla.test.ts > escalation rules > never escalates while paused, resolved or closed
✓ tests/sla.test.ts > escalation rules > after Level 3 it is a breach
✓ tests/sla.test.ts > pause and resume > shifts the current deadline and keeps the original
✓ tests/sla.test.ts > reopen > goes back to the level that resolved it
✓ tests/sla.test.ts > reopen > is refused after the dispute window
✓ tests/sla.test.ts > reopen > Variant C: second dispute goes straight to Level 3 with 3 working days
✓ tests/sla.test.ts > reopen > Variant C: no third dispute
✓ tests/sla.test.ts > reopen > without Variant C repeated disputes are allowed
✓ tests/sla.test.ts > duplicate subjects > matches reworded subjects
✓ tests/sla.test.ts > duplicate subjects > treats different bill numbers as different grievances
✓ tests/sla.test.ts > duplicate subjects > does not match unrelated subjects
✓ tests/workcal.test.ts > working dates > skips Sundays
✓ tests/workcal.test.ts > working dates > skips only the 2nd and 4th Saturdays
✓ tests/workcal.test.ts > working dates > skips holidays from the database
✓ tests/workcal.test.ts > working dates > uses IST dates, not UTC
✓ tests/workcal.test.ts > day-mode deadlines > counts from the submission day when raised before 18:00
✓ tests/workcal.test.ts > day-mode deadlines > treats exactly 18:00 as same-day
✓ tests/workcal.test.ts > day-mode deadlines > counts from the next working day when raised after 18:00
✓ tests/workcal.test.ts > day-mode deadlines > after 18:00 on a Friday before a 2nd Saturday starts on Monday
✓ tests/workcal.test.ts > day-mode deadlines > raised on a Sunday starts on Monday
✓ tests/workcal.test.ts > day-mode deadlines > jumps over a 2nd Saturday and Sunday
✓ tests/workcal.test.ts > day-mode deadlines > counts a 3rd Saturday as a working day
✓ tests/workcal.test.ts > day-mode deadlines > skips a holiday, a 4th Saturday and a Sunday in one stretch
✓ tests/workcal.test.ts > day-mode deadlines > submission on a holiday counts from the next working day
✓ tests/workcal.test.ts > pauses (Awaiting contractor) > same-day pause and reply costs nothing
✓ tests/workcal.test.ts > pauses (Awaiting contractor) > counts working days paused
✓ tests/workcal.test.ts > pauses (Awaiting contractor) > does not count weekends or holidays while paused
✓ tests/workcal.test.ts > pauses (Awaiting contractor) > moves the deadline forward by the paused working days
✓ tests/workcal.test.ts > pauses (Awaiting contractor) > extends across a holiday
✓ tests/workcal.test.ts > hours mode (Variant B: 09:30–18:00) > adds working minutes across days
✓ tests/workcal.test.ts > hours mode (Variant B: 09:30–18:00) > after 18:00 starts at 09:30 next working day
✓ tests/workcal.test.ts > hours mode (Variant B: 09:30–18:00) > before 09:30 starts at 09:30 the same day
✓ tests/workcal.test.ts > hours mode (Variant B: 09:30–18:00) > skips non-working days
✓ tests/workcal.test.ts > hours mode (Variant B: 09:30–18:00) > measures paused working minutes
✓ tests/workcal.test.ts > hours mode (Variant B: 09:30–18:00) > extends a deadline sitting on 18:00 into the next day
✓ tests/workcal.test.ts > ageing > counts working days since submission
✓ tests/workcal.test.ts > ageing > buckets

 Tests  44 passed (44)
```

### Database suite

```
✓ tests/escalation.db.test.ts > escalation (MongoDB) > escalates L1 -> L2 -> L3 -> Breached as the test clock moves
✓ tests/escalation.db.test.ts > escalation (MongoDB) > never escalates twice, even with several sweeps running at once
✓ tests/escalation.db.test.ts > escalation (MongoDB) > does not escalate while awaiting the contractor, and shifts the deadline on reply
✓ tests/escalation.db.test.ts > escalation (MongoDB) > routing changes only affect new grievances
✓ tests/escalation.db.test.ts > escalation (MongoDB) > Variant D: grievance arriving while the officer is on leave goes to the alternate
✓ tests/escalation.db.test.ts > escalation (MongoDB) > internal notes never reach the contractor
✓ tests/escalation.db.test.ts > escalation (MongoDB) > auto-closes a resolved grievance after 10 working days
✓ tests/escalation.db.test.ts > escalation (MongoDB) > flags a duplicate within 30 days

 Tests  8 passed (8)
```

> **How this run was made.** The development environment where these results were recorded could not download a `mongod` binary. So the database suites, and the database behind the end-to-end servers, ran against an in-memory, MongoDB-compatible query engine with the same driver API, including unique and partial indexes and conditional updates. The [CI workflow](#continuous-integration) runs the identical suites against a real **MongoDB 7** service container on every push. `npm test` on a machine with internet access uses a real `mongod` through `mongodb-memory-server`.

### Panel scenario, service layer

```
✓ tests/panel.db.test.ts > panel scenario > 1. a grievance raised Friday 17:00 before a Monday holiday gets the right deadlines
✓ tests/panel.db.test.ts > panel scenario > 2. two working days on Awaiting contractor move the deadline by exactly 2
✓ tests/panel.db.test.ts > panel scenario > 3. exactly one escalation per level, across a restart and with sweeps racing
✓ tests/panel.db.test.ts > panel scenario > 4. a contractor cannot reach another company's grievance or any internal note

 Tests  4 passed (4)
```

### Panel scenario, end to end over HTTP

```
✓ tests/e2e/panel.e2e.test.ts > panel scenario over HTTP > 1. Friday 17:00 before a Monday holiday: deadlines skip the weekend and the holiday
✓ tests/e2e/panel.e2e.test.ts > panel scenario over HTTP > 2. two working days on Awaiting contractor move the deadline by exactly 2
✓ tests/e2e/panel.e2e.test.ts > panel scenario over HTTP > 3. past the deadline, restart, 1 server, past again: one escalation per level
✓ tests/e2e/panel.e2e.test.ts > panel scenario over HTTP > 4. through the API, a contractor cannot reach another company's grievance or an internal note

 Tests  4 passed (4)
```

This run used one server after the restart (`E2E_INSTANCES=1`), because the development environment's stand-in database cannot be shared between processes. CI runs it with the default two servers against MongoDB 7.

### Sample data

```
✓ tests/sample.db.test.ts > sample data > loads every step when run on 2027-02-01 … 2027-02-07 (7 tests)

 Tests  7 passed (7)
```

### Production build

`next build` compiles the app with no type errors and produces all 40 routes.

## Browser walkthrough

Besides the suites, the full flow was driven through the real UI in Chrome with Playwright. Each step signs in as a different user and uses only buttons a person would use:

| # | As | Step | Result |
|---|---|---|---|
| 1 | Contractor | Starts typing "Payment of RA bill 14 still pending" | The *Similar grievance* section offers *Add to this one* for GRV-2026-00002 |
| 2 | Contractor | Raises "Toll plaza land at Km 538 not handed over" with ₹40 lakh | Created as GRV-2026-00008, with the banner "Ravi Kumar has been notified" |
| 3 | Package engineer | *Acknowledge*, then *Ask for information* | Status Awaiting contractor; the ring and banner show the clock paused |
| 4 | Contractor | *Send information* | Status Under review. The acknowledgement deadline was already met, so it stays put. The same-day pause adds **0 working days**. |
| 5 | Admin | *Test clock › +1 week* | Log: **"4 escalated, 1 breached"** across the demo data |
| 6 | Admin | Opens the new grievance | Still with Ravi Kumar at Level 1: its 7-day resolution deadline, 15 December, has not passed |
| 7 | Admin | *Back to real time* | Clock reset |

No browser console errors were recorded in any step. The screens were also checked in light mode, dark mode and at phone width (390 px). The screenshots in [DESIGN.md](DESIGN.md) are from those runs.

## Continuous integration

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push and pull request: install, type-check, every suite against a **MongoDB 7** service container, a production build, then the end-to-end panel scenario against two copies of the built server.

```yaml
services:
  mongo:
    image: mongo:7
    ports: ["27017:27017"]
steps:
  - run: npm ci
  - run: npm run typecheck
  - run: npm test
    env: { MONGODB_TEST_URI: "mongodb://localhost:27017" }
  - run: npm run build
  - run: npx vitest run -c vitest.e2e.config.mts
    env: { E2E_MONGODB_URI: "mongodb://localhost:27017" }
```

## Manual checks for the panel

A ten-minute script that exercises every requirement on a fresh database with the demo data loaded. Use two browser windows, one of them private, to be two people at once.

| Requirement | Do this | Expect |
|---|---|---|
| Routing | Admin › Routing: change PKG-01 *Payment delay* Level 1 to Arjun Mehta, then raise a payment grievance as `abc` | The new one goes to Arjun Mehta. Older ones stay with Ravi Kumar. |
| 18:00 rule | Admin › Test clock › set a weekday 18:30, then raise a grievance | Acknowledge-by is two working days after the **next** day |
| Pause | As `pe1`, *Ask for information*. Jump +3 days. Reply as `abc`. | Deadlines show the original struck through and the new one, moved by the working days paused |
| Escalation | Jump +1 week | The log shows escalations. The officer chain shows "Missed the deadline. Escalated". |
| Breach | Jump +2 weeks twice | Red ring, *Breached* tag, red banner. Admins notified. |
| Never twice | Admin › Test clock › *Check deadlines now* several times | Nothing escalates again. Audit log shows each escalation once. |
| Private notes | As `pe1`, add an internal note with a file. Open the same grievance as `abc` and download the Excel register. | Neither the note nor the file appears anywhere for the contractor |
| Duplicates | As `abc`, start a subject similar to an existing one on the same package and category | The *Similar grievance* section appears; *Add to this one* adds to it |
| Notifications | Open Notifications as each user | Grouped by day; the *Email outbox* tab shows the email rows |
| Dashboard | Open Dashboard as admin | Open by level and category, ageing, breach rate per officer, average resolution |
| Audit | Admin › Audit log | Every change, with who, field, before, after and when |
| Variants | Admin › Settings: turn one on and repeat the relevant step | See [HOW-IT-WORKS.md](HOW-IT-WORKS.md#variants) |
