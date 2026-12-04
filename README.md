# RoadDesk: Contractor Grievance Portal

Contractors on a highway project raise grievances against the client: an unpaid running bill, an RFI nobody inspected, land not handed over, a drawing stuck in review. Each grievance is routed to an officer and gets a deadline counted in **working days**. If the deadline passes, the grievance **escalates on its own**, from the package engineer to the project director to the chief engineer, and is marked **breached** if the last level also misses it.

Built with Next.js 16 and MongoDB, deployable to Vercel.

[![CI](https://github.com/Anmol-rocket/RoadDesk-Contractor-Grievance-Portal/actions/workflows/ci.yml/badge.svg)](https://github.com/Anmol-rocket/RoadDesk-Contractor-Grievance-Portal/actions/workflows/ci.yml) ![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs) ![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-driver%206-47a248?logo=mongodb&logoColor=white) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-38bdf8?logo=tailwindcss&logoColor=white) ![Vitest](https://img.shields.io/badge/tested%20with-Vitest-6e9f18?logo=vitest&logoColor=white)

<p align="center">
  <img src="docs/screenshots/grievance-officer.png" alt="A grievance as the project director sees it: deadline ring with 25 hours left, original and current deadlines, the officer chain showing the Level 1 engineer missed his deadline, and the conversation." width="100%">
</p>

<p align="center"><sub>A grievance escalated to the project director: the ring shows the time left at her level, the officer chain records who missed their deadline, and the contractor has disputed the first resolution.</sub></p>

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [How it works, in one page](#how-it-works-in-one-page)
- [Requirements coverage](#requirements-coverage)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Known limitations](#known-limitations)

## What it does

| Who | What they can do |
|---|---|
| **Contractor** | Raise a grievance against a package with category, amount, reference and files. See only their own company's grievances. Answer information requests, accept or dispute a resolution, and rate the handling. |
| **Level 1: package engineer** | Acknowledge, review, ask the contractor for information (this pauses the clock), add internal notes, and resolve with a written reply. |
| **Level 2: project director / Level 3: chief engineer** | Receive grievances when the level below misses a deadline, and handle them the same way. |
| **Admin** | Manage users, packages, the routing table, holidays and officer leave. Choose the assignment variant, read the full audit log, and move the test clock. |

Every status change and escalation writes an email and an in-app message to an outbox. The dashboard shows open grievances by level and category, ageing in working days, breach rate per officer and average resolution time.

## Screenshots

| | |
|---|---|
| ![Grievance list with deadline rings, status, level and time left](docs/screenshots/grievances.png) | ![Raising a grievance that matches an earlier one: the form offers to add it to the earlier grievance](docs/screenshots/raise-duplicate.png) |
| **Grievance list.** Each ring shows how much of the current SLA window is left. | **Duplicate check.** A similar subject on the same package and category is caught while typing. |
| ![Dashboard with summary, open grievances by category stacked by level, ageing and breach rate per officer](docs/screenshots/dashboard.png) | ![Test clock showing a jump of one week that escalated four grievances and breached one](docs/screenshots/test-clock.png) |
| **Dashboard.** Breach rate per officer and ageing in working days. | **Test clock.** One jump forward a week: four grievances escalated, one breached. |
| ![The contractor's view of a grievance whose deadline moved forward after a pause](docs/screenshots/grievance-contractor.png) | ![Routing table: package and category to an officer at each level, edited inline](docs/screenshots/routing.png) |
| **Clock pause.** The original deadline is struck through and the new one shown, with the working days it moved. | **Routing.** Changes apply to new grievances only. |

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="Dashboard in dark mode" width="62%">
  &nbsp;
  <img src="docs/screenshots/phone-grievance.png" alt="A grievance on a phone" width="17%">
  <img src="docs/screenshots/phone-list.png" alt="The grievance list on a phone" width="17%">
</p>

More in [docs/DESIGN.md](docs/DESIGN.md).

## Quick start

Requirements: Node.js 20 or newer, and a MongoDB database (a free MongoDB Atlas cluster works).

```bash
git clone https://github.com/Anmol-rocket/RoadDesk-Contractor-Grievance-Portal.git
cd RoadDesk-Contractor-Grievance-Portal
npm install
cp .env.example .env.local     # set MONGODB_URI and AUTH_SECRET
npm run dev                    # http://localhost:3000
```

On an empty database the app opens a setup screen. Click **Load demo data**, or run `npm run seed`. Every demo password is `demo1234`.

| Email | Role |
|---|---|
| `abc@contractor.test` | Contractor, ABC Infra Pvt Ltd, package PKG-01 |
| `xyz@contractor.test` | Contractor, XYZ Constructions Ltd, package PKG-02 |
| `pe1@portal.test` / `pe2@portal.test` | Level 1, package engineers for PKG-01 / PKG-02 |
| `pd@portal.test` | Level 2, project director |
| `ce@portal.test` | Level 3, chief engineer |
| `admin@portal.test` | Admin |

A step-by-step setup for Windows, Atlas and Vercel is in [run_guide.md](run_guide.md).

## How it works, in one page

```mermaid
flowchart LR
    C([Contractor]) -->|raises| G[Grievance]
    G -->|routing table:<br/>package + category| L1[Level 1<br/>package engineer<br/>ack 2 wd, resolve 7 wd]
    L1 -->|deadline missed| L2[Level 2<br/>project director<br/>5 wd]
    L2 -->|deadline missed| L3[Level 3<br/>chief engineer<br/>5 wd]
    L3 -->|deadline missed| B[[Breached]]
    L1 & L2 & L3 -->|written reply| R[Resolved]
    R -->|contractor accepts,<br/>or 10 wd with no reply| X([Closed])
    R -->|disputed within 10 wd| L1
```

- **Working days** skip Sundays, the 2nd and 4th Saturdays, and the holidays stored in the database. All times are IST. A grievance raised after 18:00 counts from the next working day. A deadline falls at the end of its last working day. See the [worked examples](docs/HOW-IT-WORKS.md#working-days).
- **Clock pause.** While a grievance is *Awaiting contractor*, its clock stops. When the contractor replies, the deadline moves forward by the working days that passed. Both the original and the current deadline are stored and shown.
- **Escalation** is done by a sweep that finds every grievance whose running deadline has passed. It runs from a scheduled job, on page loads, and before anyone acts on a grievance. All state lives in MongoDB, so a server restart loses nothing.
- **Never twice:** each escalation is a compare-and-set on the grievance's `version`, so when several server copies race, exactly one update wins. Notification and audit rows carry deterministic unique keys, so they cannot be duplicated either. See [ARCHITECTURE.md](docs/ARCHITECTURE.md#escalation-exactly-once).
- **The test clock** is an offset stored in MongoDB. Every timestamp in the app goes through one `now()` function, so jumping a week ahead moves deadlines, escalations, notifications and the audit trail together, on every server copy.

## Requirements coverage

| # | Requirement | Where |
|---|---|---|
| 1 | Routing table (category + package → officer per level), editable; changes apply to new grievances only | [`app/(app)/admin/routing`](app/%28app%29/admin/routing), officers copied onto the grievance at creation ([`lib/grievances.ts`](lib/grievances.ts)) |
| 2 | Working-day SLA: L1 ack 2 / resolve 7, L2 and L3 5 each; Sundays, 2nd/4th Saturdays, DB holidays; IST; after 18:00 counts from next day | [`lib/workcal.ts`](lib/workcal.ts), [`lib/sla.ts`](lib/sla.ts) |
| 3 | Clock pause while awaiting the contractor; deadline moves by paused working days; original and current shown | `planResume` in [`lib/sla.ts`](lib/sla.ts), deadlines panel on the grievance page |
| 4 | Automatic escalation, survives restarts, never twice with two servers | `runSweep` in [`lib/grievances.ts`](lib/grievances.ts), [`/api/cron/escalate`](app/api/cron/escalate/route.ts) |
| 5 | Test clock in dev mode; all deadlines and escalations use it | [`lib/clock.ts`](lib/clock.ts), [`app/(app)/admin/clock`](app/%28app%29/admin/clock) |
| 6 | Internal notes and attachments never reach a contractor through any screen, API or export | filtered in every query: `listMessages`, `listAttachments`, `listHistory`, attachment route, Excel export |
| 7 | Duplicate check: same contractor, package, category, similar subject, 30 days; offer to link | [`lib/similarity.ts`](lib/similarity.ts), `findDuplicates` |
| 8 | Outbox (email + in-app) for every status change and escalation; Notifications screen | [`lib/notify.ts`](lib/notify.ts), [`app/(app)/notifications`](app/%28app%29/notifications) |
| 9 | Dashboard: open by level and category, ageing buckets, breach rate per officer, average resolution in working days | [`lib/stats.ts`](lib/stats.ts), [`app/(app)/dashboard`](app/%28app%29/dashboard) |
| 10 | Audit trail (who, what, old, new, when) and tests for the calculator and escalation | [`lib/audit.ts`](lib/audit.ts), [`tests/`](tests) |
| ★ | Acknowledgement letter PDF, satisfaction rating, Excel export | [`lib/exporters.ts`](lib/exporters.ts) |
| A–D | All four variants, switchable in Settings | [docs/HOW-IT-WORKS.md#variants](docs/HOW-IT-WORKS.md#variants) |

## Tests

```bash
npm test             # unit and database suites
npm run test:e2e     # build, then the panel scenario against real servers
```

| Suite | Tests | What it proves |
|---|---:|---|
| `tests/workcal.test.ts` | 26 | Sundays, 2nd/4th Saturdays, holidays, the 18:00 rule, IST vs UTC, pauses, working-hours mode |
| `tests/sla.test.ts` | 18 | Deadlines per level, escalation timing, breach, no escalation while paused, variants A and C, duplicate matching |
| `tests/escalation.db.test.ts` | 8 | Against MongoDB: L1→L2→L3→breached on the test clock, **eight parallel sweeps escalate once**, pause and resume, routing isolation, leave alternates, internal-note privacy, auto-close |
| `tests/panel.db.test.ts` | 4 | The panel's script: Friday 17:00 before a Monday holiday, a 2-day pause moving the deadline by exactly 2, one escalation per level across a restart, a contractor blocked from another company's grievance and internal notes |
| `tests/sample.db.test.ts` | 7 | The sample history loads cleanly on every day of the week |
| `tests/e2e/panel.e2e.test.ts` | 4 | The same panel script over HTTP only, against real `next start` servers: really restarted, then **two servers** racing the cron endpoint |

The latest results, and how the database suite runs, are in [docs/TESTING.md](docs/TESTING.md). [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs type-checking, every suite against a real MongoDB 7, a production build and the end-to-end scenario on every push.

## Project structure

```
app/
  (app)/                 signed-in screens: grievances, dashboard, notifications, admin/*
  api/                   REST endpoints (grievances, actions, exports, admin, cron)
  login/, setup/         sign-in and first-run setup
lib/
  workcal.ts             working-day and working-hour calculator (pure)
  sla.ts                 SLA rules: create, escalate, pause/resume, reopen (pure)
  grievances.ts          services: create, actions, visibility, escalation sweep
  clock.ts               application clock and test clock
  audit.ts, notify.ts    audit trail and outbox
  stats.ts, exporters.ts dashboard figures, Excel register, PDF letter
  similarity.ts          duplicate detection
components/              ui.tsx, controls.tsx (sheets, alerts, switches), icons.tsx
tests/                   Vitest suites
scripts/seed.ts          demo data
docs/                    architecture, how it works, database, API, testing, design
```

About 6,700 lines of TypeScript. The rules (`workcal.ts`, `sla.ts`, `ring.ts`, `similarity.ts`) are pure functions with no database access. That is why most of the behaviour can be unit-tested.

## Deployment

The app runs on Vercel with MongoDB Atlas. In short:

1. Create an Atlas cluster and allow access from `0.0.0.0/0`.
2. Import the repository into Vercel and set `MONGODB_URI`, `MONGODB_DB`, `AUTH_SECRET`, `CRON_SECRET` and, for a demo deployment, `ENABLE_TEST_CLOCK=true`.
3. Open the site and load the demo data.
4. Add the `APP_URL` and `CRON_SECRET` repository secrets on GitHub. [`.github/workflows/escalation-cron.yml`](.github/workflows/escalation-cron.yml) then runs the escalation check every five minutes; Vercel's free plan only allows a daily cron.

Full steps: [run_guide.md](run_guide.md). Topology: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#deployment).

## Documentation

| Document | Contents |
|---|---|
| [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) | Lifecycle, working-day rules with worked examples, pause, escalation, reopen, variants, duplicates, notifications |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Components, request flow, the escalation engine, concurrency, the clock, security, deployment, design decisions |
| [docs/DATABASE.md](docs/DATABASE.md) | Every collection, field and index, with example documents and an ER diagram |
| [docs/API.md](docs/API.md) | Every endpoint with role, request and response |
| [docs/TESTING.md](docs/TESTING.md) | How to run the tests, what each covers, the latest results, and the browser walkthrough |
| [docs/DESIGN.md](docs/DESIGN.md) | Design system: type, colour, components, the deadline ring, dark mode, phones, accessibility |
| [run_guide.md](run_guide.md) | Setup on Windows, Atlas, Vercel, the cron job, and troubleshooting |

## Known limitations

- **Email is not sent.** Messages go to the outbox collection and the Notifications screen, as the brief asks. A mail worker would read `outbox` rows with `status: "queued"`.
- **Attachments are stored in MongoDB.** Vercel has no persistent disk and limits a request to about 4.5 MB, so uploads are capped at 4 MB per request. A production system would put files in object storage.
- **Vercel's free plan runs crons once a day.** The included GitHub Actions workflow calls the sweep every five minutes, and page loads also trigger it. On Vercel Pro you can set the cron in `vercel.json` to every five minutes instead.
- **Duplicate detection is a heuristic:** word overlap, character bigrams, matching reference numbers and a few synonyms. The contractor can always submit anyway, and the officer sees the linked submission.
- **Festival holidays move every year.** The demo data only has the fixed-date national holidays. An admin adds the rest.
