"use client";
import { useRef, useState } from "react";
import type { FileRef, SampleField } from "@/lib/types";
import { api, ApiFail } from "./api";
import { ConfirmDialog } from "./ui";
import { Camera, Doc, External, Trash, Upload } from "./Icons";

export const SAMPLE_WARNING = "Sample only — do not copy personal details.";

/** Image or PDF preview with a full-size link (phones usually cannot show a PDF inline). */
export function FilePreview({ file, alt, openLabel = "Open full size", height = 320 }: { file: FileRef; alt?: string; openLabel?: string; height?: number }) {
  const pdf = file.mime === "application/pdf";
  return (
    <figure>
      <div className="overflow-hidden rounded-lg border border-line bg-paper">
        {pdf ? (
          <>
            <object data={`${file.url}#toolbar=0&view=FitH`} type="application/pdf" className="hidden w-full md:block" style={{ height }} aria-label={alt ?? file.name}>
              <p className="p-4 text-sm text-ink-soft">This browser can&apos;t show the PDF here. Use the link below.</p>
            </object>
            <div className="flex items-center gap-3 p-4 md:hidden"><Doc className="text-brand" /><span className="min-w-0 truncate text-sm font-semibold">{file.name}</span></div>
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={file.url} alt={alt ?? file.name} className="mx-auto block w-full object-contain" style={{ maxHeight: height }} />
        )}
      </div>
      <figcaption className="mt-1.5 text-xs">
        <a href={file.url} target="_blank" rel="noopener" className="link inline-flex items-center gap-1"><External width={14} height={14} /> {pdf ? "Open PDF" : openLabel}</a>
      </figcaption>
    </figure>
  );
}

/** A form sheet drawn from the creator's sample fields: filled with fictional values, or blank. */
export function SampleSheet({ title, fields, filled = true, active, onSelect, warning = SAMPLE_WARNING, render }: {
  title: string; fields: SampleField[]; filled?: boolean; active?: number; onSelect?: (i: number) => void; warning?: string; render?: (text: string) => string;
}) {
  const tx = render ?? ((s: string) => s);
  return (
    <div className="rounded-lg border-2 border-[#d5dcea] bg-[#fdfdfb] p-3">
      <div className="mb-2 border-b border-dashed border-[#d5dcea] pb-2">
        <p className="text-sm font-bold uppercase tracking-wide text-ink-soft">{title || "Form"}</p>
        {filled && <p className="mt-1 inline-block rounded bg-warn-soft px-2 py-0.5 text-xs font-bold text-warn">{warning}</p>}
      </div>
      <ol className="space-y-1.5">
        {fields.map((f, i) => {
          const on = i === active;
          const body = (
            <>
              <span className={`block text-xs font-semibold ${on ? "text-brand-dark" : "text-ink-soft"}`}>{i + 1}. {tx(f.label)}</span>
              <span className={`mt-1 flex min-h-[32px] items-center rounded border px-2 py-1 font-mono text-sm ${on ? "border-brand-ring bg-white" : "border-[#e2e7f0] bg-white"}`}>
                {filled ? <span className="break-all text-[#1c3f8f]">{f.value}</span> : null}
              </span>
              {on && f.help && <span className="mt-1.5 block text-base leading-snug text-ink">{tx(f.help)}</span>}
            </>
          );
          return (
            <li key={f.id}>
              {onSelect ? (
                <button type="button" onClick={() => onSelect(i)} aria-current={on ? "step" : undefined}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring ${on ? "border-brand bg-brand-soft ring-2 ring-brand-ring" : "border-transparent hover:bg-paper"}`}>{body}</button>
              ) : <div className="px-0.5">{body}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Photos from phones are large; shrink them in the browser before uploading. */
async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1_200_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Upload, preview, replace and delete one file. */
export function FileSlot({ label, value, onChange, bankId, scannerId, kind, camera, previewHeight = 300 }: {
  label: string; value: FileRef | null; onChange: (f: FileRef | null) => void;
  bankId: string; scannerId?: string; kind: "logo" | "blank" | "filled" | "photo"; camera?: boolean; previewHeight?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const shoot = useRef<HTMLInputElement>(null);
  const docs = kind === "blank" || kind === "filled";
  const accept = docs ? "application/pdf,image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp";

  async function upload(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = "";
    if (!chosen) return;
    setBusy(true); setError("");
    try {
      const form = new FormData();
      form.set("file", await shrink(chosen));
      form.set("bankId", bankId);
      if (scannerId) form.set("scannerId", scannerId);
      form.set("kind", kind);
      onChange((await api<{ file: FileRef }>("/api/uploads", { form })).file);
    } catch (e) {
      setError((e as ApiFail).message);
    }
    setBusy(false);
  }

  return (
    <div data-slot={label}>
      <p className="field-label">{label}</p>
      {value && <div className="mb-2"><FilePreview file={value} alt={label} height={previewHeight} /></div>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => pick.current?.click()}>
          <Upload width={16} height={16} /> {busy ? "Uploading…" : value ? "Replace" : docs ? "Upload PDF or image" : "Upload image"}
        </button>
        {camera && (
          <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => shoot.current?.click()}>
            <Camera width={16} height={16} /> Take photo
          </button>
        )}
        {value && <button type="button" className="btn-quiet-danger btn-sm" onClick={() => setRemoving(true)}><Trash width={16} height={16} /> Delete</button>}
      </div>
      <input ref={pick} type="file" accept={accept} className="hidden" aria-label={`${label}: choose file`} onChange={(e) => upload(e.target)} />
      {camera && <input ref={shoot} type="file" accept="image/*" capture="environment" className="hidden" aria-label={`${label}: camera`} onChange={(e) => upload(e.target)} />}
      {!value && <p className="hint">{docs ? "PDF up to 12 MB, or JPG / PNG / WebP up to 8 MB." : "JPG, PNG or WebP up to 8 MB."}</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-bad">{error}</p>}
      {removing && (
        <ConfirmDialog title="Delete this file?" confirmLabel="Delete file" danger onCancel={() => setRemoving(false)} onConfirm={() => { setRemoving(false); onChange(null); }}>
          “{value?.name}” will be removed from {label.toLowerCase()}.
        </ConfirmDialog>
      )}
    </div>
  );
}
