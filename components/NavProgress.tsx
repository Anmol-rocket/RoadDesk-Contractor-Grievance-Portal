"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Start the bar from code (router.push / router.replace callers). */
export function startNavProgress() {
  window.dispatchEvent(new Event("gp-nav-start"));
}

/**
 * A thin progress bar along the top of the window, in the style of Safari's address-bar
 * loading indicator. It starts the moment an internal link is clicked and finishes when the
 * new page's URL is in place, so every click visibly registers even on a slow connection.
 */
export default function NavProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [width, setWidth] = useState(0);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  useEffect(() => {
    const start = () => {
      clear();
      setState("loading");
      setWidth(12);
      // Creep towards 85%, slowing down, until the page arrives.
      [[120, 35], [500, 55], [1200, 70], [2500, 80], [5000, 86]].forEach(([ms, w]) => timers.current.push(window.setTimeout(() => setWidth(w), ms)));
      // Never hang: give up quietly after 15 s.
      timers.current.push(window.setTimeout(() => setState("idle"), 15000));
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("/api/")) return;
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("gp-nav-start", start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("gp-nav-start", start);
      clear();
    };
  }, []);

  // The URL changed: the new page is in. Finish and fade out.
  useEffect(() => {
    if (state !== "loading") return;
    clear();
    setWidth(100);
    setState("done");
    timers.current.push(window.setTimeout(() => { setState("idle"); setWidth(0); }, 350));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, search]);

  if (state === "idle") return null;
  return (
    <div className="nav-progress" role="progressbar" aria-label="Loading page" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} style={{ opacity: state === "done" ? 0 : 1 }}>
      <div style={{ width: `${width}%` }} />
    </div>
  );
}
