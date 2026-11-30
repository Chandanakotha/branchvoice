"use client";
import { useState } from "react";
import type { Service, ServiceMode, ServiceSource } from "@/lib/types";
import { newId } from "@/lib/templates";
import { FileSlot, SAMPLE_WARNING, SampleSheet } from "@/components/files";
import { ConfirmDialog, Field, Notice } from "@/components/ui";
import { Alert, ArrowDown, ArrowUp, Check, Plus, ServiceIcon, Trash } from "@/components/Icons";
import { MODE_LABEL, SourceBadge } from "./StepServices";
import type { Draft } from "./useDraft";

const TABS = [
  { id: "setup", label: "Form name & setup" },
  { id: "documents", label: "Documents" },
  { id: "blank", label: "Blank form" },
  { id: "filled", label: "Filled sample" },
  { id: "procedure", label: "Procedure" },
  { id: "counters", label: "Counters" },
] as const;
export type FormTab = (typeof TABS)[number]["id"];

export default function StepForms({ draft, serviceId, tab, onSelect }: { draft: Draft; serviceId: string | null; tab: FormTab; onSelect: (serviceId: string, tab: FormTab) => void }) {
  const enabled = draft.services.filter((e) => e.enabled);
  const entry = draft.services.find((e) => e.service.id === serviceId) ?? enabled[0];
  if (!entry) return <Notice tone="warn">Enable at least one service in the previous step.</Notice>;
  const { service, source } = entry;
  const listed = enabled.some((e) => e.service.id === service.id) ? enabled : [entry, ...enabled];
  const complete = (s: Service) => !draft.view.issues.some((i) => i.step === "forms" && i.serviceId === s.id);

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
      <div>
        <label className="field-label lg:hidden" htmlFor="svc-pick">Service</label>
        <select id="svc-pick" className="input lg:hidden" value={service.id} onChange={(e) => onSelect(e.target.value, tab)}>
          {listed.map((e) => <option key={e.service.id} value={e.service.id}>{e.service.name || "Unnamed service"}{complete(e.service) ? " ✓" : ""}</option>)}
        </select>
        <nav className="card hidden p-2 lg:block" aria-label="Services">
          {listed.map(({ service: s }) => (
            <button key={s.id} onClick={() => onSelect(s.id, tab)} aria-current={s.id === service.id ? "true" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg min-h-[48px] px-2.5 py-2 text-left text-sm font-semibold ${s.id === service.id ? "bg-brand-soft text-brand-dark" : "text-ink-soft hover:bg-paper"}`}>
              <ServiceIcon service={s.key} width={17} height={17} className="shrink-0" />
              <span className="flex-1 leading-snug">{s.name || "Unnamed service"}</span>
              {complete(s) ? <Check width={15} height={15} className="shrink-0 text-ok" aria-label="Complete" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-[#e0a33a]" title="Something is missing" />}
            </button>
          ))}
        </nav>
      </div>
      <Editor key={service.id} draft={draft} service={service} source={source} tab={tab} onTab={(t) => onSelect(service.id, t)} />
    </div>
  );
}

function Editor({ draft, service: s, source, tab, onTab }: { draft: Draft; service: Service; source: ServiceSource; tab: FormTab; onTab: (t: FormTab) => void }) {
  const { bank, scanner, siblingCount, issues } = draft.view;
  const [confirm, setConfirm] = useState<"reset" | "promote" | null>(null);
  const set = (patch: Partial<Service> | ((s: Service) => Partial<Service>)) =>
    draft.updateService(s.id, (cur) => ({ ...cur, ...(typeof patch === "function" ? patch(cur) : patch) }), draft.scope);
  const missing = issues.filter((i) => i.step === "forms" && i.serviceId === s.id);
  const form = s.mode === "form";

  return (
    <section className="card min-w-0" aria-label={`Settings for ${s.name}`}>
      <div className="border-b border-line p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-1 text-lg font-bold">{s.name || "Unnamed service"}</h2>
          <SourceBadge source={source} />
        </div>
        {source === "bank" && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">My changes apply to</span>
            <div className="inline-flex rounded-lg border border-line p-0.5" role="radiogroup" aria-label="Apply changes to">
              {([["bank", `All ${bank.name} branches`], ["branch", "This branch only"]] as const).map(([v, label]) => (
                <button key={v} role="radio" aria-checked={draft.scope === v} onClick={() => draft.setScope(v)}
                  className={`min-h-[44px] rounded-md px-3 text-sm font-semibold ${draft.scope === v ? "bg-brand text-white" : "text-ink-soft hover:bg-paper"}`}>{label}</button>
              ))}
            </div>
            {draft.scope === "bank" && siblingCount > 0 && <span className="text-xs text-warn">Also affects {siblingCount} other {siblingCount === 1 ? "branch" : "branches"}.</span>}
          </div>
        )}
        {source === "override" && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            <span>This branch uses its own version.</span>
            <button className="btn-ghost btn-sm" onClick={() => setConfirm("reset")}>Reset to bank version</button>
            <button className="btn-ghost btn-sm" onClick={() => setConfirm("promote")}>Apply to all branches</button>
          </div>
        )}
        <div className="-mb-4 mt-4 flex gap-1 overflow-x-auto md:-mb-5" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => onTab(t.id)}
              className={`min-h-[48px] whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${tab === t.id ? "border-brand text-brand-dark" : "border-transparent text-ink-mute hover:text-ink"}`}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="space-y-4 p-4 md:p-5" role="tabpanel">
        {tab === "setup" && (
          <>
            <Field label="Service name" required><input className="input" value={s.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
            <fieldset>
              <legend className="field-label">What does this service involve?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {(Object.keys(MODE_LABEL) as ServiceMode[]).map((m) => (
                  <label key={m} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-semibold ${s.mode === m ? "border-brand bg-brand-soft" : "border-line"}`}>
                    <input type="radio" name={`mode-${s.id}`} className="h-4 w-4 accent-brand" checked={s.mode === m} onChange={() => set({ mode: m })} /> {MODE_LABEL[m]}
                  </label>
                ))}
              </div>
              {s.mode !== "info" && (
                <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="h-4 w-4 accent-brand" checked={s.documentsRequired} onChange={(e) => set({ documentsRequired: e.target.checked })} /> Documents required
                </label>
              )}
            </fieldset>
            {form && <Field label="Form name" hint="The official or locally used name."><input className="input" value={s.formName} maxLength={160} onChange={(e) => set({ formName: e.target.value })} placeholder="Savings Account Opening Form" /></Field>}
            <Field label="Other words customers might say" hint="Optional, separated by commas, in any language. Helps the assistant recognise the request.">
              <input className="input" value={s.aliases} onChange={(e) => set({ aliases: e.target.value })} placeholder="locker, safe deposit" />
            </Field>
            <label className="flex gap-3 rounded-lg border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={s.reviewed} onChange={(e) => set({ reviewed: e.target.checked })} />
              <span><b>I have checked this content with the branch</b><br /><span className="text-ink-soft">Until ticked, visitors are told this is example information that the bank has not verified.</span></span>
            </label>
          </>
        )}

        {tab === "documents" && (
          s.mode === "info" || !s.documentsRequired ? (
            <Notice>Documents are not required for this service.{" "}
              <button className="link" onClick={() => set({ documentsRequired: true, mode: s.mode === "info" ? "no_form" : s.mode })}>Require documents</button>
            </Notice>
          ) : (
            <>
              <p className="text-sm text-ink-soft">List everything a visitor must bring for this task.</p>
              {s.documents.map((d, i) => (
                <div key={d.id} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1.2fr_1fr_auto]">
                  <input className="input" aria-label={`Document ${i + 1} name`} placeholder="Document name" value={d.name} onChange={(e) => set((c) => ({ documents: c.documents.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x)) }))} />
                  <input className="input" aria-label={`Document ${i + 1} note`} placeholder="Note (optional)" value={d.note} onChange={(e) => set((c) => ({ documents: c.documents.map((x) => (x.id === d.id ? { ...x, note: e.target.value } : x)) }))} />
                  <button className="btn-quiet-danger btn-sm" aria-label={`Remove document ${i + 1}`} onClick={() => set((c) => ({ documents: c.documents.filter((x) => x.id !== d.id) }))}><Trash width={15} height={15} /></button>
                </div>
              ))}
              {!s.documents.length && <p className="rounded-lg border border-dashed border-[#cdd6e6] p-4 text-sm text-ink-mute">No documents listed yet.</p>}
              <button className="btn-soft btn-sm" onClick={() => set((c) => ({ documents: [...c.documents, { id: newId("doc"), name: "", note: "" }] }))}><Plus width={15} height={15} /> Add document</button>
            </>
          )
        )}

        {(tab === "blank" || tab === "filled") && !form && (
          <Notice>This service is set to “{MODE_LABEL[s.mode]}”.{" "}<button className="link" onClick={() => set({ mode: "form" })}>It needs a form</button></Notice>
        )}

        {tab === "blank" && form && (
          <>
            <p className="text-sm text-ink-soft">Upload the actual blank form so visitors can recognise it.</p>
            <FileSlot label="Blank sample form" kind="blank" bankId={bank.id} scannerId={scanner.id} value={s.blankForm} onChange={(blankForm) => set({ blankForm })} previewHeight={420} />
          </>
        )}

        {tab === "filled" && form && (
          <>
            <Notice tone="warn"><b>Use fictional details only.</b> Never upload or type a real customer&apos;s information. Visitors see this labelled “{SAMPLE_WARNING}”.</Notice>
            <div className="grid gap-5 xl:grid-cols-2">
              <FileSlot label="Filled sample form" kind="filled" bankId={bank.id} scannerId={scanner.id} value={s.filledForm} onChange={(filledForm) => set({ filledForm })} previewHeight={320} />
              {s.blankForm && <div><p className="field-label">Blank form, for comparison</p>{/* eslint-disable-next-line @next/next/no-img-element */}
                {s.blankForm.mime === "application/pdf" ? <a className="link text-sm" href={s.blankForm.url} target="_blank" rel="noopener">Open the blank PDF</a> : <img src={s.blankForm.url} alt="Blank form" className="max-h-[320px] w-full rounded-lg border border-line object-contain" />}</div>}
            </div>
            <div className="border-t border-line pt-4">
              <h3 className="text-base font-bold">Create a sample inside BranchVoice</h3>
              <p className="mb-3 mt-1 text-sm text-ink-soft">The assistant explains these fields one by one. You can use this instead of, or together with, an uploaded sample.</p>
              <div className="space-y-2">
                {s.sampleFields.map((f, i) => {
                  const edit = (patch: Partial<typeof f>) => set((c) => ({ sampleFields: c.sampleFields.map((x) => (x.id === f.id ? { ...x, ...patch } : x)) }));
                  const move = (d: number) => set((c) => { const list = [...c.sampleFields]; const [it] = list.splice(i, 1); list.splice(i + d, 0, it); return { sampleFields: list }; });
                  return (
                    <div key={f.id} className="rounded-lg border border-line p-3">
                      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <input className="input" aria-label={`Field ${i + 1} name`} placeholder="Field, e.g. Name" value={f.label} onChange={(e) => edit({ label: e.target.value })} />
                        <input className="input font-mono" aria-label={`Field ${i + 1} sample value`} placeholder="Fictional value" value={f.value} onChange={(e) => edit({ value: e.target.value })} />
                        <div className="flex gap-1">
                          <button className="btn-ghost !w-12 !px-0" aria-label="Move field up" disabled={i === 0} onClick={() => move(-1)}><ArrowUp width={15} height={15} /></button>
                          <button className="btn-ghost !w-12 !px-0" aria-label="Move field down" disabled={i === s.sampleFields.length - 1} onClick={() => move(1)}><ArrowDown width={15} height={15} /></button>
                          <button className="btn-quiet-danger !w-12 !px-0" aria-label={`Remove field ${i + 1}`} onClick={() => set((c) => ({ sampleFields: c.sampleFields.filter((x) => x.id !== f.id) }))}><Trash width={15} height={15} /></button>
                        </div>
                      </div>
                      <input className="input mt-2" aria-label={`Field ${i + 1} explanation`} placeholder="How to fill it (read to the visitor)" value={f.help} onChange={(e) => edit({ help: e.target.value })} />
                    </div>
                  );
                })}
              </div>
              <button className="btn-soft btn-sm mt-3" onClick={() => set((c) => ({ sampleFields: [...c.sampleFields, { id: newId("fld"), label: "", value: "", help: "" }] }))}><Plus width={15} height={15} /> Add field</button>
              {s.sampleFields.length > 0 && (
                <div className="mt-4"><p className="field-label">Preview</p><div className="max-w-md"><SampleSheet title={s.formName || s.name} fields={s.sampleFields} /></div></div>
              )}
            </div>
          </>
        )}

        {tab === "procedure" && (
          <>
            <Field label="Details the customer needs to give or update" hint="Optional. For example, which details a KYC update covers.">
              <textarea className="input" rows={2} value={s.details} onChange={(e) => set({ details: e.target.value })} />
            </Field>
            <Field label="Step-by-step instructions" hint="One step per line. Include verification or troubleshooting steps here.">
              <textarea className="input" rows={6} value={s.instructions.join("\n")} onChange={(e) => set({ instructions: e.target.value.split("\n") })} />
            </Field>
            <Field label="Extra or branch-specific requirements" hint="One per line.">
              <textarea className="input" rows={3} value={s.requirements.join("\n")} onChange={(e) => set({ requirements: e.target.value.split("\n") })} />
            </Field>
            <div>
              <p className="field-label">Common questions and issues</p>
              <p className="hint !mt-0 mb-2">The assistant answers these in your words.</p>
              <div className="space-y-2">
                {s.faqs.map((f, i) => {
                  const edit = (patch: Partial<typeof f>) => set((c) => ({ faqs: c.faqs.map((x) => (x.id === f.id ? { ...x, ...patch } : x)) }));
                  return (
                    <div key={f.id} className="rounded-lg border border-line p-3">
                      <div className="flex gap-2">
                        <input className="input" aria-label={`Question ${i + 1}`} placeholder="Question or issue" value={f.q} onChange={(e) => edit({ q: e.target.value })} />
                        <button className="btn-quiet-danger btn-sm" aria-label={`Remove question ${i + 1}`} onClick={() => set((c) => ({ faqs: c.faqs.filter((x) => x.id !== f.id) }))}><Trash width={15} height={15} /></button>
                      </div>
                      <textarea className="input mt-2" rows={2} aria-label={`Answer ${i + 1}`} placeholder="Answer or fix" value={f.a} onChange={(e) => edit({ a: e.target.value })} />
                    </div>
                  );
                })}
              </div>
              <button className="btn-soft btn-sm mt-3" onClick={() => set((c) => ({ faqs: [...c.faqs, { id: newId("faq"), q: "", a: "" }] }))}><Plus width={15} height={15} /> Add question</button>
            </div>
          </>
        )}

        {tab === "counters" && (
          <>
            <p className="text-sm text-ink-soft">Which section or counter handles <b>{s.name}</b> at this branch? Photos and directions are added in the next step.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {scanner.locations.map((l) => (
                <label key={l.id} className="flex items-center gap-2.5 rounded-lg border border-line p-3 text-sm font-semibold">
                  <input type="checkbox" className="h-4 w-4 accent-brand" checked={l.serviceIds.includes(s.id)}
                    onChange={(e) => draft.change((sc) => ({ scanner: { locations: sc.locations.map((x) => x.id !== l.id ? x : { ...x, serviceIds: e.target.checked ? [...x.serviceIds, s.id] : x.serviceIds.filter((v) => v !== s.id) }) } }))} />
                  {l.name || "Unnamed section"}
                </label>
              ))}
            </div>
          </>
        )}

        {missing.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-warn-soft p-3 text-xs text-warn">
            {missing.map((m, i) => <li key={i} className="flex gap-2"><Alert width={15} height={15} className="mt-0.5 shrink-0" />{m.message}</li>)}
          </ul>
        )}
      </div>

      {confirm && (
        <ConfirmDialog title={confirm === "reset" ? "Reset to the bank version?" : "Apply to all branches?"} confirmLabel={confirm === "reset" ? "Reset" : "Apply to all"} danger={confirm === "reset"}
          onCancel={() => setConfirm(null)} onConfirm={() => { (confirm === "reset" ? draft.resetOverride : draft.promoteOverride)(s.id); setConfirm(null); }}>
          {confirm === "reset"
            ? "This branch's own changes to this service will be discarded."
            : `This version will replace the ${bank.name} profile's version. Other branches pick it up when next published.`}
        </ConfirmDialog>
      )}
    </section>
  );
}
