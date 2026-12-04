# Design

The interface follows Apple's Human Interface Guidelines, adapted for a desktop web app used in site offices and on phones. The aim is a calm tool that officers can scan quickly: one accent colour, status shown with small coloured dots, and one strong visual element, the deadline ring.

- [Principles](#principles)
- [Type](#type)
- [Colour](#colour)
- [Layout](#layout)
- [Components](#components)
- [The deadline ring](#the-deadline-ring)
- [Charts](#charts)
- [Dark mode](#dark-mode)
- [Phones](#phones)
- [Accessibility](#accessibility)
- [Writing](#writing)
- [Screens](#screens)

---

## Principles

1. **The deadline is the most important fact on any screen.** Every grievance carries a ring showing how much of its current SLA window is left. Nothing else on the page competes with it.
2. **Status is a dot, not a badge.** A small system-colour dot next to the status word, as Apple's Reminders and Finder tags do. The only filled badge is *Breached*, because it is the one state that needs to stop someone.
3. **One accent.** Apple blue is used for actions and links only. Green, orange, red and purple are reserved for meanings: on track, close to due or paused, overdue or breached, and disputed.
4. **Grouped lists, not cards.** Content sits in white inset groups on a grey canvas, the way iOS Settings and macOS System Settings do it. Shadows are kept for things that float: sheets, alerts and tooltips.
5. **Say what will happen.** Every action says what it does and what happens next. For example: "Sent to the contractor. The deadline pauses until they reply, then moves forward by the working days that passed."

## Type

The font is SF Pro on Apple devices (`-apple-system`). Everywhere else it is **Inter** with optical sizes, self-hosted through `@fontsource-variable/inter`. Inter is the closest open match to SF Pro, and loading it locally means Windows users don't fall back to Segoe UI. Figures that are meant to be read at a glance (dashboard totals, the ring, the test clock) use **SF Rounded** (`ui-rounded`) where available, as Apple's Health and Fitness apps do.

The scale follows the HIG text styles, tuned for a desktop reading distance:

| Style | Class | Size / line height | Weight | Tracking | Used for |
|---|---|---|---|---|---|
| Large Title | `.t-large` | 32 / 1.15 | 700 | −0.024em | Page titles |
| Title 2 | `.t-title2` | 22 / 1.25 | 650 | −0.017em | |
| Title 3 | `.t-title3` | 19 / 1.3 | 600 | −0.014em | Test clock date |
| Headline | `.t-headline` | 15 / 1.4 | 600 | −0.01em | Grievance subjects in lists |
| Body | `.t-body` | 15 / 1.47 | 400 | −0.009em | Descriptions, messages |
| Callout | `.t-callout` | 14 / 1.43 | 400 | −0.006em | Rows, banners |
| Subheadline | `.t-sub` | 13 / 1.38 | 400 | −0.003em | Metadata, history |
| Footnote | `.t-foot` | 12 / 1.33 | 400 | 0 | Hints, timestamps |
| Caption | `.t-cap` | 11 / 1.27 | 400 | +0.006em | |

Numbers in tables, deadlines and counts use tabular figures (`.num`) so columns line up. Section headers are sentence case, without all-caps labels.

## Colour

All colours are CSS custom properties in [`app/globals.css`](../app/globals.css), named by role (after the HIG's semantic colours), and switch together for dark mode.

| Token | Light | Dark | Role |
|---|---|---|---|
| `--canvas` | `#f5f5f7` | `#000000` | Page background |
| `--surface` | `#ffffff` | `#1c1c1e` | Grouped lists |
| `--label` | `#1d1d1f` | `#f5f5f7` | Primary text |
| `--label-2` | `#6e6e73` | `#98989d` | Secondary text |
| `--label-3` | `#a1a1a6` | `#636366` | Tertiary text, placeholders |
| `--separator` | `rgb(60 60 67 / .14)` | `rgb(84 84 88 / .55)` | Hairlines |
| `--fill` | `rgb(118 118 128 / .12)` | `rgb(118 118 128 / .24)` | Control backgrounds |
| `--tint` | `#0071e3` | `#0a84ff` | Actions and links |
| `--green` | `#34c759` | `#30d158` | On track, resolved |
| `--orange` | `#ff9500` | `#ff9f0a` | Close to due, awaiting contractor |
| `--red` | `#ff3b30` | `#ff453a` | Overdue, breached, destructive |
| `--purple` | `#af52de` | `#bf5af2` | Reopened, disputed |
| `--teal` | `#30b0c7` | `#40c8e0` | Acknowledged |
| `--note` | `#fff8e1` | `#2b2611` | Internal note background |

Status colours used as **text** take the higher-contrast variants (`--green-text`, `--red-text` and so on), so they stay readable on white.

## Layout

```
┌──────────────┬──────────────────────────────────────────────────────┐
│ ▣ Grievance  │  ‹ Grievances                                        │
│   Portal     │  RA bill 14 unpaid for 60 days          [ Letter ]   │
│              │  ● Under review  GRV-2026-00002  Payment delay       │
│ ▤ My griev… 1│ ┌──────────────────────────────┐  ┌───────────────┐  │
│ ▥ Dashboard  │ │ Details                      │  │   ◔  25 h     │  │
│ ◔ Notific… 8 │ │ Conversation                 │  │   Resolve by  │  │
│              │ │ Respond  [Reply|Ask|Resolve] │  ├───────────────┤  │
│ Admin…       │ │ History                      │  │ Deadlines     │  │
│              │ └──────────────────────────────┘  │ Officers      │  │
│ Priya Nair ⇥ │                                   └───────────────┘  │
└──────────────┴──────────────────────────────────────────────────────┘
  252 px          content, max 1120 px; inspector 330 px, sticky
```

- **Sidebar.** A translucent material (`backdrop-filter: saturate(180%) blur(24px)`), 32 px rows, blue icons, counts in secondary text, and the signed-in user at the bottom. When the test clock is on, an orange chip shows the shifted time to everyone.
- **Content.** Left-aligned, at most 1120 px wide, with a large title and its actions on the right.
- **Inspector.** On the grievance page, deadlines and the officer chain sit in a sticky right column that stays in view while you read the conversation.
- **Spacing.** Multiples of 4 px. 16 px insets inside groups and 32–36 px between sections.
- **Corner radii by level.** Groups 12 px, sheets and alerts 14 px, fields 9 px, segmented controls 9 and 7 px, buttons fully rounded (980 px, as on apple.com).

## Components

All in [`components/ui.tsx`](../components/ui.tsx) (display) and [`components/controls.tsx`](../components/controls.tsx) (interactive).

| Component | Notes |
|---|---|
| Grouped list (`.group`, `.row`) | Inset hairline separators that start after the leading icon (`--inset`), and a hover fill on links |
| Buttons | `btn-primary`, `btn-gray`, `btn-tinted`, `btn-plain`, `btn-destructive`; a 3% press scale |
| Segmented control (`.seg`) | Used for list views, composer modes, chart/table, notification channels and audit filters |
| Sheet | iOS form sheet with *Cancel*, title and action. Closes on Esc or a backdrop click, and focuses the first field. |
| Alert | Apple-style confirmation, 280 px, two buttons separated by a hairline. Replaces `window.confirm`. |
| Switch, Stepper | Settings and active toggles; − / + steppers for day counts |
| Status label | Dot plus word |
| Level steps | Three rising bars, coloured blue, orange or red by level |
| Monogram | Contacts-style initials on a grey gradient |
| Date tile | A Calendar-icon tile with the month in red over the day number, used for holidays |
| Activity indicator | The classic eight-spoke spinner, for route loading |
| Icons | Drawn on a 24-unit grid with rounded caps, to sit with SF Symbols ([`components/icons.tsx`](../components/icons.tsx)) |

<p>
  <img src="screenshots/users-sheet.png" alt="A form sheet for adding a user" width="49%">
  <img src="screenshots/holidays-alert.png" alt="An alert confirming removal of a holiday" width="49%">
</p>

<p><img src="screenshots/composer-internal-note.png" alt="The composer in internal-note mode, on a pale yellow background with a lock icon" width="70%"></p>

The composer changes tone for internal notes: a pale yellow background, a lock, and a footer saying the contractor is never notified. In the conversation, internal notes keep the same yellow, so officers never confuse what the contractor can see.

## The deadline ring

The one bold element. Drawn in SVG by `DeadlineRing` from the pure state in [`lib/ring.ts`](../lib/ring.ts):

| State | Ring | Text |
|---|---|---|
| On track | Green arc, share of the window left | "5 days left" |
| Soon (under 30% or 24 h left) | Orange | "25 h left" |
| Overdue | Full red with **!** | "Overdue 3 h" |
| Paused | Grey with a pause sign | "Paused" |
| Resolved / Closed | Green / grey with a tick | |
| Breached | Full red with **!** | "Breached" |

The track is the same colour at 20% opacity, and the stroke has round caps. On the grievance page it is 148 px with the time left set in SF Rounded, and it draws once on load (1.1 s ease-out). That is the only automatic animation in the app, and it is skipped when *Reduce motion* is on.

## Charts

The dashboard follows a few rules:

- **Escalation level is ordinal,** so it gets one blue ramp from light to dark rather than status colours. The ramp was checked with a palette validator for monotone lightness, distinct steps and contrast against the surface, in both modes. Light: `#7fb8ff`, `#2f86ee`, `#0a4fa8`. Dark: `#1f5fb8`, `#3d8ff5`, `#9cc8ff`.
- **Marks:** bars at most 24 px thick, with 4 px rounded data ends, a square baseline, and a 2 px gap between stacked segments.
- **Labels:** text stays in label colours (never series colours). Values sit at bar ends, and there is a legend whenever there are two or more series.
- **Interaction:** every chart has a hover tooltip, and the category chart has a **Table** view for screen readers and exact numbers.

## Dark mode

Follows the system setting (`prefers-color-scheme`). Every token has a dark value, the sidebar material darkens, and the chart ramp has its own validated dark steps.

<p>
  <img src="screenshots/grievance-dark.png" alt="A grievance in dark mode" width="49%">
  <img src="screenshots/dashboard-dark.png" alt="The dashboard in dark mode" width="49%">
</p>

## Phones

Below 768 px the sidebar becomes a top bar with a slide-over menu. Grievance rows show the status and officer under the subject. On the grievance page, the ring moves above the details.

<p>
  <img src="screenshots/phone-list.png" alt="Grievance list on a phone" width="30%">
  &nbsp;&nbsp;
  <img src="screenshots/phone-grievance.png" alt="A grievance on a phone with the deadline ring at the top" width="30%">
</p>

## Accessibility

- A visible focus ring (3 px, `--focus`) on every control. Grouped inputs show it around the whole group.
- Every icon-only button has an `aria-label`. Rings carry their state as `aria-label` ("25 h left").
- Status is never colour alone: a word always goes with the dot, and the ring has a glyph and text.
- Dialogs are `role="dialog"` / `role="alertdialog"` with `aria-modal`. Esc closes them, and focus returns to where it was.
- `prefers-reduced-motion` turns off every transition and animation.
- Text colours meet contrast on both surfaces. Status text uses the higher-contrast variants.

## Writing

- Sentence case everywhere. Buttons say exactly what they do: *Send and pause clock*, *Accept and close*, *Dispute and reopen*.
- Errors say what happened and what to do next. For example: "This grievance was changed by someone else (or escalated) a moment ago. Reload and try again."
- Empty states are a direction, not a mood: "When your company raises a grievance, it appears here with its deadline."
- History is written as sentences, like "Priya Nair resolved it" and "Portal escalated it to Level 2 after a missed deadline". Changed fields are shown with the old value struck through.

## Screens

| | |
|---|---|
| ![Sign in](screenshots/login.png) | ![Notifications grouped by day](screenshots/notifications.png) |
| **Sign in.** Apple ID-style field group; demo accounts fill the form. | **Notifications.** Grouped by day, with an event icon and an unread dot. |
| ![Settings](screenshots/settings.png) | ![Audit log](screenshots/audit-log.png) |
| **Settings.** Variants as switches, day counts as steppers, saved as you go. | **Audit log.** Who, what, field, before and after. |
| ![Grievance list after a one-week jump](screenshots/grievances-after-jump.png) | ![Acknowledgement letter](screenshots/acknowledgement-letter.png) |
| **After a week on the test clock.** Escalated to Levels 2 and 3, two breached. | **Acknowledgement letter** (PDF), generated on demand. |

The full grievance page: [screenshots/grievance-officer-full.png](screenshots/grievance-officer-full.png).
