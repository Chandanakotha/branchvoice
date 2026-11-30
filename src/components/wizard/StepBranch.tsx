"use client";
import type { BranchDetails } from "@/lib/types";
import { useAuth } from "@/components/auth";
import { Field, Notice, Toggle } from "@/components/ui";
import type { Draft } from "./useDraft";

export default function StepBranch({ draft, showErrors }: { draft: Draft; showErrors: boolean }) {
  const { scanner, bank, issues } = draft.view;
  const b = scanner.branch;
  const set = (key: keyof BranchDetails) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    draft.change((s) => ({ scanner: { branch: { ...s.branch, [key]: value } } }));
  };
  // Duplicate IDs are reported as you type; "required" messages wait until you try to continue.
  const error = (key: keyof BranchDetails) => {
    const hit = issues.find((i) => i.step === "branch" && i.field === key);
    return hit && (showErrors || b[key].trim()) ? hit.message : undefined;
  };
  const input = (key: keyof BranchDetails, label: string, opts: { required?: boolean; hint?: string; placeholder?: string; mono?: boolean; mode?: "numeric" } = {}) => (
    <Field label={label} required={opts.required} hint={opts.hint} error={error(key)}>
      <input className={`input ${opts.mono ? "font-mono uppercase" : ""}`} value={b[key]} onChange={set(key)} placeholder={opts.placeholder} aria-invalid={!!error(key)} inputMode={opts.mode} name={key} />
    </Field>
  );

  const { user } = useAuth();
  const contact = (key: "name" | "email", label: string, placeholder: string, type: string) => (
    <Field label={label} required error={showErrors ? issues.find((i) => i.area === "owner" && i.message.toLowerCase().includes(key === "email" ? "email" : "name"))?.message : undefined}>
      <input className="input" type={type} value={scanner.ownerContact[key]} placeholder={placeholder} name={`owner-${key}`}
        onChange={(e) => { const value = e.target.value; draft.change((s) => ({ scanner: { ownerContact: { ...s.ownerContact, [key]: value } } })); }} />
    </Field>
  );

  return (
    <div className="space-y-5">
      <Notice>
        <b>Bank:</b> {bank.name} (shared by all its branches). <b>Below:</b> details of this one branch.
      </Notice>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        {input("name", "Branch name", { required: true, placeholder: "LB Nagar Branch" })}
        {input("code", "Unique Branch ID", { required: true, placeholder: "SBI-LBN-001", mono: true, hint: `Must be different for every ${bank.name} branch.` })}
        <div className="sm:col-span-2">
          <Field label="Branch address" required error={error("address")}>
            <textarea className="input" rows={2} value={b.address} onChange={set("address")} name="address" aria-invalid={!!error("address")} />
          </Field>
        </div>
        {input("city", "City", { required: true })}
        {input("state", "State", { required: true })}
        {input("pin", "PIN code", { required: true, mode: "numeric", placeholder: "500074" })}
        {input("contact", "Contact details", { hint: "Optional" })}
        <div className="sm:col-span-2">{input("hours", "Working hours", { hint: "Optional. Told to visitors who ask.", placeholder: "10:00 AM to 4:00 PM, Monday to Saturday" })}</div>
      </section>

      <section className="card flex items-start gap-4 p-5">
        <div className="flex-1">
          <h3 className="text-base font-bold">Ask visitors for the Branch ID</h3>
          <p className="mt-1 text-sm text-ink-soft">Your QR already identifies this branch. Turn this on if visitors should also say or type the Branch ID before the assistant helps them; print the ID next to the QR code.</p>
        </div>
        <Toggle label="Ask visitors for the Branch ID" checked={scanner.requireBranchId} onChange={(v) => draft.change(() => ({ scanner: { requireBranchId: v } }))} />
      </section>

      <section className="card p-5">
        <h3 className="text-lg font-bold">Owner information</h3>
        <p className="mb-4 mt-1 text-ink-soft">
          Who is responsible for keeping this scanner correct? Visitors do not see this.
          {user?.method === "email" ? <> You are signed in as <b>{user.id}</b> (verified).</> : " These details are not verified and give nobody access."}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {contact("name", "Owner name", "Asha Kumari", "text")}
          {contact("email", "Owner contact email", "branch.manager@example.com", "email")}
        </div>
      </section>
    </div>
  );
}
