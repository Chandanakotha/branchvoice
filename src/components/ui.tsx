"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { FileRef, ScannerStatus } from "@/lib/types";
import { Alert, Check, ChevronRight, Close } from "./Icons";

export const Spinner = ({ label = "Loading…" }: { label?: string }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-ink-mute" role="status">
    <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-brand-soft border-t-brand" />
    <p className="text-sm">{label}</p>
  </div>
);

export function ErrorBox({ message, onRetry, children }: { message: string; onRetry?: () => void; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-bad-soft p-4 text-sm text-bad">
      <Alert className="shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && <button className="btn-ghost btn-sm" onClick={onRetry}>Try again</button>}
      {children}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "ok"; children: ReactNode }) {
  const style = { info: "bg-brand-soft text-brand-dark", warn: "bg-warn-soft text-warn", ok: "bg-ok-soft text-ok" }[tone];
  return <div className={`rounded-lg px-3.5 py-2.5 text-sm ${style}`}>{children}</div>;
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-[#cdd6e6] bg-white/60 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-dark">{icon}</span>
      <h3 className="mt-3 text-base font-bold">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-ink-soft">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function BankAvatar({ name, logo, size = 40 }: { name: string; logo: FileRef | null; size?: number }) {
  const initials = name.split(/\s+/).filter((w) => !/^(of|the|and)$/i.test(w)).map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "?";
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo.url} alt={`${name} logo`} width={size} height={size} className="shrink-0 rounded-lg border border-line bg-white object-contain p-0.5" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-lg border border-brand-ring bg-brand-soft font-bold text-brand-dark" style={{ width: size, height: size, fontSize: size * 0.32 }}>
      {initials}
    </span>
  );
}

export function StatusBadge({ status }: { status: ScannerStatus | "demo" }) {
  const map = {
    draft: ["Draft", "bg-paper text-ink-soft ring-1 ring-line"],
    active: ["Active", "bg-ok-soft text-ok"],
    changes: ["Unpublished changes", "bg-warn-soft text-warn"],
    demo: ["Demo", "bg-brand-soft text-brand-dark"],
  } as const;
  return <span className={`badge ${map[status][1]}`}>{map[status][0]}</span>;
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-ink-mute">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight width={14} height={14} />}
          {it.href ? <Link href={it.href} className="flex min-h-[44px] min-w-[44px] items-center text-brand underline underline-offset-4">{it.label}</Link> : <span aria-current="page" className="font-semibold text-ink-soft">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus], input, select, textarea, button:not([data-close])")?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = ""; before?.focus?.(); };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={`bv-in max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6 ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button data-close className="-mr-2 -mt-2 flex h-12 w-12 items-center justify-center rounded-lg text-ink-mute hover:bg-paper" onClick={onClose} aria-label="Close"><Close /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, children, confirmLabel, danger, busy, onConfirm, onCancel }: {
  title: string; children: ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="text-sm text-ink-soft">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onCancel} data-autofocus>Cancel</button>
        <button className={danger ? "btn-danger" : "btn-primary"} onClick={onConfirm} disabled={busy}>{busy ? "Please wait…" : confirmLabel}</button>
      </div>
    </Modal>
  );
}

type Toast = { id: number; text: string; tone: "ok" | "bad" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "bad") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: "ok" | "bad" = "ok") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, text, tone }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), tone === "ok" ? 3500 : 7000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {list.map((t) => (
          <p key={t.id} className={`bv-in flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${t.tone === "ok" ? "bg-ink" : "bg-bad"}`}>
            {t.tone === "ok" ? <Check width={16} height={16} /> : <Alert width={16} height={16} />} {t.text}
          </p>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Field({ label, error, hint, required, children }: { label: string; error?: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="field-label">{label}{required && <span className="text-bad"> *</span>}</span>
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-bad">{error}</span> : hint ? <span className="hint block">{hint}</span> : null}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className="flex h-12 w-14 shrink-0 items-center justify-center rounded-lg">
      <span className={`relative h-7 w-12 rounded-full transition-colors ${checked ? "bg-brand" : "bg-[#8d99b0]"}`}>
        <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
