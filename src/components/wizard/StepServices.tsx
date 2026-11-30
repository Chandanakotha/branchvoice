"use client";
import { useState } from "react";
import type { Service, ServiceMode, ServiceSource } from "@/lib/types";
import { blankService } from "@/lib/templates";
import { ConfirmDialog, Field, Modal, Toggle } from "@/components/ui";
import { Pencil, Plus, ServiceIcon, Trash } from "@/components/Icons";
import type { Draft, Scope } from "./useDraft";

export const MODE_LABEL: Record<ServiceMode, string> = { form: "Form required", no_form: "No form required", info: "Information / help only" };

export function SourceBadge({ source }: { source: ServiceSource }) {
  const map = { bank: ["Bank profile", "bg-paper text-ink-soft ring-1 ring-line"], override: ["Changed for this branch", "bg-warn-soft text-warn"], branch: ["This branch only", "bg-brand-soft text-brand-dark"] } as const;
  return <span className={`badge ${map[source][1]}`}>{map[source][0]}</span>;
}

export default function StepServices({ draft, onEdit }: { draft: Draft; onEdit: (serviceId: string) => void }) {
  const { bank } = draft.view;
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<{ service: Service; source: ServiceSource } | null>(null);
  const on = draft.services.filter((e) => e.enabled).length;

  const toggle = (id: string, enabled: boolean) =>
    draft.change((s) => ({ scanner: { disabledServiceIds: enabled ? s.disabledServiceIds.filter((x) => x !== id) : [...s.disabledServiceIds, id] } }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft"><b>{on}</b> of {draft.services.length} services are enabled for this branch.</p>
        <button className="btn-primary btn-sm" onClick={() => setAdding(true)}><Plus width={16} height={16} /> Add custom service</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {draft.services.map(({ service: s, source, enabled }) => (
          <article key={s.id} data-service={s.name} className={`card flex flex-col p-4 ${enabled ? "" : "bg-paper opacity-70"}`}>
            <div className="flex items-start gap-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${enabled ? "bg-brand-soft text-brand-dark" : "bg-white text-ink-mute"}`}><ServiceIcon service={s.key} /></span>
              <h3 className="min-w-0 flex-1 text-base font-bold leading-snug">{s.name || "Unnamed service"}</h3>
              <Toggle label={`Enable ${s.name}`} checked={enabled} onChange={(v) => toggle(s.id, v)} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <SourceBadge source={source} />
              <span className="badge bg-white text-ink-soft ring-1 ring-line">{MODE_LABEL[s.mode]}</span>
              {s.mode !== "info" && s.documentsRequired && <span className="badge bg-white text-ink-soft ring-1 ring-line">Documents required</span>}
            </div>
            <div className="mt-auto flex gap-2 pt-3">
              <button className="btn-ghost btn-sm" onClick={() => onEdit(s.id)} aria-label={`Edit ${s.name}`}><Pencil width={14} height={14} /> Edit</button>
              {s.key === "custom" && (
                <button className="btn-quiet-danger btn-sm" onClick={() => setRemoving({ service: s, source })} aria-label={`Remove ${s.name}`}><Trash width={14} height={14} /> Remove</button>
              )}
            </div>
          </article>
        ))}
      </div>
      <p className="hint">Use Edit to rename a service, change its instructions, add requirements, forms and documents. Standard services can be switched off but not removed.</p>

      {adding && <AddService bankName={bank.name} defaultScope={draft.scope} onClose={() => setAdding(false)} onAdd={(s, where) => { draft.addService(s, where); setAdding(false); onEdit(s.id); }} />}
      {removing && (
        <ConfirmDialog title={`Remove “${removing.service.name}”?`} danger confirmLabel="Remove service" onCancel={() => setRemoving(null)}
          onConfirm={() => { draft.removeService(removing.service.id); setRemoving(null); }}>
          {removing.source === "branch"
            ? "It will be removed from this branch, including its forms and documents."
            : `It belongs to the ${bank.name} profile, so it will be removed for every branch of the bank (published branches change when next published). To hide it here only, switch it off instead.`}
        </ConfirmDialog>
      )}
    </div>
  );
}

function AddService({ bankName, defaultScope, onAdd, onClose }: { bankName: string; defaultScope: Scope; onAdd: (s: Service, where: Scope) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState<ServiceMode>("no_form");
  const [docs, setDocs] = useState(false);
  const [where, setWhere] = useState<Scope>(defaultScope);
  return (
    <Modal title="Add a custom service" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onAdd(blankService({ name: name.trim(), mode, documentsRequired: mode !== "info" && docs }), where); }}>
        <Field label="Service name" required><input className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Locker request" /></Field>
        <Field label="What does it involve?">
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value as ServiceMode)}>
            {(Object.keys(MODE_LABEL) as ServiceMode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
          </select>
        </Field>
        {mode !== "info" && (
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-brand" checked={docs} onChange={(e) => setDocs(e.target.checked)} /> Documents required</label>
        )}
        <Field label="Available at">
          <select className="input" value={where} onChange={(e) => setWhere(e.target.value as Scope)}>
            <option value="branch">This branch only</option>
            <option value="bank">All {bankName} branches</option>
          </select>
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!name.trim()}>Add service</button>
        </div>
      </form>
    </Modal>
  );
}
