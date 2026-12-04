"use client";

import { useRef, useState } from "react";
import { api } from "@/components/client";
import { Spinner } from "@/components/ui";
import { IconChevronDown } from "@/components/icons";

export default function LoginForm({ demo }: { demo: { email: string; who: string; detail: string }[] }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const pwRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", "POST", { email, password });
      window.location.href = "/grievances";
    } catch (err) {
      setError((err as Error).message === "Wrong email or password" ? "That email and password don’t match an account." : (err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit}>
        <div className={`group group-focus ${error ? "shadow-[0_0_0_1px_var(--red)]" : "shadow-[0_0_0_0.5px_var(--separator-strong)]"}`}>
          <label className="sr-only" htmlFor="email">Email</label>
          <input id="email" className="field-flush" type="email" autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          <div className="mx-4 h-px bg-[color:var(--separator)]" />
          <label className="sr-only" htmlFor="password">Password</label>
          <input id="password" ref={pwRef} className="field-flush" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <p role="alert" className="t-sub mt-2.5 min-h-[18px] px-1" style={{ color: "var(--red-text)" }}>{error}</p>
        <button className="btn btn-primary btn-lg mt-2 w-full" disabled={busy || !email || !password}>
          {busy ? <><Spinner size={16} />Signing in</> : "Sign in"}
        </button>
      </form>

      {demo.length ? (
        <div className="mt-10">
          <button type="button" className="mx-auto flex items-center gap-1 text-[14px]" style={{ color: "var(--tint-text)" }} aria-expanded={showDemo} onClick={() => setShowDemo((s) => !s)}>
            Demo accounts
            <IconChevronDown size={14} style={{ transform: showDemo ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
          </button>
          {showDemo ? (
            <div className="mt-3">
              <div className="group">
                {demo.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    className="row w-full text-left"
                    onClick={() => {
                      setEmail(d.email);
                      setPassword("demo1234");
                      setError("");
                      pwRef.current?.focus();
                    }}
                  >
                    <span className="w-[68px] flex-none t-sub font-semibold">{d.who}</span>
                    <span className="row-label">
                      <span className="block t-callout">{d.detail}</span>
                      <span className="block t-foot c2">{d.email}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="group-footer">Choose an account to fill in its details. Every demo password is demo1234.</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
