"use client";
import Link from "next/link";
import { useState } from "react";
import type { ScannerSummary } from "@/lib/types";
import { api, ApiFail } from "./api";
import { customerUrl, downloadPoster, QrImage, useBaseUrl } from "./qr";
import { BankAvatar, ConfirmDialog, formatDate, StatusBadge, useToast } from "./ui";
import { Download, External, Pencil, QrIcon, Trash } from "./Icons";

export default function ScannerCard({ scanner: s, onDeleted }: { scanner: ScannerSummary; onDeleted: () => void }) {
  const toast = useToast();
  const { base } = useBaseUrl(s.qrBaseUrl);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const live = s.status !== "draft";
  const name = s.branchName || "Untitled branch";
  const url = live && base ? customerUrl(base, s.id) : "";

  async function remove() {
    setBusy(true);
    try {
      await api(`/api/scanners/${s.id}`, { method: "DELETE" });
      toast("Scanner deleted");
      onDeleted();
    } catch (e) {
      toast((e as ApiFail).message, "bad");
    }
    setBusy(false);
    setAsking(false);
  }

  return (
    <article className="card flex flex-col p-4" data-testid="scanner-card">
      <div className="flex items-start gap-3">
        <BankAvatar name={s.bankName} logo={s.bankLogo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-ink-mute">{s.bankName}</p>
          <h3 className="text-base font-bold"><Link href={`/scanners/${s.id}`} className="flex min-h-[44px] items-center hover:text-brand"><span className="truncate">{name}</span></Link></h3>
        </div>
        <StatusBadge status={s.status} />
      </div>
      <div className="mt-3 flex gap-4">
        <div className="flex-1 space-y-1.5 text-sm">
          <p><span className="text-ink-mute">Branch ID</span><br /><span className="font-mono font-semibold">{s.branchCode || "Not set"}</span></p>
          <p><span className="text-ink-mute">Created</span><br />{formatDate(s.createdAt)}</p>
        </div>
        {live ? <QrImage url={url} size={104} label={`QR preview for ${name}`} /> : (
          <span className="flex h-[104px] w-[104px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#cdd6e6] text-center text-xs text-ink-mute"><QrIcon /> QR after creation</span>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
        <Link className="btn-ghost btn-sm" href={`/scanners/${s.id}/edit${live ? "?step=review" : ""}`}><Pencil width={15} height={15} /> {live ? "Edit" : "Continue setup"}</Link>
        {live ? (
          <>
            <button className="btn-ghost btn-sm" disabled={!url} onClick={() => downloadPoster({ bankName: s.bankName, branchName: s.branchName, branchCode: s.branchCode, url })}><Download width={15} height={15} /> Download QR</button>
            <Link className="btn-soft btn-sm" href={`/s/${s.id}`} target="_blank"><External width={15} height={15} /> Test</Link>
          </>
        ) : (
          <Link className="btn-soft btn-sm" href={`/s/${s.id}?preview=1`} target="_blank"><External width={15} height={15} /> Preview</Link>
        )}
        <button className="btn-quiet-danger btn-sm ml-auto" onClick={() => setAsking(true)} aria-label={`Delete ${name}`}><Trash width={15} height={15} /> Delete</button>
      </div>
      {asking && (
        <ConfirmDialog title="Delete this scanner?" confirmLabel="Delete scanner" danger busy={busy} onConfirm={remove} onCancel={() => setAsking(false)}>
          <b>{name}</b> ({s.bankName}) will be deleted. {live ? "Its printed QR code will stop working." : "The draft will be lost."} The bank profile is kept. This cannot be undone.
        </ConfirmDialog>
      )}
    </article>
  );
}
