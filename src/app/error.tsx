"use client";
import Link from "next/link";

/** Shown if a screen fails to render. No technical details are exposed. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-ink-soft">Please try again. At a bank branch, the staff can help you in person.</p>
      <button className="btn-primary btn-lg" onClick={reset}>Try again</button>
      <Link href="/" className="btn-ghost">Go to the dashboard</Link>
    </main>
  );
}
