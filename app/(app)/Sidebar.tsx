"use client";

import Link, { useLinkStatus } from "next/link";
import { Spinner } from "@/components/ui";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import {
  AppMark, IconBell, IconBox, IconCalendar, IconChart, IconClock, IconGear, IconLeave, IconList,
  IconMenu, IconPeople, IconPlusCircle, IconRoute, IconSignOut, IconTray, IconXmark,
} from "@/components/icons";
import type { Role } from "@/lib/types";

interface Props {
  user: { name: string; role: Role; detail: string };
  unread: number;
  openCount: number;
  clock: string | null;
  clockAdmin: boolean;
}

type Item = { href: string; label: string; icon: React.ReactNode; badge?: number; exact?: boolean };

export default function Sidebar({ user, unread, openCount, clock, clockAdmin }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const main: Item[] = [
    { href: "/grievances", label: user.role === "officer" ? "My grievances" : "Grievances", icon: <IconTray />, badge: openCount, exact: true },
    ...(user.role === "contractor" ? [{ href: "/grievances/new", label: "Raise a grievance", icon: <IconPlusCircle /> }] : []),
    ...(user.role !== "contractor" ? [{ href: "/dashboard", label: "Dashboard", icon: <IconChart /> }] : []),
    { href: "/notifications", label: "Notifications", icon: <IconBell />, badge: unread },
  ];
  const admin: Item[] = user.role === "admin"
    ? [
        { href: "/admin/users", label: "Users", icon: <IconPeople /> },
        { href: "/admin/packages", label: "Packages", icon: <IconBox /> },
        { href: "/admin/routing", label: "Routing", icon: <IconRoute /> },
        { href: "/admin/holidays", label: "Holidays", icon: <IconCalendar /> },
        { href: "/admin/leaves", label: "Officer leave", icon: <IconLeave /> },
        { href: "/admin/settings", label: "Settings", icon: <IconGear /> },
        { href: "/admin/audit", label: "Audit log", icon: <IconList /> },
        ...(clockAdmin ? [{ href: "/admin/clock", label: "Test clock", icon: <IconClock /> }] : []),
      ]
    : [];

  const isActive = (i: Item) =>
    i.exact ? path === i.href || (path.startsWith(i.href + "/") && !path.startsWith("/grievances/new")) : path === i.href || path.startsWith(i.href + "/");

  const nav = (
    <nav className="flex flex-col gap-5" aria-label="Main">
      <ul className="flex flex-col gap-px">
        {main.map((i) => <NavLink key={i.href} item={i} active={isActive(i)} />)}
      </ul>
      {admin.length ? (
        <div>
          <div className="mb-1 px-2.5 text-[12px] font-semibold text-[color:var(--label-2)]">Administration</div>
          <ul className="flex flex-col gap-px">
            {admin.map((i) => <NavLink key={i.href} item={i} active={isActive(i)} />)}
          </ul>
        </div>
      ) : null}
    </nav>
  );

  const clockChip = clock ? (
    <Link
      href={clockAdmin ? "/admin/clock" : "#"}
      className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-[12px] leading-tight"
      style={{ background: "color-mix(in srgb, var(--orange) 14%, transparent)", color: "var(--orange-text)" }}
    >
      <IconClock size={16} />
      <span>
        <span className="block font-semibold">Test clock on</span>
        <span className="num">{new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(clock))}</span>
      </span>
    </Link>
  ) : null;

  const footer = (
    <div className="flex flex-col gap-3">
      {clockChip}
      <div className="flex items-center gap-2.5 px-1">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold">{user.name}</div>
          <div className="truncate text-[12px] text-[color:var(--label-2)]">{user.detail}</div>
        </div>
        <button
          className="btn-icon btn"
          title="Sign out"
          aria-label="Sign out"
          onClick={async () => {
            await api("/api/auth/logout", "POST");
            window.location.href = "/login";
          }}
        >
          <IconSignOut size={18} />
        </button>
      </div>
    </div>
  );

  const brand = (
    <Link href="/grievances" className="flex items-center gap-2.5 px-1.5">
      <AppMark size={26} />
      <span className="text-[15px] font-semibold tracking-[-0.012em]">Grievance Portal</span>
    </Link>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sidebar sticky top-0 hidden h-screen flex-col justify-between border-r-[0.5px] border-[color:var(--separator-strong)] px-3 pb-4 pt-5 md:flex">
        <div className="flex min-h-0 flex-col gap-6 overflow-y-auto">
          {brand}
          {nav}
        </div>
        {footer}
      </aside>

      {/* Phone top bar */}
      <div className="sidebar sticky top-0 z-30 flex items-center justify-between border-b-[0.5px] border-[color:var(--separator-strong)] px-4 py-2.5 md:hidden">
        {brand}
        <button className="btn btn-icon" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <IconMenu size={20} />
        </button>
      </div>
      {clock ? <div className="px-4 pt-3 md:hidden">{clockChip}</div> : null}

      {open ? (
        <div className="backdrop items-stretch justify-end p-0 md:hidden" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="flex h-full w-[min(86vw,320px)] flex-col justify-between bg-[color:var(--canvas)] px-3 pb-6 pt-4 shadow-[var(--shadow-float)]" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                {brand}
                <button className="btn btn-icon" aria-label="Close menu" onClick={() => setOpen(false)}><IconXmark size={18} /></button>
              </div>
              {nav}
            </div>
            {footer}
          </div>
        </div>
      ) : null}
    </>
  );
}

function NavLink({ item, active }: { item: Item; active: boolean }) {
  return (
    <li>
      <Link href={item.href} className="side-link" aria-current={active ? "page" : undefined}>
        {item.icon}
        <span className="truncate">{item.label}</span>
        <NavTrail badge={item.badge} />
      </Link>
    </li>
  );
}

/** The count on the right, or a spinner while that page is loading. */
function NavTrail({ badge }: { badge?: number }) {
  const { pending } = useLinkStatus();
  if (pending) return <span className="side-badge"><Spinner size={13} /></span>;
  return badge ? <span className="side-badge">{badge}</span> : null;
}
