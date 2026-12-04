# Database

MongoDB, accessed with the official Node.js driver (v6). There is no ODM: document shapes are TypeScript interfaces in [`lib/types.ts`](../lib/types.ts), and collections are typed in [`lib/db.ts`](../lib/db.ts). The database name comes from `MONGODB_DB` (default `grievance_portal`).

- [Entity relationships](#entity-relationships)
- [Collections](#collections)
- [grievances](#grievances)
- [messages](#messages)
- [attachments](#attachments)
- [outbox](#outbox)
- [audit](#audit)
- [routing](#routing)
- [users](#users)
- [packages, holidays and leaves](#packages-holidays-and-leaves)
- [settings and counters](#settings-and-counters)
- [Indexes](#indexes)
- [Why the data is shaped this way](#why-the-data-is-shaped-this-way)

---

## Entity relationships

```mermaid
erDiagram
    USERS ||--o{ GRIEVANCES : "raises (contractor)"
    USERS ||--o{ GRIEVANCES : "currently handles (officer)"
    PACKAGES ||--o{ GRIEVANCES : "is raised on"
    PACKAGES ||--o{ ROUTING : "has one row per category"
    USERS ||--o{ ROUTING : "level1 / level2 / level3"
    GRIEVANCES ||--o{ MESSAGES : "conversation and internal notes"
    GRIEVANCES ||--o{ ATTACHMENTS : "files"
    MESSAGES }o--o{ ATTACHMENTS : "attachmentIds"
    GRIEVANCES ||--o{ AUDIT : "every change"
    GRIEVANCES ||--o{ OUTBOX : "notifications"
    USERS ||--o{ OUTBOX : "recipient"
    USERS ||--o{ LEAVES : "officer and alternate"

    GRIEVANCES {
        ObjectId _id
        string number "GRV-2026-00002"
        string status
        int level "1 to 3"
        date nextDueAt "running deadline, or null"
        int version "optimistic lock"
    }
    ROUTING {
        ObjectId packageId
        string category
        ObjectId level1
        ObjectId level2
        ObjectId level3
    }
```

## Collections

| Collection | Holds | Written by |
|---|---|---|
| `grievances` | One document per grievance, with its deadlines, assignments and pauses embedded | contractors, officers, the escalation sweep |
| `messages` | Replies, information requests, resolutions, disputes and internal notes | contractors, officers |
| `attachments` | File bytes (BSON `Binary`) and metadata | contractors, officers |
| `outbox` | Email and in-app notifications | every status change and escalation |
| `audit` | One row per changed field, for every change in the system | everything |
| `routing` | Package + category → officer per level | admin |
| `users` | Contractors, officers and admins | admin, seed |
| `packages` | Contract packages and the company that holds each | admin, seed |
| `holidays` | Non-working dates | admin, seed |
| `leaves` | Officer leave with a named alternate (Variant D) | admin |
| `settings` | Configuration, the test-clock offset, the sweep lease | admin, the app |
| `counters` | Per-year sequence for grievance numbers | grievance creation |

## grievances

The central document. Deadlines, assignments and pauses are embedded because they are always read with the grievance and changed in the same atomic update.

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `number` | string | `GRV-<IST year>-<5-digit sequence>`, unique |
| `contractorId`, `contractorName`, `company` | ObjectId, string, string | Who raised it. `company` drives contractor visibility. |
| `packageId`, `packageCode`, `packageName` | ObjectId, string, string | Denormalised for lists and exports |
| `category` | string | One of the seven categories |
| `subject`, `description` | string | |
| `amount` | number \| null | Rupees. Used by Variant A. |
| `reference` | string \| null | Bill, RFI or drawing number |
| `status` | string | `Submitted`, `Acknowledged`, `Under review`, `Awaiting contractor`, `Resolved`, `Closed`, `Reopened` |
| `level` | 1 \| 2 \| 3 | Current level |
| `routed` | array | `{ level, officerId, officerName }` for all three levels, **copied from the routing table at creation** |
| `currentOfficerId`, `currentOfficerName` | ObjectId, string | Who holds it now (may be an alternate) |
| `assignments` | array | One entry each time it lands with an officer: `{ level, officerId, officerName, onBehalfOf, assignedAt, dueAt, endedAt, outcome }`. `outcome` is `resolved`, `escalated` or `breached`, or `null` while open. The dashboard's breach rate is computed from these. |
| `slaUnit` | `"days"` \| `"hours"` | Fixed at creation (Variant B) |
| `ack` | `{ originalDueAt, dueAt }` \| null | Level 1 acknowledgement deadline. `null` when it started at Level 2. |
| `resolve` | `{ originalDueAt, dueAt }` | Resolution deadline at the current level. `dueAt` moves with pauses; `originalDueAt` doesn't. |
| `nextDueAt` | Date \| null | **The deadline currently running**, or `null` when the clock is stopped. Indexed; the sweep queries only this. |
| `pausedAt` | Date \| null | Set while Awaiting contractor |
| `pauses` | array | `{ pausedAt, resumedAt, amount }`, where `amount` is working days (or working minutes in hours mode) |
| `acknowledgedAt` | Date \| null | |
| `breached`, `breachedAt` | boolean, Date \| null | Set when Level 3 misses its deadline. `breached` is cleared on reopening; `breachedAt` stays. |
| `resolvedAt`, `firstResolvedAt`, `resolvedAtLevel` | Date, Date, 1–3 | `firstResolvedAt` feeds average resolution time |
| `autoCloseAt` | Date \| null | 10 working days after resolution |
| `closedAt`, `autoClosed` | Date \| null, boolean | |
| `reopenCount` | number | Variant C limits this |
| `rating`, `ratingComment` | 1–5 \| null, string \| null | Contractor satisfaction |
| `linkedGrievanceIds` | ObjectId[] | Reserved for cross-links. A linked submission is stored as a `linked_submission` message on the earlier grievance. |
| `createdAt`, `updatedAt` | Date | From the application clock |
| `version` | number | Incremented on every update. All writes are compare-and-set on it. |

<details>
<summary>Example document (escalated to Level 2, disputed once, under review)</summary>

```json
{
  "_id": { "$oid": "6752a1f0c3b2e41d9a8f0002" },
  "number": "GRV-2026-00002",
  "contractorId": { "$oid": "6752a1e9c3b2e41d9a8e0009" },
  "contractorName": "Anil Sharma (ABC Infra)",
  "company": "ABC Infra Pvt Ltd",
  "packageId": { "$oid": "6752a1e9c3b2e41d9a8e0010" },
  "packageCode": "PKG-01",
  "packageName": "NH-48 Km 0–42 four-laning",
  "category": "Payment delay",
  "subject": "RA bill 14 unpaid for 60 days",
  "description": "Running account bill 14 for earthwork and GSB between Km 18 and Km 24 was certified ...",
  "amount": 3450000,
  "reference": "RA-14",
  "status": "Under review",
  "level": 2,
  "routed": [
    { "level": 1, "officerId": { "$oid": "...0006" }, "officerName": "Ravi Kumar" },
    { "level": 2, "officerId": { "$oid": "...0004" }, "officerName": "Priya Nair" },
    { "level": 3, "officerId": { "$oid": "...0002" }, "officerName": "S. Raghavan" }
  ],
  "currentOfficerId": { "$oid": "...0004" },
  "currentOfficerName": "Priya Nair",
  "assignments": [
    { "level": 1, "officerName": "Ravi Kumar", "assignedAt": "2026-11-09T04:50:00Z",
      "dueAt": "2026-11-11T18:29:59.999Z", "endedAt": "2026-11-20T06:30:00Z", "outcome": "escalated" },
    { "level": 2, "officerName": "Priya Nair", "assignedAt": "2026-11-20T06:30:00Z",
      "dueAt": "2026-11-26T18:29:59.999Z", "endedAt": "2026-11-26T10:30:00Z", "outcome": "resolved" },
    { "level": 2, "officerName": "Priya Nair", "assignedAt": "2026-11-30T05:30:00Z",
      "dueAt": "2026-12-05T18:29:59.999Z", "endedAt": null, "outcome": null }
  ],
  "slaUnit": "days",
  "ack":     { "originalDueAt": "2026-11-11T18:29:59.999Z", "dueAt": "2026-11-11T18:29:59.999Z" },
  "resolve": { "originalDueAt": "2026-12-05T18:29:59.999Z", "dueAt": "2026-12-05T18:29:59.999Z" },
  "nextDueAt": "2026-12-05T18:29:59.999Z",
  "pausedAt": null,
  "pauses": [],
  "acknowledgedAt": "2026-11-10T05:30:00Z",
  "breached": false,
  "breachedAt": null,
  "resolvedAt": null,
  "firstResolvedAt": "2026-11-26T10:30:00Z",
  "resolvedAtLevel": 2,
  "autoCloseAt": null,
  "closedAt": null,
  "autoClosed": false,
  "reopenCount": 1,
  "rating": null,
  "ratingComment": null,
  "linkedGrievanceIds": [],
  "createdAt": "2026-11-09T04:50:00Z",
  "updatedAt": "2026-11-30T05:30:00Z",
  "version": 7
}
```

Times are stored in UTC. 18:29:59.999Z is 23:59:59.999 IST, the end of a working day. `version` is 7 after: created, acknowledged, review started, escalated, resolved, disputed, review started again.
</details>

## messages

| Field | Type | Notes |
|---|---|---|
| `grievanceId` | ObjectId | |
| `authorId`, `authorName`, `authorRole` | | |
| `kind` | string | `comment`, `info_request`, `contractor_reply`, `internal_note`, `resolution`, `dispute`, `acceptance`, `linked_submission` |
| `internal` | boolean | `true` only for `internal_note`. **Contractor queries always add `internal: false`.** |
| `body` | string | |
| `attachmentIds` | ObjectId[] | Files sent with this message |
| `createdAt` | Date | |

## attachments

| Field | Type | Notes |
|---|---|---|
| `grievanceId` | ObjectId | |
| `filename`, `contentType`, `size` | string, string, number | |
| `data` | Binary | The file itself, up to 4 MB |
| `internal` | boolean | `true` for files on internal notes; never served to contractors |
| `uploadedBy`, `uploadedByName`, `uploadedAt` | | |

List queries always use the projection `{ data: 0 }`, so file bytes are only read by the download endpoint.

## outbox

Two rows per recipient per event: `channel: "email"` and `channel: "in_app"`.

| Field | Type | Notes |
|---|---|---|
| `key` | string, optional | Idempotency key for system events, such as `esc:<grievanceId>:v<version>:<userId>:<channel>`. Unique (partial index). |
| `userId`, `to` | ObjectId, string | Recipient and their email address |
| `channel` | `"email"` \| `"in_app"` | |
| `event` | string | `created`, `acknowledge`, `start_review`, `request_info`, `contractor_reply`, `comment`, `internal_note`, `resolve`, `accept`, `dispute`, `escalated`, `breached`, `auto_closed`, `linked_submission` |
| `subject`, `body` | string | For example `GRV-2026-00003 escalated to Level 3` |
| `grievanceId`, `grievanceNumber` | | |
| `createdAt` | Date | |
| `read` | boolean | In-app unread state |
| `status` | `"queued"` \| `"sent"` | For a future mail worker |

## audit

One row **per changed field**, so the trail answers "who changed what, from what, to what, and when" directly.

| Field | Type | Notes |
|---|---|---|
| `key` | string, optional | Idempotency key for system events |
| `at` | Date | Application clock |
| `actorId`, `actorName`, `actorRole` | | `actorRole: "system"` for the sweep |
| `entity`, `entityId` | string | `grievance`, `user`, `package`, `routing`, `holiday`, `leave`, `settings`, `clock` |
| `grievanceId` | ObjectId \| null | For the per-grievance history |
| `action` | string | `created`, `acknowledged`, `escalated_to_level_2`, `breached`, `routing_updated`, `test_clock_changed` and so on |
| `field`, `oldValue`, `newValue` | | `field: null` for events with no field change, such as a comment |
| `internal` | boolean | `true` for internal-note events; hidden from contractors |

<details>
<summary>Example: the rows written by one escalation</summary>

```json
[
  { "at": "2026-11-20T06:30:00Z", "actorName": "System", "actorRole": "system",
    "entity": "grievance", "action": "escalated_to_level_2",
    "field": "level", "oldValue": 1, "newValue": 2, "key": "esc:6752...0002:v3:level" },
  { "at": "2026-11-20T06:30:00Z", "actorName": "System", "actorRole": "system",
    "entity": "grievance", "action": "escalated_to_level_2",
    "field": "currentOfficer", "oldValue": "Ravi Kumar", "newValue": "Priya Nair", "key": "esc:6752...0002:v3:currentOfficer" },
  { "at": "2026-11-20T06:30:00Z", "actorName": "System", "actorRole": "system",
    "entity": "grievance", "action": "escalated_to_level_2",
    "field": "resolveDueAt", "oldValue": "2026-11-18T18:29:59.999Z", "newValue": "2026-11-26T18:29:59.999Z", "key": "esc:6752...0002:v3:resolveDueAt" },
  { "at": "2026-11-20T06:30:00Z", "actorName": "System", "actorRole": "system",
    "entity": "grievance", "action": "escalated_to_level_2",
    "field": "resolveOriginalDueAt", "oldValue": "2026-11-18T18:29:59.999Z", "newValue": "2026-11-26T18:29:59.999Z", "key": "esc:6752...0002:v3:resolveOriginalDueAt" }
]
```
</details>

## routing

| Field | Type | Notes |
|---|---|---|
| `packageId`, `category` | ObjectId, string | Unique together |
| `level1`, `level2`, `level3` | ObjectId | Officer user ids |
| `updatedAt` | Date | |

## users

| Field | Type | Notes |
|---|---|---|
| `email` | string | Unique, lower-case |
| `name` | string | |
| `role` | `"contractor"` \| `"officer"` \| `"admin"` | |
| `company` | string \| null | Contractors only. Matched against `grievances.company` for visibility. |
| `designation` | string \| null | Officers |
| `alternateId` | ObjectId \| null | Default alternate while on leave |
| `passwordHash` | string | bcrypt. Never returned by any endpoint. |
| `active` | boolean | Inactive users cannot sign in, and existing sessions stop working. |
| `createdAt` | Date | |

## packages, holidays and leaves

| Collection | Fields |
|---|---|
| `packages` | `code` (unique), `name`, `company`, `active` |
| `holidays` | `date` as `YYYY-MM-DD` in IST (unique), `name` |
| `leaves` | `officerId`, `alternateId`, `from` and `to` as inclusive `YYYY-MM-DD`, `reason` |

## settings and counters

`settings` holds small singleton documents keyed by `_id`:

| `_id` | Contents |
|---|---|
| `config` | `variants { A, B, C, D }`, `sla { l1Ack, l1Resolve, l2, l3, reopenL3 }`, `amountThreshold`, `autoCloseDays`, `reopenWindowDays`, `duplicateWindowDays` |
| `clock` | `offsetMs`, the test-clock offset from real time, and `setAt` |
| `sweep-lease` | `until`, a 30-second lease so that only one server runs the page-load sweep at a time |

`counters` holds `{ _id: "grievance-2026", seq }`. A grievance number comes from an atomic `findOneAndUpdate` with `$inc` and `upsert`.

## Indexes

Created idempotently by [`lib/db.ts`](../lib/db.ts) on the first connection of each server instance.

| Collection | Index | Used by |
|---|---|---|
| `users` | `{ email: 1 }` unique | sign-in |
| `packages` | `{ code: 1 }` unique | admin |
| `routing` | `{ packageId: 1, category: 1 }` unique | creating a grievance |
| `holidays` | `{ date: 1 }` unique | calendar load |
| `leaves` | `{ officerId: 1, from: 1 }` | Variant D lookup |
| `grievances` | `{ number: 1 }` unique | |
| `grievances` | `{ nextDueAt: 1 }` | **the escalation sweep** |
| `grievances` | `{ status: 1, autoCloseAt: 1 }` | auto-close |
| `grievances` | `{ company: 1, createdAt: -1 }` | contractor lists, duplicate check |
| `grievances` | `{ "assignments.officerId": 1 }` | officer visibility |
| `messages` | `{ grievanceId: 1, createdAt: 1 }` | conversation |
| `attachments` | `{ grievanceId: 1 }` | |
| `outbox` | `{ userId: 1, createdAt: -1 }` | Notifications screen, unread count |
| `outbox` | `{ key: 1 }` unique, partial on `key` being a string | idempotent notifications |
| `audit` | `{ grievanceId: 1, at: 1 }` | per-grievance history |
| `audit` | `{ at: -1 }` | Audit log screen |
| `audit` | `{ key: 1 }` unique, partial on `key` being a string | idempotent audit rows |

## Why the data is shaped this way

- **Embed what changes together.** A grievance's deadlines, assignments and pauses are updated in one atomic `updateOne`, which is what makes compare-and-set possible without transactions.
- **Separate what grows.** Messages, files, notifications and audit rows grow without bound, so each lives in its own collection, keyed by `grievanceId`.
- **Denormalise names.** Officer, contractor and package names are copied onto the grievance and the audit rows, so lists, exports and history stay correct after a rename, and render without joins.
- **One field for "what is overdue".** `nextDueAt` turns escalation into a single indexed range query, whatever mix of levels, pauses and variants is in play.
