# API

Every screen uses these endpoints, and they work the same from `curl` or a script. Route handlers are in [`app/api`](../app/api).

- **Auth:** a session cookie (`gp_session`) set by `POST /api/auth/login`. The cron endpoint also accepts `Authorization: Bearer $CRON_SECRET`.
- **Errors:** JSON `{ "error": "message" }` with status `400` (invalid input), `401` (not signed in), `403` (role not allowed), `404` (not found or not visible to you), `409` (conflict or duplicate) or `500`.
- **Times:** ISO 8601 in UTC. The UI shows them in IST.
- **Visibility:** every grievance endpoint applies the same rule. A contractor sees their company's grievances, an officer sees grievances they have been assigned at any level, and an admin sees everything. A grievance you can't see returns 404, not 403.

```bash
# Sign in once and keep the cookie
curl -c jar -H 'content-type: application/json' \
  -d '{"email":"pe1@portal.test","password":"demo1234"}' \
  http://localhost:3000/api/auth/login
```

## Contents

| Area | Endpoints |
|---|---|
| [Session](#session) | `POST /api/auth/login`, `POST /api/auth/logout` |
| [Grievances](#grievances) | `GET/POST /api/grievances`, `GET /api/grievances/duplicates`, `GET /api/grievances/:id`, `POST /api/grievances/:id/actions` |
| [Files and exports](#files-and-exports) | `GET /api/attachments/:id`, `GET /api/grievances/:id/ack-letter`, `GET /api/export/register` |
| [Notifications and dashboard](#notifications-and-dashboard) | `GET/POST /api/notifications`, `GET /api/dashboard` |
| [Escalation](#escalation) | `GET/POST /api/cron/escalate` |
| [Admin](#admin) | users, packages, routing, holidays, leaves, settings, clock |
| [Setup](#setup) | `POST /api/setup/seed` |

---

## Session

### `POST /api/auth/login`

```json
{ "email": "abc@contractor.test", "password": "demo1234" }
```

`200 { "ok": true, "role": "contractor" }` and a `gp_session` cookie (httpOnly, 12 hours). `401` for a wrong email or password, or an inactive user.

### `POST /api/auth/logout`

Clears the cookie. `200 { "ok": true }`.

## Grievances

### `GET /api/grievances`

Any signed-in user. Returns up to 500 visible grievances, newest first, as `{ "grievances": [ ... ] }`. Also runs the throttled escalation sweep.

### `POST /api/grievances`

**Contractor only.** `multipart/form-data`:

| Field | Required | Notes |
|---|---|---|
| `packageId` | yes | Must belong to the contractor's company |
| `category` | yes | One of the seven categories |
| `subject` | yes | Up to 200 characters |
| `description` | yes | |
| `amount` | no | Rupees; commas allowed |
| `reference` | no | Bill, RFI or drawing number |
| `files` | no | Repeatable; up to 4 MB per file and about 4 MB per request on Vercel |
| `linkToId` | no | Add to this earlier grievance instead of creating one |
| `ignoreDuplicates` | no | `"true"` to create even if similar grievances exist |

Responses:

```json
// 200: created
{ "linked": false, "id": "6752a1f0c3b2e41d9a8f0008", "number": "GRV-2026-00008" }

// 200: added to an earlier grievance (linkToId)
{ "linked": true, "id": "6752a1f0c3b2e41d9a8f0002", "number": "GRV-2026-00002" }

// 409: similar grievances found
{ "error": "A similar grievance was raised in the last 30 days",
  "duplicates": [ { "id": "...0002", "number": "GRV-2026-00002", "subject": "RA bill 14 unpaid for 60 days",
                    "status": "Under review", "createdAt": "2026-11-09T04:50:00.000Z", "score": 60 } ] }

// 400: no routing for this package and category
{ "error": "No officer is set up for this package and category yet. Please contact the administrator." }
```

### `GET /api/grievances/duplicates?packageId=&category=&subject=`

**Contractor only.** The as-you-type check. Returns `{ "duplicates": [...] }` in the same shape as above. It returns an empty list for subjects under 4 characters.

### `GET /api/grievances/:id`

Returns `{ grievance, messages, attachments, history }`. For contractors, `messages`, `attachments` and `history` contain **no internal items**. They're filtered in the database query. Opening a grievance first escalates it if its deadline has passed.

### `POST /api/grievances/:id/actions`

`multipart/form-data` with `action`, optional `body`, optional `rating` (1–5), and optional repeatable `files`.

| `action` | Who | Allowed when | `body` |
|---|---|---|---|
| `acknowledge` | current officer or admin | Submitted | optional |
| `start_review` | current officer or admin | Acknowledged, Reopened | – |
| `request_info` | current officer or admin | Acknowledged, Under review, Reopened | **required**. Pauses the clock. |
| `resolve` | current officer or admin | Acknowledged, Under review, Reopened | **required** (the written reply) |
| `comment` | contractor, current officer, admin | not Closed | **required** |
| `internal_note` | any officer who can see it, admin | always | body or files |
| `contractor_reply` | contractor | Awaiting contractor | **required**. Resumes the clock and moves deadlines. |
| `accept` | contractor | Resolved | optional, with `rating` |
| `dispute` | contractor | Resolved, within the dispute window | **required**. Reopens it (Variant C rules apply). |
| `rate` | contractor | Closed and not yet rated | optional, with `rating` |

`200 { "ok": true, "status": "Under review", "level": 1 }`.

`409` if the grievance changed since it was loaded, for example because it escalated a moment ago. The client reloads and tries again. `400` for a move the status flow doesn't allow, with a message such as `Cannot move from Submitted to Resolved`.

```bash
curl -b jar -F action=request_info -F 'body=Please send the joint measurement record.' \
  http://localhost:3000/api/grievances/6752a1f0c3b2e41d9a8f0008/actions
```

## Files and exports

### `GET /api/attachments/:id`

Streams the file as an attachment. For contractors, an internal file returns **404**, and so does a file on a grievance the user cannot see.

### `GET /api/grievances/:id/ack-letter`

The acknowledgement letter as a PDF (`GRV-2026-00002-acknowledgement.pdf`). `400` until the grievance is acknowledged.

### `GET /api/export/register`

The grievance register as an `.xlsx` file, with every visible grievance and its original and current deadlines, status, level, officer, breach, resolution, closure, reopen count and rating. Officers and admins also get an *Internal notes* count column. Contractors never do.

## Notifications and dashboard

### `GET /api/notifications`

The signed-in user's outbox rows, newest first, up to 300: `{ "notifications": [...] }`.

### `POST /api/notifications`

Marks rows as read. Send either `{ "ids": ["..."] }` or `{ "all": true }` (all unread in-app rows). Returns `{ "updated": 4 }`.

### `GET /api/dashboard`

**Officer or admin.**

```json
{
  "now": "2026-12-04T17:10:00.000Z",
  "totals": { "all": 7, "open": 6, "overdue": 0, "breached": 1, "resolvedOrClosed": 1 },
  "byLevelCategory": [ { "category": "Payment delay", "l1": 0, "l2": 1, "l3": 1 }, ... ],
  "ageing": { "0–7": 2, "8–15": 1, "16–30": 2, "30+": 1 },
  "officers": [ { "id": "...", "name": "Ravi Kumar", "handled": 3, "missed": 3, "open": 2, "breachRate": 100 }, ... ],
  "avgResolution": 8,
  "resolvedCount": 2
}
```

## Escalation

### `GET` or `POST /api/cron/escalate`

Runs the escalation and auto-close sweep. It needs `Authorization: Bearer $CRON_SECRET` or an admin session. It's safe to call often and from many places at once.

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-app.vercel.app/api/cron/escalate
# {"escalated":4,"breached":1,"closed":0,"at":"2026-12-11T17:23:10.512Z"}
```

## Admin

All admin endpoints require the admin role, and every change they make is written to the audit log.

| Method and path | Body | Notes |
|---|---|---|
| `GET /api/admin/users` | – | Users without password hashes |
| `POST /api/admin/users` | `name, email, password, role, company?, designation?, alternateId?` | Password of at least 6 characters; `company` required for contractors |
| `PATCH /api/admin/users/:id` | any of `name, designation, company, role, active, alternateId, password` | You cannot deactivate yourself, or make an officer their own alternate |
| `POST /api/admin/packages` | `code, name, company` | Codes are upper-cased and unique |
| `PATCH /api/admin/packages/:id` | any of `name, company, active` | |
| `PUT /api/admin/routing` | `packageId, category, level1, level2, level3` | `category: "*"` sets all seven categories at once. Affects new grievances only. |
| `POST /api/admin/holidays` | `date` (`YYYY-MM-DD`), `name` | One holiday per date |
| `DELETE /api/admin/holidays?id=` | – | |
| `POST /api/admin/leaves` | `officerId, alternateId, from, to, reason?` | Both dates inclusive |
| `DELETE /api/admin/leaves?id=` | – | |
| `GET /api/admin/settings` | – | Current configuration |
| `PUT /api/admin/settings` | `variants {A,B,C,D}, sla {l1Ack, l1Resolve, l2, l3, reopenL3}, amountThreshold, autoCloseDays, reopenWindowDays, duplicateWindowDays` | Day counts must be whole numbers from 1 to 365 |
| `GET /api/admin/clock` | – | `{ enabled, now, offsetMs, realNow }` |
| `POST /api/admin/clock` | `{ "addMinutes": 10080 }`, `{ "set": "2026-12-11T10:00:00+05:30" }` or `{ "reset": true }` | Moves the test clock and runs the sweep at once: `{ now, sweep: { escalated, breached, closed } }`. 403 when the test clock is off. |

## Setup

### `POST /api/setup/seed`

Loads the demo data, **only while there are no users**. After that it returns `409 { "error": "Setup has already been done" }`, so it can't be used against a live system.
