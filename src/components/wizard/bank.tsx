"use client";
import { useState } from "react";
import type { BankProfile, BankSummary, FileRef, Service } from "@/lib/types";
import { BANK_SUGGESTIONS, BANK_TYPES } from "@/lib/templates";
import { api, ApiFail, useLoad } from "@/components/api";
import { BankAvatar, ErrorBox, Field, Modal, Spinner } from "@/components/ui";
import { FileSlot } from "@/components/files";
import { Check, Plus, Search } from "@/components/Icons";

/** Search and select an existing bank profile, or create a new one. */
export function BankPicker({ currentId, onPick, busyLabel }: { currentId?: string; onPick: (bankId: string) => Promise<void> | void; busyLabel?: string }) {
  const { data, error, loading, reload } = useLoad<{ banks: BankSummary[] }>("/api/banks");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  if (loading) return <Spinner label="Loading your bank profiles…" />;
  if (error || !data) return <ErrorBox message={error?.message ?? "Could not load banks."} onRetry={reload} />;

  const banks = data.banks;
  const shown = banks.filter((b) => b.name.toLowerCase().includes(query.trim().toLowerCase()));
  const find = (name: string) => banks.find((b) => b.name.toLowerCase() === name.toLowerCase());
  const choose = picked ?? currentId ?? null;
  const go = async (id: string) => { setWorking(true); await onPick(id); setWorking(false); };

  return (
    <div className="space-y-6">
      <div>
        <label className="field-label" htmlFor="bank-search">Search existing bank profiles</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" width={18} height={18} />
          <input id="bank-search" className="input !pl-10" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a bank name" />
        </div>
        {banks.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-[#cdd6e6] p-4 text-sm text-ink-soft">You have no saved bank profiles yet. Create one below; every future branch of that bank can reuse it.</p>
        ) : shown.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">No saved profile matches “{query}”.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Existing bank profiles">
            {shown.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={choose === b.id} onClick={() => setPicked(b.id)}
                className={`flex items-center gap-3 rounded-xl border bg-white p-3.5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring ${choose === b.id ? "border-brand ring-2 ring-brand-ring" : "border-line hover:border-brand-ring"}`}>
                <BankAvatar name={b.name} logo={b.logo} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{b.name}</span>
                  <span className="block text-xs text-ink-mute">{b.serviceCount} services · {b.formCount} forms · {b.scannerCount} {b.scannerCount === 1 ? "branch" : "branches"}</span>
                </span>
                {choose === b.id && <Check className="text-brand" />}
              </button>
            ))}
          </div>
        )}
        {choose && choose !== currentId && (
          <button className="btn-primary mt-4" disabled={working} onClick={() => go(choose)}>{working ? "Please wait…" : busyLabel ?? "Use this bank and continue"}</button>
        )}
      </div>

      <div className="border-t border-line pt-5">
        <p className="field-label">Add another bank</p>
        <div className="flex flex-wrap gap-2">
          {BANK_SUGGESTIONS.map((name) => {
            const have = find(name);
            return (
              <button key={name} type="button" className="chip" onClick={() => (have ? setPicked(have.id) : setCreating(name))}>
                {name}{have && <span className="badge bg-ok-soft text-ok">saved</span>}
              </button>
            );
          })}
          <button type="button" className="chip" onClick={() => setCreating("")}><Plus width={16} height={16} /> Other / new bank</button>
        </div>
        <p className="hint">These names are shortcuts only. BranchVoice holds no official bank data; you enter and check everything yourself.</p>
      </div>

      {creating !== null && (
        <NewBank initialName={creating} onClose={() => setCreating(null)} onCreated={async (id) => { setCreating(null); await go(id); }} />
      )}
    </div>
  );
}

