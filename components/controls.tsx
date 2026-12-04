"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { api, toast } from "./client";
import { Spinner } from "./ui";

/* ------------------------------------------------------------------ Sheet: iOS form sheet with Cancel / Title / Action */

export function Sheet({ open, onClose, title, action, children, width = 520 }: {
  open: boolean;
  onClose: () => void;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, button[data-autofocus]");
    first?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className="sheet" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="sticky top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center border-b-[0.5px] border-[color:var(--separator)] bg-[color:var(--canvas)]/90 px-3 py-2.5 backdrop-blur-xl">
          <button type="button" className="btn btn-plain justify-self-start" onClick={onClose}>Cancel</button>
          <h2 id={titleId} className="t-headline">{title}</h2>
          <div className="justify-self-end">{action}</div>
        </div>
        <div className="space-y-6 p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ SheetForm: a sheet that posts JSON */

export interface FormField {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "date" | "number" | "select" | "textarea";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  hint?: string;
}

export function SheetForm({ trigger, triggerClass = "btn btn-primary", title, submitLabel, url, method = "POST", sections, extra, width, doneMessage }: {
  trigger: React.ReactNode;
  triggerClass?: string;
  title: string;
  submitLabel: string;
  url: string;
  method?: string;
  sections: { title?: string; footer?: string; fields: FormField[] }[];
  /** Toast shown after a successful save. */
  doneMessage?: string;
  /** Fixed values sent along with the form fields. */
  extra?: Record<string, string>;
  width?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formId = useId();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      await api(url, method, { ...body, ...(extra ?? {}) });
      setOpen(false);
      toast(doneMessage ?? "Saved");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={triggerClass} onClick={() => { setError(""); setOpen(true); }}>{trigger}</button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        width={width}
        action={<button form={formId} className="btn btn-plain font-semibold" disabled={busy}>{busy ? <Spinner size={14} /> : null}{submitLabel}</button>}
      >
        <form id={formId} onSubmit={submit} className="space-y-6">
          {sections.map((s, i) => (
            <div key={i}>
              {s.title ? <div className="group-header">{s.title}</div> : null}
              <div className="group">
                {s.fields.map((f) => <FieldRow key={f.name} f={f} />)}
              </div>
              {s.footer ? <div className="group-footer">{s.footer}</div> : null}
            </div>
          ))}
          {error ? <p role="alert" className="t-callout px-4" style={{ color: "var(--red-text)" }}>{error}</p> : null}
        </form>
      </Sheet>
    </>
  );
}

function FieldRow({ f }: { f: FormField }) {
  const id = useId();
  if (f.type === "textarea") {
    return (
      <div className="row flex-col items-stretch gap-1">
        <label htmlFor={id} className="t-sub c2">{f.label}</label>
        <textarea id={id} name={f.name} required={f.required} placeholder={f.placeholder} defaultValue={f.defaultValue} className="min-h-20 w-full resize-y bg-transparent text-[15px] outline-none placeholder:text-[color:var(--label-3)]" />
      </div>
    );
  }
  return (
    <div className="row py-0">
      <label htmlFor={id} className="w-40 flex-none t-body">{f.label}</label>
      {f.type === "select" ? (
        <select id={id} name={f.name} required={f.required} defaultValue={f.defaultValue ?? ""} className="field-flush cursor-pointer px-0 text-right text-[15px] text-[color:var(--label-2)]">
          {!f.required ? <option value="">None</option> : <option value="" disabled>Choose…</option>}
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input id={id} name={f.name} type={f.type ?? "text"} required={f.required} placeholder={f.placeholder} defaultValue={f.defaultValue} className="field-flush px-0 text-right text-[15px]" autoComplete={f.type === "password" ? "new-password" : "off"} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Alert: Apple-style confirmation */

export function Alert({ open, title, message, confirmLabel, destructive, busy, onCancel, onConfirm }: {
  open: boolean; title: string; message?: string; confirmLabel: string; destructive?: boolean; busy?: boolean;
  onCancel: () => void; onConfirm: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancelRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div ref={ref} className="alert" role="alertdialog" aria-modal="true" aria-label={title}>
        <div className="px-4 pb-4 pt-5">
          <div className="t-headline">{title}</div>
          {message ? <div className="t-sub mt-1 text-[color:var(--label)]">{message}</div> : null}
        </div>
        <div className="grid grid-cols-2 border-t-[0.5px] border-[color:var(--separator-strong)]">
          <button className="h-11 text-[16px] font-normal hover:bg-[color:var(--fill-2)]" style={{ color: "var(--tint-text)" }} onClick={onCancel} data-autofocus>Cancel</button>
          <button className="h-11 border-l-[0.5px] border-[color:var(--separator-strong)] text-[16px] font-semibold hover:bg-[color:var(--fill-2)]" style={{ color: destructive ? "var(--red)" : "var(--tint-text)" }} onClick={onConfirm} disabled={busy}>
            {busy ? <span className="inline-flex justify-center"><Spinner size={16} /></span> : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A button that asks before calling the API. */
export function ConfirmButton({ url, method = "POST", body, label, title, message, confirmLabel, destructive = true, className = "btn btn-destructive btn-sm", ariaLabel }: {
  url: string; method?: string; body?: unknown; label: React.ReactNode; title: string; message?: string; confirmLabel: string; destructive?: boolean; className?: string; ariaLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={ariaLabel}>{label}</button>
      <Alert
        open={open}
        title={error ? "Couldn't complete that" : title}
        message={error || message}
        confirmLabel={confirmLabel}
        destructive={destructive}
        busy={busy}
        onCancel={() => { setOpen(false); setError(""); }}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api(url, method, body);
            setOpen(false);
            toast(confirmLabel === "Remove" ? "Removed" : "Done");
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}

/* ------------------------------------------------------------------ Switch */

export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className="switch" onClick={() => onChange(!checked)} />;
}

/** A switch bound to an API field: PATCHes { [field]: value } and refreshes. */
export function ApiSwitch({ url, field, value, label }: { url: string; field: string; value: boolean; label: string }) {
  const router = useRouter();
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(value), [value]);
  return (
    <Switch
      checked={v}
      disabled={busy}
      label={label}
      onChange={async (next) => {
        setV(next);
        setBusy(true);
        try {
          await api(url, "PATCH", { [field]: next });
          toast(next ? "Turned on" : "Turned off");
          router.refresh();
        } catch (e) {
          setV(!next);
          window.dispatchEvent(new CustomEvent("gp-error", { detail: (e as Error).message }));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

/* ------------------------------------------------------------------ Stepper */

export function Stepper({ value, onChange, min = 1, max = 365, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="num rounded-type min-w-[2ch] text-right text-[17px] font-medium">{value}</span>
      <span className="inline-flex h-8 overflow-hidden rounded-[8px] bg-[color:var(--fill)]" role="group" aria-label={label}>
        <button type="button" className="w-10 text-[20px] leading-none hover:bg-[color:var(--fill-hover)] disabled:opacity-30" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Decrease ${label}`}>−</button>
        <span className="my-1.5 w-px bg-[color:var(--separator-strong)]" />
        <button type="button" className="w-10 text-[20px] leading-none hover:bg-[color:var(--fill-hover)] disabled:opacity-30" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Increase ${label}`}>+</button>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ Toasts: confirmations and background errors */

export function ErrorToast() {
  const [msg, setMsg] = useState<{ text: string; tone: "ok" | "error"; id: number } | null>(null);
  useEffect(() => {
    let timer = 0;
    const show = (tone: "ok" | "error") => (e: Event) => {
      window.clearTimeout(timer);
      setMsg({ text: (e as CustomEvent<string>).detail, tone, id: Date.now() });
      timer = window.setTimeout(() => setMsg(null), tone === "error" ? 5000 : 2400);
    };
    const ok = show("ok");
    const err = show("error");
    window.addEventListener("gp-toast", ok);
    window.addEventListener("gp-error", err);
    return () => {
      window.removeEventListener("gp-toast", ok);
      window.removeEventListener("gp-error", err);
      window.clearTimeout(timer);
    };
  }, []);
  if (!msg) return null;
  return (
    <div key={msg.id} role={msg.tone === "error" ? "alert" : "status"} className="toast">
      {msg.tone === "ok" ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#30d158" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ff6961" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 7v6M12 16.8v.1" /><circle cx="12" cy="12" r="9" /></svg>
      )}
      {msg.text}
    </div>
  );
}
