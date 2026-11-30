"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, ApiFail, useLoad } from "@/components/api";
import { RequireUser } from "@/components/auth";
import QrPanel from "@/components/qr";
import { BankAvatar, Breadcrumbs, ConfirmDialog, ErrorBox, formatDate, Notice, Spinner, StatusBadge, useToast } from "@/components/ui";
import { Check, External, Pencil, Trash } from "@/components/Icons";
import type { ScannerView } from "@/components/wizard/useDraft";

export default function ScannerPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireUser reason="Only the owner of this scanner can manage it.">
      <Suspense fallback={<Spinner />}><Details id={id} /></Suspense>
    </RequireUser>
  );
}

function Details({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const created = useSearchParams().get("created") === "1";
  const { data, error, loading, reload, setData } = useLoad<ScannerView>(`/api/scanners/${id}`);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error?.message ?? "Could not load the scanner."} onRetry={reload}><Link className="btn-ghost btn-sm" href="/scanners">My Scanners</Link></ErrorBox>;

  const { scanner, bank, status, issues } = data;
  const pub = scanner.published;
  // Show what visitors see; before creation, show the draft.
  const view = pub ?? { bank, branch: scanner.branch, services: [], locations: scanner.locations };
  const name = view.branch.name || "Untitled branch";
  const errors = issues.filter((i) => i.level === "error");

  async function act(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); } catch (e) { toast((e as ApiFail).message, "bad"); reload(); }
    setBusy(false);
  }
  const publish = () => act(async () => { setData(await api<ScannerView>(`/api/scanners/${id}/publish`, { method: "POST" })); toast("Changes published. The QR code is unchanged."); });
  const remove = () => act(async () => { await api(`/api/scanners/${id}`, { method: "DELETE" }); toast("Scanner deleted"); router.push("/scanners"); });
  const setBase = async (qrBaseUrl: string) => {
    try { setData(await api<ScannerView>(`/api/scanners/${id}`, { method: "PUT", body: { qrBaseUrl } })); toast("QR address updated"); }
    catch (e) { toast((e as ApiFail).message, "bad"); throw e; }
  };

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "My Scanners", href: "/scanners" }, { label: name }]} />

      {created && pub && (
        <section className="rounded-xl border border-ok/30 bg-ok-soft p-5" role="status">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ok"><Check /> Your branch scanner is ready</h2>
          <p className="mt-1 text-sm text-ink">The QR below opens the assistant for {name} only.</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-soft">
            <li>Press <b>Test QR</b> and try a few questions.</li>
            <li>Scan it with a phone to check that the link opens from inside the branch.</li>
            <li><b>Print</b> it and place it at the entrance, near the enquiry section and at eye level in the waiting area.</li>
            {pub.requireBranchId && <li>Write the Branch ID <b className="font-mono">{pub.branch.code}</b> beside the QR; visitors are asked for it.</li>}
            <li>Keep your sign-in email or demo recovery key safe: it is how you edit or recover this scanner.</li>
          </ol>
        </section>
      )}

      <header className="flex flex-wrap items-center gap-4">
        <BankAvatar name={view.bank.name} logo={view.bank.logo} size={52} />
        <div className="min-w-[200px] flex-1">
          <p className="label">{view.bank.name}</p>
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{name}</h1><StatusBadge status={status} /></div>
          <p className="text-sm text-ink-soft">Branch ID <span className="font-mono font-semibold">{view.branch.code || "not set"}</span> · Created {formatDate(scanner.createdAt)}{scanner.publishedAt && ` · Last published ${formatDate(scanner.publishedAt)}`}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/scanners/${id}/edit${pub ? "?step=review" : ""}`} className="btn-ghost"><Pencil width={16} height={16} /> {pub ? "Edit" : "Continue setup"}</Link>
          <button className="btn-quiet-danger" onClick={() => setAsking(true)}><Trash width={16} height={16} /> Delete</button>
        </div>
      </header>

      {status === "changes" && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warn-soft p-4 text-sm text-warn">
          <p className="min-w-[220px] flex-1">There are saved changes that visitors can&apos;t see yet. The current version stays available until you publish.</p>
          <Link className="btn-ghost btn-sm" href={`/s/${id}?preview=1`} target="_blank">Preview changes</Link>
          {errors.length ? <Link className="btn-primary btn-sm" href={`/scanners/${id}/edit?step=review`}>Fix {errors.length} problem{errors.length > 1 ? "s" : ""}</Link>
            : <button className="btn-primary btn-sm" disabled={busy} onClick={publish}>Publish changes</button>}
        </div>
      )}

      {pub ? (
        <QrPanel id={id} bankName={pub.bank.name} branchName={pub.branch.name} branchCode={pub.branch.code} savedBase={scanner.qrBaseUrl} onBaseChange={setBase} />
      ) : (
        <Notice tone="warn">This is a draft. Finish the setup and press <b>Create Branch Scanner</b> to get its QR code.{" "}<Link className="link" href={`/s/${id}?preview=1`} target="_blank">Preview the draft <External className="inline" width={13} height={13} /></Link></Notice>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Branch details</h2>
          <dl className="space-y-2 text-sm">
            {([["Address", [view.branch.address, view.branch.city, view.branch.state, view.branch.pin].filter(Boolean).join(", ")], ["Contact", view.branch.contact], ["Working hours", view.branch.hours], ["Responsible person", [scanner.ownerContact.name, scanner.ownerContact.email].filter(Boolean).join(" · ")]] as const).map(([k, v]) => (
              <div key={k} className="flex gap-3"><dt className="w-32 shrink-0 text-ink-mute">{k}</dt><dd className="min-w-0 font-medium [overflow-wrap:anywhere]">{v || <span className="text-ink-mute">Not provided</span>}</dd></div>
            ))}
          </dl>
        </section>
        {pub && (
          <section className="card p-5">
            <h2 className="mb-3 font-bold">Visitors can ask about</h2>
            <ul className="space-y-2 text-sm">
              {pub.services.map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-x-3 border-b border-line pb-2 last:border-0">
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-ink-mute">{pub.locations.filter((l) => l.serviceIds.includes(s.id)).map((l) => l.name).join(", ") || "No counter assigned"}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Sections and counters</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {view.locations.map((l) => (
            <figure key={l.id} className="overflow-hidden rounded-lg border border-line">
              {l.photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={l.photo.url} alt={l.name} className="aspect-[4/3] w-full object-cover" />
                : <div className="flex aspect-[4/3] items-center justify-center bg-paper text-xs text-ink-mute">No photo</div>}
              <figcaption className="truncate p-2 text-xs font-semibold">{l.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {asking && (
        <ConfirmDialog title="Delete this scanner?" danger busy={busy} confirmLabel="Delete scanner" onCancel={() => setAsking(false)} onConfirm={remove}>
          <b>{name}</b> will be deleted. {pub ? "Its printed QR code will stop working." : "The draft will be lost."} The {bank.name} profile is kept. This cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
