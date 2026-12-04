import Link from "next/link";
import type { Status } from "@/lib/types";
import { RING_COLOR, STATUS_COLOR, type Ring } from "@/lib/ring";
import { IconCheck, IconChevronLeft, IconPause } from "./icons";

const TZ = "Asia/Kolkata";

export function fmt(iso: string | Date | null | undefined, opts: { time?: boolean; year?: boolean } = {}) {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const { time = true, year = true } = opts;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
    ...(time ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(d);
}

export function fmtDay(iso: string | Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}

export function rupees(n: number | null | undefined) {
  if (n == null) return "—";
  if (n >= 1_00_00_000) return `₹${(n / 1_00_00_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} crore`;
  if (n >= 1_00_000) return `₹${(n / 1_00_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} lakh`;
  return "₹" + n.toLocaleString("en-IN");
}

export function StatusLabel({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span className="dot" style={{ background: STATUS_COLOR[status] }} />
      {status}
    </span>
  );
}

export function BreachedTag() {
  return (
    <span className="inline-flex h-[20px] items-center rounded-[5px] px-1.5 text-[11px] font-semibold text-white" style={{ background: "var(--red)" }}>
      Breached
    </span>
  );
}

/** Three short bars: how far up the ladder the grievance has gone. */
export function LevelSteps({ level, label = true }: { level: number; label?: boolean }) {
  const color = level === 1 ? "var(--tint)" : level === 2 ? "var(--orange)" : "var(--red)";
  return (
    <span className="inline-flex items-center gap-1.5" title={`Level ${level}`}>
      <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className="w-[3px] rounded-full" style={{ height: 4 + n * 3, background: n <= level ? color : "var(--fill-hover)" }} />
        ))}
      </span>
      {label ? <span>Level {level}</span> : <span className="sr-only">Level {level}</span>}
    </span>
  );
}

/** The deadline ring: how much of the current SLA window is left. */
export function DeadlineRing({ ring, size = 26, stroke, animate = false, children }: { ring: Ring; size?: number; stroke?: number; animate?: boolean; children?: React.ReactNode }) {
  const sw = stroke ?? Math.max(2.6, size / 9);
  const r = (size - sw) / 2;
  const len = 2 * Math.PI * r;
  const color = RING_COLOR[ring.state];
  const frac = ring.state === "overdue" || ring.state === "breached" ? 1 : ring.remaining;
  const offset = len * (1 - frac);
  const glyph = size >= 22 && !children;
  return (
    <span className="relative inline-flex flex-none items-center justify-center" style={{ width: size, height: size }} aria-label={ring.short} role="img">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity={0.2} strokeWidth={sw} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={offset}
          className={animate ? "ring-arc ring-arc-animate" : "ring-arc"}
          style={{ ["--ring-len" as string]: `${len}px` }}
        />
      </svg>
      {glyph ? (
        <span className="absolute inset-0 flex items-center justify-center" style={{ color }}>
          {ring.state === "paused" ? <IconPause size={size * 0.42} /> : ring.state === "resolved" || ring.state === "closed" ? <IconCheck size={size * 0.46} /> : ring.state === "overdue" || ring.state === "breached" ? <span className="font-bold" style={{ fontSize: size * 0.46, lineHeight: 1 }}>!</span> : null}
        </span>
      ) : null}
      {children ? <span className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</span> : null}
    </span>
  );
}

export function PageHeader({ title, subtitle, back, children }: { title: React.ReactNode; subtitle?: React.ReactNode; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <header className="mb-7">
      {back ? (
        <Link href={back.href} className="link -ml-1.5 mb-2 inline-flex items-center gap-0.5 text-[15px]">
          <IconChevronLeft size={18} />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="t-large">{title}</h1>
          {subtitle ? <div className="t-callout c2 mt-1.5 max-w-[68ch]">{subtitle}</div> : null}
        </div>
        {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
      </div>
    </header>
  );
}

export function Section({ title, aside, footer, children, className = "" }: { title?: React.ReactNode; aside?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title || aside ? (
        <div className="group-header flex items-baseline justify-between gap-3">
          <span>{title}</span>
          {aside ? <span className="font-normal">{aside}</span> : null}
        </div>
      ) : null}
      <div className="group">{children}</div>
      {footer ? <div className="group-footer">{footer}</div> : null}
    </section>
  );
}

export function KV({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="row">
      <span className="row-label c2 t-callout">{label}</span>
      <span className="t-callout text-right text-[color:var(--label)]">{children}</span>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-[color:var(--label-3)]">{icon}</div> : null}
      <div className="t-headline">{title}</div>
      {children ? <div className="t-callout c2 mt-1 max-w-[46ch]">{children}</div> : null}
    </div>
  );
}

export function Spinner({ size = 22 }: { size?: number }) {
  return (
    <span className="spinner inline-block" style={{ width: size, height: size }} role="status" aria-label="Loading">
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} style={{ transform: `rotate(${i * 45}deg)`, animationDelay: `${(i - 8) * 0.1}s` }} />
      ))}
    </span>
  );
}

/** Contacts-style monogram. */
export function Monogram({ name, size = 32 }: { name: string; size?: number }) {
  const parts = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter((p) => /[A-Za-z]/.test(p[0] ?? ""));
  const initials = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  return (
    <span
      className="inline-flex flex-none items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4, background: "linear-gradient(180deg, #a6abb8, #858994)", letterSpacing: "0.02em" }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

/** Calendar-icon date tile: month in red above the day number. */
export function DateTile({ date }: { date: string }) {
  const d = new Date(date + "T00:00:00Z");
  const month = d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  return (
    <span className="inline-flex w-11 flex-none flex-col items-center overflow-hidden rounded-[9px] bg-[color:var(--surface-raised)] shadow-[0_0_0_0.5px_var(--separator-strong)]">
      <span className="w-full pt-[3px] text-center text-[10px] font-semibold leading-none" style={{ color: "var(--red)" }}>{month}</span>
      <span className="rounded-type num pb-[3px] text-[20px] font-medium leading-[1.25]">{d.getUTCDate()}</span>
    </span>
  );
}
