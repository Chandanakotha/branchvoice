import type { Metadata } from "next";
import { Suspense } from "react";
import CustomerApp from "@/components/customer/CustomerApp";

export const metadata: Metadata = { title: "BranchVoice — your branch assistant", robots: { index: false } };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense><CustomerApp key={id} id={id} /></Suspense>;
}