function NewBank({ initialName, onClose, onCreated }: { initialName: string; onClose: () => void; onCreated: (id: string) => Promise<void> }) {
  const [name, setName] = useState(initialName);
  const [type, setType] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [examples, setExamples] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const { bank } = await api<{ bank: BankProfile }>("/api/banks", { body: { name, bankType: type, withExamples: examples } });
      if (logo) {
        try {
          const form = new FormData();
          form.set("file", logo); form.set("bankId", bank.id); form.set("kind", "logo");
          const { file } = await api<{ file: FileRef }>("/api/uploads", { form });
          await api(`/api/banks/${bank.id}`, { method: "PUT", body: { logo: file } });
        } catch (err) {
          // The profile exists; the logo can be added again from the bank step.
          window.alert(`The bank was created, but the logo could not be saved: ${(err as ApiFail).message}`);
        }
      }
      await onCreated(bank.id);
    } catch (err) {
      setError((err as ApiFail).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Create a new bank profile" onClose={onClose}>
      <form className="space-y-4" onSubmit={create}>
        <Field label="Bank name" required><input className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Bank type" hint="Optional">
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Not specified</option>
            {BANK_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Bank logo" hint="Optional. JPG, PNG or WebP. Only upload a logo you are allowed to use.">
          <input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
        </Field>
        <label className="flex gap-3 rounded-lg border border-line p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={examples} onChange={(e) => setExamples(e.target.checked)} />
          <span><b>Pre-fill example content</b><br /><span className="text-ink-soft">Example form names, documents and steps for the standard services. They are not any bank&apos;s official rules and stay labelled “not verified” until you check them.</span></span>
        </label>
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? "Creating…" : "Create bank"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Edit the details shared by every branch of a bank. */
export function BankEditor({ bank, onChange }: { bank: BankProfile; onChange: (patch: Partial<BankProfile>) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Bank name" required error={bank.name.trim().length < 2 ? "The bank needs a name." : undefined}>
        <input className="input" maxLength={80} value={bank.name} onChange={(e) => onChange({ name: e.target.value })} />
      </Field>
      <Field label="Bank type">
        <select className="input" value={bank.bankType} onChange={(e) => onChange({ bankType: e.target.value })}>
          <option value="">Not specified</option>
          {BANK_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Shared instructions for all branches" hint="Optional. Visitors hear this with every service.">
          <textarea className="input" rows={2} value={bank.notes} onChange={(e) => onChange({ notes: e.target.value })} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <FileSlot label="Bank logo" kind="logo" bankId={bank.id} value={bank.logo} onChange={(logo) => onChange({ logo })} previewHeight={96} />
      </div>
    </div>
  );
}

/** What a branch inherits from its bank profile. */
export function InheritedTable({ services }: { services: Service[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-paper text-xs uppercase tracking-wide text-ink-mute">
          <tr><th className="px-3 py-2">Service</th><th className="px-3 py-2">Form</th><th className="px-3 py-2">Documents</th><th className="px-3 py-2">Blank</th><th className="px-3 py-2">Filled sample</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {services.map((s) => (
            <tr key={s.id}>
              <td className="px-3 py-2 font-semibold">{s.name || "Unnamed"}</td>
              <td className="px-3 py-2 text-ink-soft">{s.mode === "form" ? s.formName || "Name missing" : s.mode === "info" ? "Information only" : "No form"}</td>
              <td className="px-3 py-2 text-ink-soft">{s.mode !== "info" && s.documentsRequired ? s.documents.length : "—"}</td>
              <td className="px-3 py-2">{s.mode !== "form" ? "—" : s.blankForm ? <a className="link" href={s.blankForm.url} target="_blank" rel="noopener">View</a> : <span className="text-ink-mute">None</span>}</td>
              <td className="px-3 py-2">{s.mode !== "form" ? "—" : s.filledForm ? <a className="link" href={s.filledForm.url} target="_blank" rel="noopener">View</a> : s.sampleFields.length ? `${s.sampleFields.length} fields` : <span className="text-ink-mute">None</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
