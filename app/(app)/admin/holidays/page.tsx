import type { Metadata } from "next";
import { pageUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { now } from "@/lib/clock";
import { isSecondOrFourthSaturday, istDateKey } from "@/lib/workcal";
import { DateTile, Empty, PageHeader, Section } from "@/components/ui";
import { ConfirmButton, SheetForm } from "@/components/controls";
import { IconCalendar, IconPlus, IconTrash } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Holidays" };

export default async function HolidaysPage() {
  await pageUser("admin");
  const { holidays } = await cols();
  const [list, t] = await Promise.all([holidays.find().sort({ date: 1 }).toArray(), now()]);
  const today = istDateKey(t);
  const years = [...new Set(list.map((h) => h.date.slice(0, 4)))];
  const weekday = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const alreadyOff = (d: string) => new Date(d + "T00:00:00Z").getUTCDay() === 0 ? "Sunday, already a day off" : isSecondOrFourthSaturday(d) ? "A 2nd or 4th Saturday, already a day off" : null;

  return (
    <div className="max-w-[720px] space-y-8">
      <PageHeader title="Holidays" subtitle="Working days skip Sundays, the 2nd and 4th Saturdays, and every date here. Deadlines worked out from now on use the updated list.">
        <SheetForm
          trigger={<><IconPlus size={16} />Add holiday</>}
          title="New holiday"
          submitLabel="Add"
          url="/api/admin/holidays"
          sections={[{ footer: "Festival dates change every year. Add each year’s dates once the government calendar is out.", fields: [
            { name: "date", label: "Date", type: "date", required: true },
            { name: "name", label: "Name", required: true, placeholder: "Diwali" },
          ] }]}
        />
      </PageHeader>
      {list.length === 0 ? (
        <div className="group"><Empty icon={<IconCalendar size={40} strokeWidth={1.3} />} title="No holidays">Add national, state and festival holidays so deadlines skip them.</Empty></div>
      ) : (
        years.map((y) => (
          <Section key={y} title={y} aside={<span className="c2">{list.filter((h) => h.date.startsWith(y)).length} holidays</span>}>
            {list.filter((h) => h.date.startsWith(y)).map((h) => {
              const note = alreadyOff(h.date);
              return (
                <div key={h._id.toHexString()} className="row" style={{ ["--inset" as string]: "72px", opacity: h.date < today ? 0.55 : 1 }}>
                  <DateTile date={h.date} />
                  <div className="row-label">
                    <div className="t-callout font-medium">{h.name}</div>
                    <div className="t-foot c2">{note ?? weekday(h.date)}{h.date < today ? ". Past" : ""}</div>
                  </div>
                  <ConfirmButton
                    url={`/api/admin/holidays?id=${h._id.toHexString()}`}
                    method="DELETE"
                    label={<IconTrash size={16} />}
                    ariaLabel={`Remove ${h.name}`}
                    className="btn btn-icon"
                    title={`Remove ${h.name}?`}
                    message="Deadlines worked out from now on will count this date as a working day."
                    confirmLabel="Remove"
                  />
                </div>
              );
            })}
          </Section>
        ))
      )}
    </div>
  );
}
