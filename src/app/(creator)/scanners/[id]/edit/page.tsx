"use client";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { RequireUser } from "@/components/auth";
import { Spinner } from "@/components/ui";
import Wizard from "@/components/wizard/Wizard";

export default function EditScanner() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireUser reason="Only the owner of this scanner can edit it.">
      <Suspense fallback={<Spinner />}><Wizard key={id} id={id} /></Suspense>
    </RequireUser>
  );
}
