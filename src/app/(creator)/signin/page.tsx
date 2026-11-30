"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, ApiFail } from "@/components/api";
import { SignInOptions, useAuth, userLabel } from "@/components/auth";
import { ErrorBox, Spinner } from "@/components/ui";

export default function SignInPage() {
  return <Suspense fallback={<Spinner />}><SignIn /></Suspense>;
}

function SignIn() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const { user, ready, refresh, signOut } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const done = () => router.push("/scanners");

  // The link is only used after a click, so mail scanners that open links don't consume it.
  async function useLink() {
    setBusy(true); setError("");
    try {
      await api("/api/auth/verify", { body: { token } });
      await refresh();
      done();
    } catch (e) {
      setError((e as ApiFail).message);
      setBusy(false);
    }
  }

  if (!ready) return <Spinner />;
  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6">
        {token ? (
          <>
            <h1 className="text-xl font-bold">Open your scanners</h1>
            <p className="mb-5 mt-1 text-sm text-ink-soft">This one-time link signs you in on this device.</p>
            {error && <div className="mb-3"><ErrorBox message={error} /></div>}
            <button className="btn-primary w-full" onClick={useLink} disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
            <p className="mt-4 text-center"><Link className="link" href="/recover">Request a new link</Link></p>
          </>
        ) : user ? (
          <>
            <h1 className="text-xl font-bold">You&apos;re signed in</h1>
            <p className="mb-5 mt-1 text-sm text-ink-soft">{userLabel(user)}</p>
            <div className="grid gap-2">
              <Link className="btn-primary" href="/scanners">Go to My Scanners</Link>
              <button className="btn-ghost" onClick={signOut}>Sign out and use another account</button>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Sign in</h1>
            <p className="mb-5 mt-1 text-sm text-ink-soft">No passwords. Choose how you want to manage your scanners.</p>
            <SignInOptions onDone={done} />
          </>
        )}
      </div>
    </div>
  );
}
