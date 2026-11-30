"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** For visitors: back to the assistant this device last opened, if there was one. */
export default function ReturnToAssistant() {
  const [id, setId] = useState("");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("branchvoice.lastScanner") ?? "";
      if (/^(sample|sc_[a-f0-9]+)$/.test(saved)) setId(saved);
    } catch {}
  }, []);
  return id ? <Link href={`/s/${id}`} className="btn-soft btn-lg">Return to the assistant</Link> : null;
}
