"use client";
import { useState } from "react";
import { BankAvatar, ConfirmDialog, Modal, Notice } from "@/components/ui";
import { BankEditor, BankPicker, InheritedTable } from "./bank";
import type { Draft } from "./useDraft";

export default function StepBank({ draft }: { draft: Draft }) {
  const { bank, scanner, siblingCount } = draft.view;
  const [editing, setEditing] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const overrides = Object.keys(scanner.serviceOverrides).length;

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <BankAvatar name={bank.name} logo={bank.logo} size={52} />
          <div className="min-w-0 flex-1">
            <p className="label">This scanner is for</p>
            <h2 className="truncate text-xl font-bold">{bank.name}</h2>
            <p className="text-sm text-ink-soft">{bank.bankType || "Bank type not specified"} · {bank.services.length} shared services · {siblingCount} other {siblingCount === 1 ? "branch" : "branches"}</p>
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost btn-sm" onClick={() => setEditing(true)}>Edit bank details</button>
            {!scanner.published && <button className="btn-ghost btn-sm" onClick={() => setSwitching(true)}>Change bank</button>}
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="text-base font-bold">Inherited from the {bank.name} profile</h3>
        <p className="mb-3 mt-1 text-sm text-ink-soft">
          This branch reuses these services, forms, documents and instructions, so you don&apos;t enter them again. You can change any of them for this branch only in the next steps.
          {overrides > 0 && <b> {overrides} {overrides === 1 ? "service is" : "services are"} currently overridden here.</b>}
        </p>
        <InheritedTable services={bank.services} />
        {siblingCount > 0 && <div className="mt-3"><Notice>Changes made to the bank profile also reach its other branches the next time each one is published.</Notice></div>}
      </section>

      {editing && (
        <Modal title={`${bank.name} — shared details`} wide onClose={() => { setEditing(false); draft.flush(); }}>
          <BankEditor bank={bank} onChange={(patch) => draft.change(() => ({ bank: patch }))} />
          {draft.save === "error" && <p role="alert" className="mt-3 text-sm font-medium text-bad">{draft.saveError}</p>}
          <div className="mt-5 flex justify-end"><button className="btn-primary" onClick={async () => { if (await draft.flush()) setEditing(false); }}>Save</button></div>
        </Modal>
      )}
      {switching && (
        <Modal title="Change bank" wide onClose={() => setSwitching(false)}>
          <BankPicker currentId={bank.id} busyLabel="Use this bank" onPick={(id) => { setSwitching(false); if (id !== bank.id) setTarget(id); }} />
        </Modal>
      )}
      {target && (
        <ConfirmDialog title="Switch this draft to another bank?" confirmLabel="Switch bank" onCancel={() => setTarget(null)}
          onConfirm={async () => { draft.change(() => ({ scanner: { bankId: target } }), 0); setTarget(null); await draft.flush(); }}>
          Branch details, sections and photos are kept. Service choices and branch-level service changes are reset, because they belong to {bank.name}.
        </ConfirmDialog>
      )}
    </div>
  );
}
