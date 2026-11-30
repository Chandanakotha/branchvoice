import type { Metadata } from "next";
import Link from "next/link";
import { Mic } from "@/components/Icons";
import ReturnToAssistant from "@/components/ReturnToAssistant";

export const metadata: Metadata = { title: "Page not found — BranchVoice" };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center gap-2.5 px-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white"><Mic width={20} height={20} /></span>
          <span className="text-lg font-bold tracking-tight">BranchVoice</span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12 text-center">
        <div className="card p-8">
          <p className="text-5xl font-bold text-brand">404</p>
          <h1 className="mt-3 text-2xl font-bold">We couldn&apos;t find that page</h1>
          <p className="mt-2 text-ink-soft">The page or scanner link may be mistyped or no longer available. If you scanned a QR code at a bank, please ask the branch staff for help.</p>
          <div className="mt-6 grid gap-3">
            <ReturnToAssistant />
            <Link href="/" className="btn-primary btn-lg">Go to the dashboard</Link>
            <Link href="/scan" className="btn-ghost">Scan a QR code</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
