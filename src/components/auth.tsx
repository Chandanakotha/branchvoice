"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiFail } from "./api";
import { ErrorBox, Field, Notice, Spinner, useToast } from "./ui";
import { Check, Copy, Mail, Person, Shield } from "./Icons";

export interface User { id: string; method: "email" | "demo" }
interface Me { user: User | null; emailEnabled: boolean; demoEnabled: boolean }
interface Auth extends Me {
  ready: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}
const initial: Me = { user: null, emailEnabled: false, demoEnabled: false };
const Ctx = createContext<Auth>({ ...initial, ready: false, refresh: async () => {}, signOut: async () => {} });
export const useAuth = () => useContext(Ctx);

/** How an account is named on screen. A demo workspace is never presented as a verified person. */
export const userLabel = (u: User) => (u.method === "email" ? u.id : `Demo workspace ${u.id.slice(-4).toUpperCase()}`);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Me & { ready: boolean }>({ ...initial, ready: false });
  const refresh = useCallback(async () => {
    try {
      setState({ ...(await api<Me>("/api/auth/me")), ready: true });
    } catch {
      setState((s) => ({ ...s, ready: true }));
    }
  }, []);
  const signOut = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    await refresh();
  }, [refresh]);
  useEffect(() => { refresh(); }, [refresh]);
  return <Ctx.Provider value={{ ...state, refresh, signOut }}>{children}</Ctx.Provider>;
}

function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError((e as ApiFail).message); }
    setBusy(false);
  };
  return { busy, error, setError, run };
}

/** Email → one-time code. The code only ever arrives by email; this screen never receives it. */
export function EmailSignIn({ cta = "Email me a sign-in code", onDone }: { cta?: string; onDone?: () => void }) {
  const { refresh, emailEnabled } = useAuth();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, setError, run } = useRun();

  if (!emailEnabled) {
    return (
      <Notice tone="info">
        <b className="flex items-center gap-2"><Mail width={18} height={18} /> Email sign-in needs setup</b>
        <p className="mt-1">No email service is connected to this server, so no address can be verified and no email is sent. The person running it can set <code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code> and <code>PUBLIC_BASE_URL</code>.</p>
      </Notice>
    );
  }
  const request = () => run(async () => { setCode(""); await api("/api/auth/request", { body: { email } }); setSent(true); });
  const verify = () => run(async () => {
    await api("/api/auth/verify", { body: { email, code } });
    await refresh();
    onDone?.();
  });

  if (!sent) {
    return (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); request(); }}>
        <Field label="Email address" required hint="Scanners created with this account are owned by this address.">
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourbranch.example" />
        </Field>
        {error && <ErrorBox message={error} />}
        <button className="btn-primary w-full" disabled={busy}><Mail width={20} height={20} /> {busy ? "Please wait…" : cta}</button>
      </form>
    );
  }
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); verify(); }}>
      <Notice tone="ok">We sent a code and a sign-in link to <b>{email}</b>. They expire in 15 minutes.</Notice>
      <Field label="6-digit code" required>
        <input className="input font-mono text-lg tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      </Field>
      {error && <ErrorBox message={error} />}
      <button className="btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Verify and continue"}</button>
      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" className="link" onClick={() => { setSent(false); setError(""); }}>Use another email</button>
        <button type="button" className="link" onClick={request} disabled={busy}>Send a new code</button>
      </div>
    </form>
  );
}

/** Start a private demo workspace, or reopen one with its recovery key. Simulated sign-in, clearly labelled. */
export function DemoAccess({ onDone, restoreOnly }: { onDone?: () => void; restoreOnly?: boolean }) {
  const { refresh, demoEnabled } = useAuth();
  const toast = useToast();
  const [key, setKey] = useState("");
  const [issued, setIssued] = useState("");
  const [restoring, setRestoring] = useState(!!restoreOnly);
  const { busy, error, setError, run } = useRun();
  if (!demoEnabled) return null;

  const start = () => run(async () => { setIssued((await api<{ recoveryKey: string }>("/api/auth/demo", { method: "POST", body: {} })).recoveryKey); });
  const done = async () => { await refresh(); onDone?.(); };
  const restore = () => run(async () => { await api("/api/auth/demo", { body: { recoveryKey: key } }); await done(); });

  if (issued) {
    return (
      <div className="space-y-4" data-testid="demo-key-box">
        <Notice tone="warn">
          <b>Save this recovery key now. It is shown only once.</b>
          <p className="mt-1">It is the only way to reopen this demo workspace on another device or after signing out.</p>
        </Notice>
        <p className="break-all rounded-xl border border-line bg-paper px-3 py-4 text-center font-mono text-lg font-bold" data-testid="demo-key">{issued}</p>
        <button className="btn-ghost w-full" onClick={() => navigator.clipboard?.writeText(issued).then(() => toast("Recovery key copied"), () => toast("Select the key and copy it.", "bad"))}><Copy width={20} height={20} /> Copy key</button>
        <button className="btn-primary w-full" onClick={done}><Check width={20} height={20} /> I saved it, continue</button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {!restoreOnly && (
        <button className="btn-primary btn-lg w-full" onClick={start} disabled={busy}><Person width={20} height={20} /> Start a demo workspace</button>
      )}
      {restoring ? (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); restore(); }}>
          <Field label="Demo recovery key" required>
            <input className="input font-mono uppercase" required value={key} onChange={(e) => setKey(e.target.value)} placeholder="BVD-XXXXX-XXXXX-XXXXX-XXXXX" autoComplete="off" />
          </Field>
          <button className="btn-soft w-full" disabled={busy || !key.trim()}>Reopen my demo workspace</button>
        </form>
      ) : (
        <button type="button" className="link w-full justify-center" onClick={() => { setRestoring(true); setError(""); }}>I have a demo recovery key</button>
      )}
      {error && <ErrorBox message={error} />}
      <p className="flex gap-2 text-sm text-ink-mute"><Shield className="mt-0.5 shrink-0" width={18} height={18} /><span><b>Simulated sign-in.</b> A demo workspace is private to you, proves no identity, and cannot open anything owned by an email account.</span></p>
    </div>
  );
}

export function SignInOptions({ onDone }: { onDone?: () => void }) {
  const { emailEnabled, demoEnabled } = useAuth();
  // The working option comes first.
  const email = <div key="email">{demoEnabled && <p className="label mb-2">Email account</p>}<EmailSignIn onDone={onDone} /></div>;
  const demo = demoEnabled && <div key="demo">{emailEnabled && <p className="label mb-2">Or try it without email</p>}<DemoAccess onDone={onDone} /></div>;
  return <div className="space-y-6 [&>*+*]:border-t [&>*+*]:border-line [&>*+*]:pt-5">{emailEnabled ? [email, demo] : [demo, email]}</div>;
}

/** Pages that manage scanners need an account first. */
export function RequireUser({ children, reason }: { children: ReactNode; reason: string }) {
  const { ready, user } = useAuth();
  if (!ready) return <Spinner />;
  if (!user) {
    return (
      <div className="mx-auto max-w-md">
        <div className="card p-6">
          <h1 className="text-2xl font-bold">Sign in to continue</h1>
          <p className="mb-5 mt-1 text-ink-soft">{reason}</p>
          <SignInOptions />
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
