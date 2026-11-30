"use client";
import Link from "next/link";
import type { BankSummary, ScannerSummary } from "@/lib/types";
import { SAMPLE_ID, SAMPLE_SNAPSHOT } from "@/lib/sample";
import { useLoad } from "@/components/api";
import { useAuth } from "@/components/auth";
import { customerUrl, QrImage, useBaseUrl } from "@/components/qr";
import { BankAvatar, ErrorBox, Spinner, StatusBadge, formatDate } from "@/components/ui";
import { Bank, ChevronRight, Mic, Plus, QrIcon } from "@/components/Icons";

const STEPS = [
  "Add your services, forms, documents and counter photos.",
  "Print the branch's QR code.",
  "Visitors scan it, then speak, type or tap.",
];

export default function Dashboard() {
  const { user, ready } = useAuth();
  const scanners = useLoad<{ scanners: ScannerSummary[] }>(user ? "/api/scanners" : null);
  const banks = useLoad<{ banks: BankSummary[] }>(user ? "/api/banks" : null);
  const list = user ? scanners.data?.scanners ?? [] : [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight md:text-3xl">Voice guidance for bank branch visitors</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">What to bring, how to fill the form and which counter to go to, in English, తెలుగు or हिन्दी.</p>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SampleCard />

        <section className="card p-5 md:p-6" aria-labelledby="staff">
          <p className="label">For branch staff</p>
          <h2 id="staff" className="mt-1 text-xl font-bold">Set up your branch</h2>
          <ol className="mt-4 space-y-3">
            {STEPS.map((text, i) => (
              <li key={text} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-dark">{i + 1}</span>
                <span className="text-ink-soft">{text}</span>
              </li>
            ))}
          </ol>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Link href="/scanners/new" className="btn-primary btn-lg"><Plus width={20} height={20} /> Create New Scanner</Link>
            {user
              ? <Link href="/scanners" className="btn-ghost btn-lg">My Scanners</Link>
              : <Link href="/recover" className="btn-ghost btn-lg">Forgot QR?</Link>}
          </div>
        </section>
      </div>

      {(!ready || user) && (
        <div className="space-y-5">
          <section className="card" aria-labelledby="mine">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
              <h2 id="mine" className="text-lg font-bold">My scanners</h2>
              {list.length > 0 && <Link href="/scanners" className="link text-sm">View all ({list.length})</Link>}
            </header>
            {!ready || scanners.loading ? (
              <Spinner label="Loading your scanners…" />
            ) : scanners.error ? (
              <div className="p-5"><ErrorBox message={scanners.error.message} onRetry={scanners.reload} /></div>
            ) : list.length === 0 ? (
              <p className="flex items-center gap-2 p-5 text-sm text-ink-mute"><QrIcon /> No scanners yet. Create one for your branch.</p>
            ) : (
              <ul className="divide-y divide-line">
                {list.slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <Link href={s.status === "draft" ? `/scanners/${s.id}/edit` : `/scanners/${s.id}`} className="flex min-h-[72px] items-center gap-3 px-5 py-3 hover:bg-paper">
                      <BankAvatar name={s.bankName} logo={s.bankLogo} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{s.branchName || "Untitled branch"}</span>
                        <span className="block truncate text-sm text-ink-mute">{s.bankName}{s.branchCode && ` · ${s.branchCode}`} · Created {formatDate(s.createdAt)}</span>
                      </span>
                      <StatusBadge status={s.status} />
                      <ChevronRight className="shrink-0 text-ink-mute" width={20} height={20} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {user && (
            <section className="card" aria-labelledby="banks">
              <header className="border-b border-line px-5 py-3"><h2 id="banks" className="text-lg font-bold">Saved bank configurations</h2></header>
              {banks.error ? <div className="p-5"><ErrorBox message={banks.error.message} onRetry={banks.reload} /></div> : banks.data?.banks.length ? (
                <ul className="grid gap-3 p-4 sm:grid-cols-2">
                  {banks.data.banks.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 rounded-lg border border-line p-3">
                      <BankAvatar name={b.name} logo={b.logo} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{b.name}</span>
                        <span className="block text-sm text-ink-mute">{b.serviceCount} services · {b.scannerCount} {b.scannerCount === 1 ? "branch" : "branches"}</span>
                      </span>
                      <Link href={`/scanners/new?bank=${b.id}`} className="btn-ghost !w-12 !px-0" aria-label={`Add a ${b.name} branch`} title="Add a branch"><Plus width={20} height={20} /></Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 p-5 text-sm text-ink-mute"><Bank /> Banks you create are saved here and reused for new branches.</p>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function SampleCard() {
  const { base } = useBaseUrl();
  const s = SAMPLE_SNAPSHOT;
  return (
    <section className="card p-5 md:p-6" aria-label="Sample scanner" data-testid="sample-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label">For visitors</p>
          <h2 className="mt-1 text-xl font-bold">Try the visitor demo</h2>
        </div>
        <StatusBadge status="demo" />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <BankAvatar name={s.bank.name} logo={s.bank.logo} size={48} />
        <div className="min-w-0">
          <p className="font-bold leading-tight">{s.bank.name}</p>
          <p className="text-sm text-ink-soft">{s.branch.name} · fictional sample</p>
        </div>
      </div>
      <Link href={`/s/${SAMPLE_ID}`} className="btn-primary btn-lg mt-4 w-full text-lg"><Mic width={22} height={22} /> Start visitor demo</Link>
      <div className="mt-4 flex items-center gap-4 border-t border-line pt-4">
        <QrImage url={base ? customerUrl(base, SAMPLE_ID) : ""} size={132} label="Sample scanner QR code" />
        <div className="min-w-0 text-sm text-ink-soft">
          <p>Or scan this with a phone that can reach this server.</p>
          <Link href="/scan" className="link">Scan a QR code here</Link>
        </div>
      </div>
    </section>
  );
}
