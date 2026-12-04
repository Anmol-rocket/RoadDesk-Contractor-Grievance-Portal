/**
 * Sample history for demos: nine grievances at every stage of their life, written as if
 * they had happened over the last seven weeks. Every step goes through the real services and
 * rules (routing, deadlines, escalation, pauses, disputes), so the data is exactly what the
 * portal would have produced, on whatever dates the weekends and holidays fall.
 */
import { ObjectId } from "mongodb";
import { cols } from "./db";
import { now, pinClock } from "./clock";
import { toSessionUser } from "./auth";
import { createGrievance, performAction, runSweep, type Action } from "./grievances";
import { addCalendarDays, istDateKey, istTime } from "./workcal";
import type { Category, SessionUser } from "./types";

export async function loadSampleHistory() {
  const c = await cols();
  const base = await now();
  const today = istDateKey(base);
  const user = async (email: string) => {
    const u = await c.users.findOne({ email });
    if (!u) throw new Error(`Sample data needs the demo user ${email}. Load the demo data first.`);
    return toSessionUser(u);
  };
  const [abc, abc2, xyz] = await Promise.all(["abc@contractor.test", "abc2@contractor.test", "xyz@contractor.test"].map(user));
  const pkg = async (code: string) => (await c.packages.findOne({ code }))!._id.toHexString();
  const [p1, p2] = await Promise.all([pkg("PKG-01"), pkg("PKG-02")]);

  /** Move to `daysAgo` days before today at hh:mm IST and let overdue grievances escalate. */
  const at = async (daysAgo: number, h: number, m = 0) => {
    pinClock(istTime(addCalendarDays(today, -daysAgo), h, m));
    await runSweep();
  };
  const raise = async (who: SessionUser, packageId: string, category: Category, subject: string, description: string, amount: number | null = null, reference: string | null = null) =>
    new ObjectId((await createGrievance(who, { packageId, category, subject, description, amount, reference, ignoreDuplicates: true })).id);
  /** The officer holding the grievance right now takes the action (escalation may have moved it). */
  const officer = async (id: ObjectId, action: Action, body = "") => {
    const g = (await c.grievances.findOne({ _id: id }))!;
    const u = toSessionUser((await c.users.findOne({ _id: g.currentOfficerId }))!);
    await performAction(u, id, { action, body });
  };
  const contractor = (who: SessionUser, id: ObjectId, action: Action, body = "", rating: number | null = null) => performAction(who, id, { action, body, rating });
  /** Each step is independent: if the calendar makes one impossible, skip it and carry on. */
  const step = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      console.warn("[sample] skipped a step:", (e as Error).message);
    }
  };

  let created = 0;
  try {
    // A price-variation bill nobody picked up: escalates through every level and breaches.
    await at(46, 11);
    await step(async () => { await raise(abc, p1, "Payment delay", "Price variation bill for Q2 not processed", "The price variation bill for July to September was submitted with indices from the RBI bulletin. It has not been processed or returned with comments.", 18_45_000, "PV-Q2"); created++; });

    // A steel rate revision, resolved but never answered: closes on its own.
    await at(38, 15);
    let steel: ObjectId | null = null;
    await step(async () => { steel = await raise(xyz, p2, "Payment delay", "Steel rate revision not applied in RA bill 9", "Reinforcement steel in RA bill 9 was paid at the tender rate. The revised rate from the variation order of 12 August was not applied.", 6_20_000, "RA-9"); created++; });
    await at(37, 11);
    await step(() => officer(steel!, "acknowledge"));
    await at(35, 16);
    await step(() => officer(steel!, "resolve", "The revised rate has been applied. The difference will be paid with RA bill 11."));

    // A running bill: escalates to Level 2, is resolved there, then disputed.
    await at(26, 10, 20);
    let ra14: ObjectId | null = null;
    await step(async () => { ra14 = await raise(abc, p1, "Payment delay", "RA bill 14 unpaid for 60 days", "Running account bill 14 for earthwork and GSB between Km 18 and Km 24 was certified by the engineer. Payment is still pending, 60 days later. Interest under clause 31 is accruing.", 34_50_000, "RA-14"); created++; });
    await at(25, 11);
    await step(() => officer(ra14!, "acknowledge"));
    await step(() => officer(ra14!, "start_review"));

    // An inspection request nobody acknowledged: climbs the ladder.
    await at(22, 15, 40);
    let rfi: ObjectId | null = null;
    await step(async () => { rfi = await raise(abc, p1, "RFI or inspection delay", "Embankment layer at Km 21.2 not inspected", "RFI 231 for the fourth embankment layer between Km 21.2 and Km 21.8 was raised. No inspection has been carried out, so the next layer cannot be placed.", null, "RFI/PKG01/0231"); created++; });

    // Land not handed over: paused while the officer waits for the contractor.
    await at(15, 12);
    let land: ObjectId | null = null;
    await step(async () => { land = await raise(abc, p1, "Land or site hindrance", "Land at Km 12.4 to 13.1 not handed over", "The stretch between Km 12.4 and Km 13.1 is still occupied. Structures on the left side have not been removed, so about 700 m of the main carriageway cannot be started.", null, "Hindrance register entry 17"); created++; });
    await step(() => officer(land!, "acknowledge"));
    await at(14, 10);
    await step(() => officer(land!, "start_review"));
    await step(() => officer(land!, "request_info", "Please share the chainage-wise hindrance sketch and the joint inspection note signed with the revenue department."));
    await step(() => officer(land!, "internal_note", "Revenue department says compensation for four structures is still pending. Expect three to four weeks."));

    // A bridge drawing: resolved quickly and accepted with a rating.
    await at(10, 9, 30);
    let drawing: ObjectId | null = null;
    await step(async () => { drawing = await raise(xyz, p2, "Drawing approval delay", "Minor bridge drawing at Km 61 pending approval", "GAD and structural drawings for the minor bridge at Km 61.350 were submitted in revision R2. Approval is needed to start the foundation work.", null, "DRG/PKG02/MB-61/R2"); created++; });
    await at(9, 16);
    await step(() => contractor(abc, land!, "contractor_reply", "The sketch and the joint inspection note are attached. Four structures remain on the left side."));
    await step(() => officer(drawing!, "acknowledge"));
    await step(() => officer(ra14!, "resolve", "RA bill 14 has been released through PFMS. The interest claim is being examined separately."));
    await at(7, 12);
    await step(() => officer(drawing!, "start_review"));
    await step(() => officer(drawing!, "resolve", "Drawings approved with minor comments on bearing details. The approved copy is in the DMS."));

    // The bill dispute, and a second contractor user linking a duplicate to it.
    await at(5, 11);
    await step(() => contractor(abc, ra14!, "dispute", "Only the principal has been paid. Interest for the delay under clause 31 has not been paid or decided."));
    await step(() => officer(ra14!, "start_review"));
    await step(() => createGrievance(abc2, { packageId: p1, category: "Payment delay", subject: "Interest on RA bill 14 still pending", description: "Raising this for the interest component again, as discussed at the site meeting.", linkToId: ra14!.toHexString() }));

    // Recent ones: a utility shifting problem, an extension of time, a cement price claim.
    await at(4, 17);
    await step(() => contractor(xyz, drawing!, "accept", "Thank you for the quick turnaround.", 4));
    let ht: ObjectId | null = null;
    await step(async () => { ht = await raise(abc, p1, "Utility shifting", "HT line at Km 8 delaying the flyover piers", "The 33 kV line crossing at Km 8.150 has not been shifted, so piers P3 and P4 cannot be cast. The estimate was deposited with the electricity board.", 12_60_000, "Deposit receipt 4417"); created++; });
    await at(3, 10);
    await step(() => officer(ht!, "acknowledge"));
    await step(() => officer(ht!, "internal_note", "Spoke to the SE (Electrical). A shutdown is possible only after the 15th."));
    await step(() => officer(rfi!, "acknowledge"));
    await at(2, 10);
    await step(async () => { await raise(xyz, p2, "Extension of time", "Extension of time for the monsoon stoppage", "Work stopped for 51 days because of heavy rain, as recorded in the site order book. We ask for an extension of time without levy of damages.", null, "EOT-02"); created++; });
    await at(1, 14, 30);
    await step(async () => { await raise(abc2, p1, "Other", "Cement price escalation not considered", "Cement prices rose sharply this quarter. The escalation clause covers cement, but the last bill did not include it.", 4_75_000, "Letter ABC/PKG01/233"); created++; });
  } finally {
    pinClock(null);
  }
  const sweep = await runSweep();
  return { grievances: created, ...sweep };
}
