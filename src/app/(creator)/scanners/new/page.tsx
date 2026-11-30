"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { api, ApiFail } from "@/components/api";
import { RequireUser } from "@/components/auth";
import { Breadcrumbs, Spinner, useToast } from "@/components/ui";
import { BankPicker } from "@/components/wizard/bank";

export default function NewScanner() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "My Scanners", href: "/scanners" }, { label: "Create new scanner" }]} />
      <RequireUser reason="Every scanner belongs to an account, so that only you can edit it or recover its QR code.">
        <Suspense fallback={<Spinner />}><Start /></Suspense>
      </RequireUser>
    </>
  );
}

function Start() {
  const router = useRouter();
  const toast = useToast();
  const bankId = useSearchParams().get("bank");
  const started = useRef(false);

  const create = async (id: string) => {
    try {
      const scanner = await api<{ id: string }>("/api/scanners", { body: { bankId: id } });
      toast("Draft created");
      router.push(`/scanners/${scanner.id}/edit?step=branch`);
    } catch (e) {
      toast((e as ApiFail).message, "bad");
      router.replace("/scanners/new");
    }
  };

  // "Add a branch" from a saved bank configuration skips straight to branch details.
  useEffect(() => {
    if (bankId && !started.current) { started.current = true; create(bankId); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankId]);

  if (bankId) return <Spinner label="Starting a new branch…" />;
  return (
    <div className="mx-auto max-w-3xl">
      <p className="label">New scanner · step 1 of 6</p>
      <h1 className="mt-1 text-2xl font-bold">Which bank is this scanner for?</h1>
      <p className="mb-5 mt-1 text-sm text-ink-soft">Pick a saved bank to reuse its services, forms and documents, or create a new one.</p>
      <div className="card p-5 md:p-6"><BankPicker onPick={create} /></div>
    </div>
  );
}
