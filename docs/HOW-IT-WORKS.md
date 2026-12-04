# How it works

This document describes the rules the portal enforces. Every rule here is implemented in a pure function: [`lib/workcal.ts`](../lib/workcal.ts) for time, [`lib/sla.ts`](../lib/sla.ts) for the SLA rules, and [`lib/similarity.ts`](../lib/similarity.ts) for duplicates. Each worked example below is also a unit test.

- [Lifecycle](#lifecycle)
- [Routing](#routing)
- [Working days](#working-days)
- [Deadlines at each level](#deadlines-at-each-level)
- [Clock pause](#clock-pause)
- [Escalation and breach](#escalation-and-breach)
- [Resolution, closure and reopening](#resolution-closure-and-reopening)
- [Variants](#variants)
- [Duplicate detection](#duplicate-detection)
- [Private notes](#private-notes)
- [Notifications](#notifications)
- [Dashboard figures](#dashboard-figures)
- [The deadline ring](#the-deadline-ring)

---

## Lifecycle

```mermaid
flowchart LR
    S([Submitted]) -->|acknowledge| A[Acknowledged]
    A -->|start review| U[Under review]
    A -->|ask for information| W[Awaiting contractor]
    U -->|ask for information| W
    W -->|contractor replies,<br/>clock resumes| U
    A -->|resolve| R[Resolved]
    U -->|resolve| R
    R -->|contractor accepts| C([Closed])
    R -->|no reply in<br/>10 working days| C
    R -->|dispute within<br/>10 working days| O[Reopened]
    O -->|handled like<br/>Under review| U
```

*Reopened* allows the same moves as *Under review*: ask for information, or resolve again. Escalation and breach are separate from status. A grievance at Level 2 can be *Submitted*, *Under review* and so on, just like at Level 1. Breach is a flag: a breached grievance keeps its status and can still be resolved.

Officers can only make the moves above (`OFFICER_TRANSITIONS` in `lib/sla.ts`). Only the officer currently holding the grievance, or an admin, can change its status or reply to the contractor. An officer who held it earlier can still read it and add internal notes.

## Routing

The `routing` collection maps **package + category** to one officer for each level. When a grievance is created, all three officers are copied onto it (the `routed` field). Escalation later reads `routed`, not the routing table. That is why changing the routing table affects only new grievances, as the brief requires, and the database tests check it.

A package with no routing for a category cannot receive grievances in that category. The contractor gets a clear error, and the admin's Packages screen shows how many categories are still missing.

## Working days

A **working day** is any date that is not:

- a Sunday,
- the 2nd or 4th Saturday of the month (the 1st, 3rd and 5th Saturdays are working days),
- a date in the `holidays` collection.

All dates are taken in **IST** (UTC+05:30, no daylight saving). The calculator converts with a fixed offset, so the server's own time zone never matters.

**Start day.** Counting starts on the day the grievance arrives if that is a working day and it arrived at or before 18:00 IST. Otherwise it starts on the next working day.

**Deadline.** An SLA of *N* working days ends at **23:59:59.999 IST on the Nth working day after the start day**. The start day itself is day 0.

### Worked examples (December 2026)

```
        December 2026
  Mo  Tu  We  Th  Fr  Sa  Su
       1   2   3   4   5   6        Sat 5  = 1st Saturday: working
   7   8   9  10  11  12  13        Sat 12 = 2nd Saturday: off
  14  15  16  17  18  19  20        Sat 19 = 3rd Saturday: working
  21  22  23  24  25  26  27        Fri 25 = holiday, Sat 26 = 4th Saturday: off
  28  29  30  31
```

| Raised | Rule | Start day | SLA | Deadline |
|---|---|---|---|---|
| Mon 7, 10:00 | before 18:00 | Mon 7 | 2 | end of **Wed 9** |
| Mon 7, 18:00 | exactly 18:00 counts as same day | Mon 7 | 2 | end of Wed 9 |
| Mon 7, 18:30 | after 18:00 | Tue 8 | 2 | end of **Thu 10** |
| Fri 11, 19:00 | after 18:00; Sat 12 and Sun 13 are off | Mon 14 | 2 | end of **Wed 16** |
| Sun 6, 10:00 | not a working day | Mon 7 | 2 | end of Wed 9 |
| Thu 10, 10:00 | jumps the 2nd Saturday and Sunday | Thu 10 | 2 | end of **Mon 14** |
| Mon 14, 10:00 | the 3rd Saturday is a working day | Mon 14 | 5 | end of **Sat 19** |
| Mon 21, 10:00 | skips the holiday, the 4th Saturday and Sunday | Mon 21 | 7 | end of **Thu 31** |
| Fri 25, 09:00 | raised on a holiday | Mon 28 | – | – |

### Working hours (Variant B)

With Variant B on, deadlines count **working minutes** inside 09:30–18:00 windows on working days. One working day is 8.5 hours, so Level 1's 2-day acknowledgement becomes 17 working hours.

| Raised | SLA | Deadline | Why |
|---|---|---|---|
| Mon 7, 17:00 | 17 h | **Wed 9, 17:00** | 1 h on Mon + 8.5 h on Tue + 7.5 h on Wed |
| Mon 7, 19:00 | 17 h | **Wed 9, 18:00** | starts Tue 09:30 |
| Fri 11, 17:00 | 2 h | **Mon 14, 10:30** | 1 h on Fri; Sat 12 and Sun 13 are off |

## Deadlines at each level

| Level | Who | Deadline | Counted from |
|---|---|---|---|
| 1 | Package engineer | **acknowledge in 2**, **resolve in 7** working days | submission |
| 2 | Project director | resolve in **5** working days | the moment it escalates |
| 3 | Chief engineer | resolve in **5** working days | the moment it escalates |

All five numbers can be changed in *Admin › Settings*. At Level 1 both deadlines run at once. The acknowledgement deadline is the one that counts until the grievance is acknowledged, and the resolution deadline after that.

The deadline that is currently running is stored on the grievance as `nextDueAt`, or `null` when the clock is stopped (paused, resolved, closed or breached). The escalation sweep queries this one indexed field.

## Clock pause

When an officer chooses *Ask for information*:

1. Status becomes **Awaiting contractor**, `pausedAt` is set, and `nextDueAt` becomes `null`, so the sweep ignores the grievance.
2. When the contractor replies, the paused time is measured, and every deadline **still running** moves forward by it. A deadline that has already been met (for example, an acknowledgement that has been done) stays where it was.
3. The pause is recorded in `pauses[]` with its start, end and length. The grievance page shows the original deadline struck through, the current one, and each pause.

**Measuring a pause** (day mode): the number of working days *d* with *pause day < d ≤ reply day*.

| Paused | Replied | Working days added |
|---|---|---|
| Tue 8, 11:00 | Tue 8, 16:00 | **0** (same day) |
| Tue 8, 11:00 | Fri 11, 15:00 | **3** (Wed, Thu, Fri) |
| Fri 11, 11:00 | Mon 14, 10:00 | **1** (Sat 12 and Sun 13 are off) |
| Thu 24, 11:00 | Mon 28, 10:00 | **1** (the holiday, 4th Saturday and Sunday don't count) |

Example: raised Mon 7 at 10:00, with resolution due at the end of Wed 16. It's paused for 3 working days, so the resolution deadline moves to the end of **Sat 19**, the 3rd Saturday, a working day.

In hours mode (Variant B) the pause is measured in working minutes, and the deadline moves by the same number of working minutes.

## Escalation and breach

A deadline **passes** once the time is strictly after it. The sweep (`runSweep`) then does the following:

| Grievance is at | What happens |
|---|---|
| Level 1 or 2 | Moves to the next level. The next officer comes from `routed`, or from their alternate if they are on leave (Variant D). It gets a fresh deadline for that level, counted from the moment of escalation. The previous assignment is closed with the outcome `escalated`. |
| Level 3 | Marked **breached**. The clock stops, the assignment is closed with the outcome `breached`, and the contractor, the officer and every admin are notified. |

Each escalation notifies the contractor, the officer who missed the deadline, and the new officer (and the officer on leave, if an alternate took it).

**When the sweep runs:**

- **Scheduled.** Vercel Cron calls `/api/cron/escalate`. On the free plan that is once a day, so the included GitHub Actions workflow calls it every five minutes.
- **On page loads.** A throttled sweep runs at most every 30 seconds, guarded by a lease document, so several servers don't all run it.
- **Before anyone acts.** Opening or acting on a grievance first checks that grievance. A user never acts on a grievance that should already have escalated.
- **On every test-clock change.**

How "never twice" is guaranteed is covered in [ARCHITECTURE.md](ARCHITECTURE.md#escalation-exactly-once).

## Resolution, closure and reopening

- **Resolve** needs a written reply. It records `resolvedAt`, the level that resolved it, and an `autoCloseAt` deadline 10 working days later.
- The contractor can **accept**, with an optional 1–5 star rating and comment. The grievance is then **Closed**.
- If the contractor doesn't reply by `autoCloseAt`, the sweep **closes it on its own** (`autoClosed: true`).
- The contractor can **dispute** within 10 working days of the resolution. The grievance becomes **Reopened** and goes back to the level that resolved it, with that level's full SLA and a fresh deadline. A breach flag is cleared on reopening; `breachedAt` stays as a record.

## Variants

All four are implemented and switched on in *Admin › Settings*.

| Variant | Rule | Implementation |
|---|---|---|
| **A** | An amount **over** ₹25,00,000 (configurable) skips Level 1 and starts at Level 2 with a 5-day deadline. Exactly ₹25 lakh stays at Level 1. | `planCreate` |
| **B** | Deadlines in working hours, 09:30–18:00, instead of working days. Applies to grievances raised after the switch; each grievance remembers its unit in `slaUnit`. | `computeDue`, `pausedAmount`, `extendDue` with `unit = "hours"` |
| **C** | One reopen only. The second dispute goes straight to **Level 3 with a 3-working-day deadline**. A third dispute is refused. | `planReopen` |
| **D** | Officers record leave with a named alternate. A grievance that **arrives or escalates** while its officer is on leave goes to the alternate. The officer chain shows *"Arjun Mehta, alternate for Ravi Kumar (on leave)"*. Chains of alternates are followed up to five hops. | `resolveAssignee` |

## Duplicate detection

Before a grievance is created, the server looks for grievances from the **same company, package and category** raised in the last **30 calendar days** (configurable), and scores each subject against the new one:

1. **Tokens.** Lower-case words with filler removed ("the", "of", "still", "pending" and so on). Word forms are merged: *unpaid / paid / payment → pay*, *inspected / inspection → inspect*, *handed / handover → handover*.
2. **Score.** The higher of word overlap (Jaccard) and character-bigram overlap (Sørensen–Dice, which tolerates typos and word order).
3. **Reference numbers.** If both subjects contain numbers and none match ("RA bill 14" vs "RA bill 15"), the score is halved. If they share a number plus another key word, the score is raised to at least 0.6.
4. A score of **0.5 or more** counts as a duplicate.

| New subject | Earlier subject | Match |
|---|---|---|
| Payment of RA bill 14 still pending | RA bill 14 unpaid for 60 days | **yes** |
| Inspection pending for RFI 231 | RFI 231 not inspected | **yes** |
| RA bill 15 unpaid | RA bill 14 unpaid | no (different bill) |
| Land at Km 14 not handed over | RA bill 14 unpaid | no |

The form checks as the contractor types, and offers **Add to this one**. That adds the new details and files to the earlier grievance as a *linked submission* and notifies its officer. The server repeats the check on submit and returns HTTP 409 with the matches, unless the contractor chose *Submit as new anyway*.

## Private notes

Internal notes and the files attached to them are stored with `internal: true`. Every read a contractor can trigger filters them **in the database query itself**, and filters again in code:

| Surface | Protection |
|---|---|
| Grievance page and `GET /api/grievances/:id` | `listMessages`, `listAttachments` and `listHistory` add `internal: false` for contractors |
| File download `GET /api/attachments/:id` | queries `{ _id, internal: false }` for contractors, so an internal file returns 404 |
| Audit history | internal audit rows are filtered out the same way |
| Excel register | built from grievance documents only. Officers get a count of internal notes; contractors never get the column |
| PDF letter | uses public grievance fields only |
| Notifications | internal-note notifications go to officers only |

The database test *"internal notes never reach the contractor"* checks the messages, files, history and outbox.

## Notifications

Every status change, escalation, breach, auto-close, comment and linked submission calls `notify()`. That writes **two rows per recipient** to `outbox`, one `email` and one `in_app`. The in-app rows feed the Notifications screen and the unread count in the sidebar. The email rows are what a mail worker would send; the brief says real email isn't needed.

## Dashboard figures

| Figure | Definition |
|---|---|
| Open | Status is Submitted, Acknowledged, Under review, Awaiting contractor or Reopened |
| Overdue now | Open, with a running deadline (`nextDueAt`) in the past |
| Open by level and category | Count of open grievances, stacked by current level |
| Ageing | Open grievances, bucketed by **working days** since submission: 0–7, 8–15, 16–30, over 30 |
| Breach rate per officer | Of the officer's **finished** assignments (resolved, escalated or breached), the share that ended in escalation or breach |
| Average resolution | Working days from submission to the first resolution, averaged over resolved grievances |

Officers see these figures for grievances they have handled; admins see the whole project.

## The deadline ring

Every grievance shows a ring with the share of its current SLA window still left. The window runs from when the current officer received it to the running deadline.

| Ring | Meaning |
|---|---|
| Green, filling | On track |
| Orange | Under 30% of the window, or under 24 hours, left |
| Red with **!** | Overdue (waiting for the next sweep), or breached |
| Grey with a pause sign | Waiting for the contractor; the clock is stopped |
| Green or grey with a tick | Resolved or closed |

The logic is a pure function, `ringFor` in [`lib/ring.ts`](../lib/ring.ts).
