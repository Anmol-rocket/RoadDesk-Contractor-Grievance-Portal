/** Readable names for audited fields. */
export const FIELD_LABEL: Record<string, string> = {
  status: "Status", level: "Level", currentOfficer: "Officer", ackDueAt: "Acknowledge by", resolveDueAt: "Resolve by",
  resolveOriginalDueAt: "Original deadline", breached: "Breached", acknowledgedAt: "Acknowledged", resolvedAt: "Resolved",
  closedAt: "Closed", reopenCount: "Times reopened", rating: "Rating", number: "Number", category: "Category", package: "Package",
  subject: "Subject", amount: "Amount", reference: "Reference", name: "Name", email: "Email", role: "Role", company: "Company",
  designation: "Designation", alternateId: "Alternate", active: "Active", code: "Code", level1: "Level 1", level2: "Level 2",
  level3: "Level 3", date: "Date", officerId: "Officer", from: "From", to: "To", reason: "Reason", now: "Clock",
  A: "Variant A", B: "Variant B", C: "Variant C", D: "Variant D", amountThreshold: "Level 2 threshold",
  autoCloseDays: "Auto-close days", reopenWindowDays: "Dispute window", duplicateWindowDays: "Duplicate window",
  "sla.l1Ack": "L1 acknowledge", "sla.l1Resolve": "L1 resolve", "sla.l2": "L2 resolve", "sla.l3": "L3 resolve", "sla.reopenL3": "Second dispute at L3",
};
