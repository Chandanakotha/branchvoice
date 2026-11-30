"use client";
import Link from "next/link";
import type { BankSummary, ScannerSummary } from "@/lib/types";
import { SAMPLE_ID, SAMPLE_SNAPSHOT } from "@/lib/sample";
import { useLoad } from "@/components/api";
import { useAuth } from "@/components/auth";
import { customerUrl, QrImage, useBaseUrl } from "@/components/qr";
import { BankAvatar, EmptyState, ErrorBox, Spinner, StatusBadge, formatDate } from "@/components/ui";
import { Bank, ChevronRight, External, Plus, QrIcon } from "@/components/Icons";

const STEPS = [
  ["Set up the branch", "Add services, forms, documents and counter photos."],
  ["Print its QR code", "One code per branch. Editing later keeps the same code."],
  ["Visitors scan and speak", "Guidance in English, తెలుగు or हिन्दी."],
];

export default function Dashboard() {
  const { user, ready } = useAuth();
  const scanners = useLoad<{ scanners: ScannerSummary[] }>(user ? "/api/scanners" : null);
  const banks = useLoad<{ banks: BankSummary[] }>(user ? "/api/banks" : null);
  const list = user ? scanners.data?.scanners ?? [] : [];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-navy p-6 text-white md:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#a9c4f2]">Branch guidance platform</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Welcome to BranchVoice</h1>
        <p className="mt-2 max-w-2xl text-[#dbe4f5]">Give every visitor a voice guide to your bank branch: what to bring, how to fill the form and which counter to go to.</p>
        <ol className="mt-6 hidden gap-3 sm:grid sm:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-3 rounded-xl bg-navy-soft p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-navy">{i + 1}</span>
              <span><b className="block">{title}</b><span className="text-sm text-[#c9d5ec]">{text}</span></span>
            </li>
          ))}
        </ol>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,400px)_1fr]">
        <SampleCard />

        <div className="min-w-0 space-y-5">
          <section className="card" aria-labelledby="mine">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="mine" className="text-lg font-bold">My scanners</h2>
              {list.length > 0 && <Link href="/scanners" className="link text-sm">View all ({list.length})</Link>}
            </header>
            {!ready || (user && scanners.loading) ? (
              <Spinner label="Loading your scanners…" />
            ) : scanners.error ? (
              <div className="p-5"><ErrorBox message={scanners.error.message} onRetry={scanners.reload} /></div>
            ) : list.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={<QrIcon />} title={user ? "No scanners yet" : "Your scanners appear here"}
                  action={<div className="flex flex-wrap justify-center gap-2">
                    <Link href="/scanners/new" className="btn-primary"><Plus width={20} height={20} /> Create a scanner</Link>
                    {!user && <Link href="/recover" className="btn-ghost">Forgot QR?</Link>}
                  </div>}>
                  {user ? "Create one for your branch. The sample scanner stays available for testing." : "Start a demo workspace or sign in to create one. The sample scanner works without signing in."}
                </EmptyState>
              </div>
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
                      <ChevronRight className="text-ink-mute" width={20} height={20} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {user && (
            <section className="card" aria-labelledby="banks">
              <header className="border-b border-line px-5 py-4"><h2 id="banks" className="text-lg font-bold">Saved bank configurations</h2></header>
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
      </div>
    </div>
  );
}

function SampleCard() {
  const { base } = useBaseUrl();
  const s = SAMPLE_SNAPSHOT;
  return (
    <section className="card overflow-hidden" aria-label="Sample scanner" data-testid="sample-card">
      <div className="flex items-center justify-between border-b border-line bg-paper px-5 py-3">
        <h2 className="label">Sample scanner</h2>
        <StatusBadge status="demo" />
      </div>
      <div className="p-5">
        <div className="flex items-center gap-3">
          <BankAvatar name={s.bank.name} logo={s.bank.logo} size={52} />
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight">{s.bank.name}</p>
            <p className="text-sm text-ink-soft">{s.branch.name}</p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-paper p-3 text-sm">
          <div><dt className="text-ink-mute">Branch ID</dt><dd className="font-mono font-semibold">{s.branch.code}</dd></div>
          <div><dt className="text-ink-mute">Location</dt><dd className="font-semibold">{s.branch.city}</dd></div>
        </dl>
        <div className="mt-4 flex justify-center">
          <QrImage url={base ? customerUrl(base, SAMPLE_ID) : ""} size={220} label="Sample scanner QR code" />
        </div>
        <p className="mt-2 text-center text-sm text-ink-mute">Scan with a phone that can reach this server, or test it here.</p>
        <Link href={`/s/${SAMPLE_ID}`} className="btn-primary btn-lg mt-4 w-full"><External width={20} height={20} /> Test Scanner</Link>
        <p className="mt-3 text-center text-sm text-ink-mute">Fictional bank, forms and pictures, for testing only.</p>
      </div>
    </section>
  );
}
