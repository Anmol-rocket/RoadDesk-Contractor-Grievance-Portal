import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { cols } from "./db";
import { visibilityFilter } from "./grievances";
import type { GrievanceDoc, SessionUser } from "./types";

import { fmtIST as fmtWithZone } from "./format";

export const fmtIST = (d: Date | null | undefined) => fmtWithZone(d).replace(/ IST$/, "");

/**
 * Grievance register. Built from the grievance documents only; internal notes live in a
 * separate collection and are never read here, so a contractor export cannot contain them.
 * Officers additionally get a count of internal notes.
 */
export async function registerWorkbook(user: SessionUser): Promise<Buffer> {
  const { grievances, messages } = await cols();
  const list = await grievances.find(visibilityFilter(user)).sort({ createdAt: -1 }).toArray();
  const isStaff = user.role !== "contractor";
  const noteCounts = new Map<string, number>();
  if (isStaff && list.length) {
    const agg = await messages
      .aggregate<{ _id: unknown; n: number }>([
        { $match: { grievanceId: { $in: list.map((g) => g._id) }, internal: true } },
        { $group: { _id: "$grievanceId", n: { $sum: 1 } } },
      ])
      .toArray();
    for (const a of agg) noteCounts.set(String(a._id), a.n);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Grievance Portal";
  const ws = wb.addWorksheet("Register");
  ws.columns = [
    { header: "Number", key: "number", width: 18 },
    { header: "Submitted (IST)", key: "createdAt", width: 20 },
    { header: "Package", key: "pkg", width: 12 },
    { header: "Contractor", key: "company", width: 24 },
    { header: "Category", key: "category", width: 24 },
    { header: "Subject", key: "subject", width: 40 },
    { header: "Reference", key: "reference", width: 16 },
    { header: "Amount (₹)", key: "amount", width: 14, style: { numFmt: "#,##,##0" } },
    { header: "Status", key: "status", width: 18 },
    { header: "Level", key: "level", width: 7 },
    { header: "Current officer", key: "officer", width: 22 },
    { header: "Original deadline", key: "orig", width: 20 },
    { header: "Current deadline", key: "due", width: 20 },
    { header: "Breached", key: "breached", width: 10 },
    { header: "Resolved (IST)", key: "resolvedAt", width: 20 },
    { header: "Closed (IST)", key: "closedAt", width: 20 },
    { header: "Reopened", key: "reopen", width: 9 },
    { header: "Rating", key: "rating", width: 8 },
    ...(isStaff ? [{ header: "Internal notes", key: "notes", width: 14 }] : []),
  ];
  for (const g of list) {
    ws.addRow({
      number: g.number,
      createdAt: fmtIST(g.createdAt),
      pkg: g.packageCode,
      company: g.company,
      category: g.category,
      subject: g.subject,
      reference: g.reference ?? "",
      amount: g.amount ?? null,
      status: g.status,
      level: g.level,
      officer: g.currentOfficerName,
      orig: fmtIST(g.resolve.originalDueAt),
      due: fmtIST(g.resolve.dueAt),
      breached: g.breached ? "Yes" : "",
      resolvedAt: fmtIST(g.resolvedAt),
      closedAt: fmtIST(g.closedAt),
      reopen: g.reopenCount || "",
      rating: g.rating ?? "",
      ...(isStaff ? { notes: noteCounts.get(g._id.toHexString()) ?? 0 } : {}),
    });
  }
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: "A1", to: { row: 1, column: ws.columns.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Acknowledgement letter (stretch goal). Uses only public grievance fields. */
export async function ackLetterPdf(g: GrievanceDoc): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Acknowledgement ${g.number}`);
  pdf.setAuthor("Grievance Portal");
  const page = pdf.addPage([595.28, 841.89]); // A4
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.114, 0.114, 0.122);
  const grey = rgb(0.43, 0.43, 0.45);
  const rule = rgb(0.85, 0.85, 0.87);
  const blue = rgb(0.04, 0.45, 0.91);
  const M = 64;
  const W = 595.28 - M * 2;
  // Standard fonts cover WinAnsi only: spell out the rupee sign, replace anything else unsupported.
  const safe = (t: string) => t.replace(/₹/g, "Rs. ").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\n\x20-\x7E\xA0-\xFF]/g, "?");
  const text = (t: string, x: number, y: number, size = 10.5, font = regular, color = ink) => page.drawText(safe(t), { x, y, size, font, color });
  const wrap = (t: string, size: number, width: number, font = regular) => {
    const lines: string[] = [];
    for (const para of safe(t).split("\n")) {
      let line = "";
      for (const w of para.split(/\s+/)) {
        const tryLine = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(tryLine, size) > width && line) { lines.push(line); line = w; } else line = tryLine;
      }
      lines.push(line);
    }
    return lines;
  };

  // Letterhead
  page.drawRectangle({ x: M, y: 770, width: 22, height: 22, color: blue });
  page.drawLine({ start: { x: M + 8, y: 774 }, end: { x: M + 10.3, y: 788 }, thickness: 1.4, color: rgb(1, 1, 1) });
  page.drawLine({ start: { x: M + 14, y: 774 }, end: { x: M + 11.7, y: 788 }, thickness: 1.4, color: rgb(1, 1, 1) });
  text("Grievance Portal", M + 32, 777, 12, bold);
  text(`${g.packageCode}, ${g.packageName}`, M + 32, 764, 9, regular, grey);
  const dated = `Dated ${fmtIST(g.acknowledgedAt)} IST`;
  text(dated, M + W - regular.widthOfTextAtSize(safe(dated), 9), 777, 9, regular, grey);
  page.drawLine({ start: { x: M, y: 748 }, end: { x: M + W, y: 748 }, thickness: 0.6, color: rule });

  // Title
  text("Acknowledgement of grievance", M, 708, 20, bold);
  text(g.number, M, 684, 13, bold, blue);

  // Addressee
  let y = 650;
  text("To", M, y, 9, regular, grey);
  text(g.contractorName, M, y - 15, 10.5, bold);
  text(g.company, M, y - 29);

  // Details table
  y = 584;
  const rows: [string, string][] = [
    ["Subject", g.subject],
    ["Category", g.category],
    ["Package", `${g.packageCode}, ${g.packageName}`],
    ...(g.reference ? ([["Reference", g.reference]] as [string, string][]) : []),
    ...(g.amount != null ? ([["Amount involved", `Rs. ${g.amount.toLocaleString("en-IN")}`]] as [string, string][]) : []),
    ["Submitted", `${fmtIST(g.createdAt)} IST`],
    ["Acknowledged", `${fmtIST(g.acknowledgedAt)} IST`],
    ["Handled by", `${g.currentOfficerName}, Level ${g.level}`],
    ["To be resolved by", `${fmtIST(g.resolve.dueAt)} IST`],
  ];
  page.drawLine({ start: { x: M, y: y + 14 }, end: { x: M + W, y: y + 14 }, thickness: 0.6, color: rule });
  for (const [k, v] of rows) {
    const lines = wrap(v, 10.5, W - 140);
    text(k, M, y, 9.5, regular, grey);
    lines.forEach((l, i) => text(l, M + 140, y - i * 14, 10.5, k === "To be resolved by" ? bold : regular));
    y -= 14 * lines.length + 8;
    page.drawLine({ start: { x: M, y: y + 14 - 8 + 6 }, end: { x: M + W, y: y + 14 - 8 + 6 }, thickness: 0.4, color: rule });
  }

  // Body
  y -= 18;
  const body = `This is to acknowledge that your grievance has been received and registered. If it is not resolved by the date above, it moves to the next level automatically. Deadlines are counted in working days, which skip Sundays, the 2nd and 4th Saturdays and notified holidays. While the officer waits for information from you, the deadline is paused.\n\nPlease quote ${g.number} in all further correspondence about this matter.`;
  for (const l of wrap(body, 10.5, W)) { text(l, M, y); y -= 15.5; }

  // Footer
  page.drawLine({ start: { x: M, y: 72 }, end: { x: M + W, y: 72 }, thickness: 0.6, color: rule });
  text("This letter was generated by the Grievance Portal and does not need a signature.", M, 56, 8.5, regular, grey);
  return pdf.save();
}
