"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Snapshot } from "@/lib/types";
import { useLoad } from "@/components/api";
import { ErrorBox, Spinner } from "@/components/ui";
import Assistant from "./Assistant";

/** What a scanned QR opens: loads exactly one scanner's configuration. */
export default function CustomerApp({ id }: { id: string }) {
  const preview = useSearchParams().get("preview") === "1";
  const { data, error, reload } = useLoad<{ config: Snapshot }>(`/api/public/scanners/${encodeURIComponent(id)}${preview ? "?preview=1" : ""}`);

  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 text-center">
        <h1 className="text-2xl font-bold">This assistant isn&apos;t available</h1>
        <ErrorBox message={error.message} onRetry={error.status === 404 ? undefined : reload} />
        <p className="text-[16px] text-ink-soft">Please ask the branch staff for help.</p>
        <Link href="/scan" className="btn-ghost">Scan another QR code</Link>
      </main>
    );
  }
  if (!data) return <div className="min-h-dvh pt-20"><Spinner label="Opening your branch assistant…" /></div>;
  return <Assistant config={data.config} preview={preview} />;
}
