"use client";
import Link from "next/link";
import { useState } from "react";
import type { ScannerSummary } from "@/lib/types";
import { SAMPLE_ID, SAMPLE_SNAPSHOT } from "@/lib/sample";
import { useLoad } from "@/components/api";
import { RequireUser, useAuth, userLabel } from "@/components/auth";
import ScannerCard from "@/components/ScannerCard";
import { Breadcrumbs, EmptyState, ErrorBox, Spinner, StatusBadge } from "@/components/ui";
import { External, Plus, QrIcon, Search } from "@/components/Icons";

export default function MyScanners() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "My Scanners" }]} />
      <RequireUser reason="Sign in to the account that owns your scanners to view and manage them.">
        <List />
      </RequireUser>
    </>
  );
}

function List() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad<{ scanners: ScannerSummary[] }>("/api/scanners");
  const [query, setQuery] = useState("");
  const all = data?.scanners ?? [];
  const q = query.trim().toLowerCase();
  const shown = all.filter((s) => `${s.bankName} ${s.branchName} ${s.branchCode} ${s.city}`.toLowerCase().includes(q));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Scanners</h1>
          <p className="mt-1 text-sm text-ink-soft">{user && userLabel(user)}</p>
        </div>
        {all.length > 3 && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" width={17} height={17} />
            <input className="input !pl-9" placeholder="Search bank, branch or ID" aria-label="Search scanners" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        )}
      </div>

      {loading ? <Spinner /> : error ? <ErrorBox message={error.message} onRetry={reload} /> : all.length === 0 ? (
        <EmptyState icon={<QrIcon />} title="No scanners in this account yet" action={<Link href="/scanners/new" className="btn-primary"><Plus width={16} height={16} /> Create New Scanner</Link>}>
          If you expected to see one, you may have used a different account. Sign out and try that one.
        </EmptyState>
      ) : shown.length === 0 ? (
        <p className="text-sm text-ink-soft">No scanner matches “{query}”.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">{shown.map((s) => <ScannerCard key={s.id} scanner={s} onDeleted={reload} />)}</div>
      )}

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <StatusBadge status="demo" />
        <p className="min-w-[200px] flex-1 text-sm"><b>{SAMPLE_SNAPSHOT.bank.name}</b> — {SAMPLE_SNAPSHOT.branch.name} (sample, always available)</p>
        <Link href={`/s/${SAMPLE_ID}`} className="btn-ghost btn-sm"><External width={15} height={15} /> Test sample</Link>
      </div>
    </div>
  );
}
