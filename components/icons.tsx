/* Line icons drawn in the manner of SF Symbols: 24-unit grid, rounded caps and joins. */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 18, children, strokeWidth = 1.7, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const IconTray = (p: P) => (
  <Svg {...p}>
    <path d="M3.5 13.5 6 5.8A2 2 0 0 1 7.9 4.5h8.2A2 2 0 0 1 18 5.8l2.5 7.7" />
    <path d="M3.5 13.5V17a2.5 2.5 0 0 0 2.5 2.5h12a2.5 2.5 0 0 0 2.5-2.5v-3.5h-5.2a3.3 3.3 0 0 1-6.6 0Z" />
  </Svg>
);
export const IconPlusCircle = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.75" />
    <path d="M12 8v8M8 12h8" />
  </Svg>
);
export const IconPlus = (p: P) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconChart = (p: P) => (
  <Svg {...p}>
    <path d="M5 19.5V13M10 19.5V8M15 19.5v-9M20 19.5V4.5" />
  </Svg>
);
export const IconBell = (p: P) => (
  <Svg {...p}>
    <path d="M6.2 16.5V11a5.8 5.8 0 0 1 11.6 0v5.5l1.7 2H4.5Z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </Svg>
);
export const IconPeople = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
    <circle cx="16.5" cy="9.5" r="2.5" />
    <path d="M15.8 14.1c2.4-.2 4.3 1.3 4.8 4.4" />
  </Svg>
);
export const IconBox = (p: P) => (
  <Svg {...p}>
    <path d="m12 3 8 4.2v9.6L12 21l-8-4.2V7.2Z" />
    <path d="m4 7.2 8 4.2 8-4.2M12 11.4V21" />
  </Svg>
);
export const IconRoute = (p: P) => (
  <Svg {...p}>
    <circle cx="6" cy="18" r="2.2" />
    <circle cx="18" cy="6" r="2.2" />
    <path d="M8.2 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.8" />
  </Svg>
);
export const IconCalendar = (p: P) => (
  <Svg {...p}>
    <rect x="3.75" y="5" width="16.5" height="15" rx="3" />
    <path d="M3.75 9.5h16.5M8 3v3.5M16 3v3.5" />
  </Svg>
);
export const IconLeave = (p: P) => (
  <Svg {...p}>
    <rect x="3.75" y="5" width="16.5" height="15" rx="3" />
    <path d="M3.75 9.5h16.5M8 3v3.5M16 3v3.5M9 14.75h6" />
  </Svg>
);
export const IconGear = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5" />
    <circle cx="12" cy="12" r="6.6" />
  </Svg>
);
export const IconList = (p: P) => (
  <Svg {...p}>
    <path d="M9 6.5h11M9 12h11M9 17.5h11" />
    <circle cx="4.75" cy="6.5" r="0.9" fill="currentColor" />
    <circle cx="4.75" cy="12" r="0.9" fill="currentColor" />
    <circle cx="4.75" cy="17.5" r="0.9" fill="currentColor" />
  </Svg>
);
export const IconClock = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.75" />
    <path d="M12 7v5.2l3.4 2" />
  </Svg>
);
export const IconLock = (p: P) => (
  <Svg {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
  </Svg>
);
export const IconClip = (p: P) => (
  <Svg {...p}>
    <path d="m19 11.5-7.1 7.1a4.6 4.6 0 0 1-6.5-6.5l7.8-7.8a3 3 0 0 1 4.3 4.3l-7.6 7.6a1.4 1.4 0 0 1-2-2l7-7" />
  </Svg>
);
export const IconStar = ({ filled, ...p }: P & { filled?: boolean }) => (
  <Svg {...p} fill={filled ? "currentColor" : "none"}>
    <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z" />
  </Svg>
);
export const IconChevronRight = (p: P) => (
  <Svg strokeWidth={2.2} {...p}>
    <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
  </Svg>
);
export const IconChevronLeft = (p: P) => (
  <Svg strokeWidth={2.2} {...p}>
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </Svg>
);
export const IconChevronDown = (p: P) => (
  <Svg strokeWidth={2} {...p}>
    <path d="m6 9.5 6 6 6-6" />
  </Svg>
);
export const IconArrowUp = (p: P) => (
  <Svg strokeWidth={2} {...p}>
    <path d="M12 19V5.5M6 11.5l6-6 6 6" />
  </Svg>
);
export const IconCheck = (p: P) => (
  <Svg strokeWidth={2.2} {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
export const IconCheckCircle = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.75" />
    <path d="m8.2 12.3 2.6 2.6 5-5.3" />
  </Svg>
);
export const IconWarning = (p: P) => (
  <Svg {...p}>
    <path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.4 12.9a2 2 0 0 1-1.7 3H4.6a2 2 0 0 1-1.7-3Z" />
    <path d="M12 9.5v4M12 16.8v.1" />
  </Svg>
);
export const IconPause = (p: P) => (
  <Svg strokeWidth={2.4} {...p}>
    <path d="M9 7v10M15 7v10" />
  </Svg>
);
export const IconSearch = (p: P) => (
  <Svg {...p}>
    <circle cx="10.5" cy="10.5" r="6.25" />
    <path d="m15.2 15.2 4.8 4.8" />
  </Svg>
);
export const IconDownload = (p: P) => (
  <Svg {...p}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
    <path d="M5 15.5v2.5A2 2 0 0 0 7 20h10a2 2 0 0 0 2-2v-2.5" />
  </Svg>
);
export const IconDoc = (p: P) => (
  <Svg {...p}>
    <path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8Z" />
    <path d="M14 3.5V8h4.5M9 12.5h6M9 16h4" />
  </Svg>
);
export const IconXmark = (p: P) => (
  <Svg strokeWidth={2} {...p}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Svg>
);
export const IconSidebar = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <path d="M9.5 4.5v15" />
  </Svg>
);
export const IconBubble = (p: P) => (
  <Svg {...p}>
    <path d="M12 4.5c4.6 0 8 2.9 8 6.6s-3.4 6.6-8 6.6c-.8 0-1.6-.1-2.3-.3L5.5 19.5l.9-3.4c-1.5-1.2-2.4-2.9-2.4-5 0-3.7 3.4-6.6 8-6.6Z" />
  </Svg>
);
export const IconEnvelope = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
    <path d="m4.5 7 7.5 6 7.5-6" />
  </Svg>
);
export const IconLink = (p: P) => (
  <Svg {...p}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </Svg>
);
export const IconUndo = (p: P) => (
  <Svg {...p}>
    <path d="M9 8.5H15a5 5 0 0 1 0 10h-3" />
    <path d="m12 5-3.5 3.5L12 12" />
  </Svg>
);
export const IconTrash = (p: P) => (
  <Svg {...p}>
    <path d="M4.5 6.5h15M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.5 6.5l.8 12.2a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-12.2" />
  </Svg>
);
export const IconPerson = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5.5 19.5c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
  </Svg>
);
export const IconSignOut = (p: P) => (
  <Svg {...p}>
    <path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7" />
    <path d="M11 12h9M17 8.5l3.5 3.5-3.5 3.5" />
  </Svg>
);
export const IconMenu = (p: P) => (
  <Svg {...p}>
    <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
  </Svg>
);

/** App mark: two lanes converging toward the horizon. Used as the app icon and favicon. */
export function AppMark({ size = 28 }: { size?: number }) {
  // No gradient ids: the mark appears more than once per page (sidebar and phone bar).
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14.5" fill="#0a74e8" />
      <rect width="64" height="32" rx="14.5" fill="#fff" opacity="0.1" />
      <rect y="14" width="64" height="18" fill="#fff" opacity="0.1" />
      <path d="M22 52 29.4 16M42 52 34.6 16" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity="0.95" />
      <path d="M32 47v-4.5M32 36.5V33M32 27.5v-2.6M32 20.5v-1.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
