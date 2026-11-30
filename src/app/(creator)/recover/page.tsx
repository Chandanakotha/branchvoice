"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DemoAccess, EmailSignIn, useAuth, userLabel } from "@/components/auth";
import { Breadcrumbs, Notice, Spinner } from "@/components/ui";

export default function Recover() {
  const router = useRouter();
  const { user, ready, emailEnabled, demoEnabled, signOut } = useAuth();
  const show = () => router.push("/scanners");
  return (
    <div className="mx-auto max-w-md">
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "Recover my scanners" }]} />
      <h1 className="text-2xl font-bold">Forgot your QR code?</h1>
      <p className="mb-4 mt-1 text-ink-soft">Get back to your scanners to view, download, print or edit them. The QR codes themselves do not change.</p>
      {!ready ? <Spinner /> : user ? (
        <div className="card space-y-3 p-6">
          <Notice tone="ok">You are signed in: <b>{userLabel(user)}</b>.</Notice>
          <Link href="/scanners" className="btn-primary w-full">Show my scanners</Link>
          <button className="btn-ghost w-full" onClick={signOut}>Recover a different account</button>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="card p-6">
            <h2 className="mb-1 text-lg font-bold">By registered email</h2>
            {emailEnabled && <p className="mb-4 text-ink-soft">We email a secure, expiring link to the address. Nothing is revealed until the link or code is used.</p>}
            <EmailSignIn cta="Email me a recovery link" onDone={show} />
          </section>
          {demoEnabled && (
            <section className="card p-6">
              <h2 className="mb-1 text-lg font-bold">Demo workspace <span className="badge bg-brand-soft text-brand-dark">Simulated recovery</span></h2>
              <p className="mb-4 text-ink-soft">No email is involved. Your recovery key reopens only the demo workspace it was issued for.</p>
              <DemoAccess restoreOnly onDone={show} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
