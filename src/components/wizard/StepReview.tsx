"use client";
import { useState, type ReactNode } from "react";
import type { Issue, IssueArea, WizardStep } from "@/lib/types";
import { hasContent } from "@/lib/config";
import { BankAvatar, ConfirmDialog, Notice } from "@/components/ui";
import { Alert, Check, ImageIcon, Pencil } from "@/components/Icons";
import { MODE_LABEL } from "./StepServices";
import type { Draft } from "./useDraft";

export type Go = (step: WizardStep, serviceId?: string) => void;

export default function StepReview({ draft, go }: { draft: Draft; go: Go }) {
  const { scanner, bank, issues, status } = draft.view;
  const b = scanner.branch;
  const enabled = draft.services.filter((e) => e.enabled).map((e) => e.service);
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");

  return (
    <div className="space-y-4">
      <Checklist draft={draft} errors={errors} go={go} />
      {warnings.length > 0 && (
        <Notice tone="info">
          <b>For information</b>
          <ul className="mt-1 list-disc pl-5">{warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul>
        </Notice>
      )}
      {status === "active" && <Notice tone="ok">Everything is published. Visitors see exactly what is shown here.</Notice>}
      {status === "changes" && <Notice tone="warn">You have changes that visitors can&apos;t see yet. Publish them below; the QR code stays the same.</Notice>}

      <Section title="Bank and branch" onEdit={() => go("branch")} extra={<button className="link text-sm" onClick={() => go("bank")}>Edit bank</button>}>
        <div className="flex items-start gap-3">
          <BankAvatar name={bank.name} logo={bank.logo} size={48} />
          <dl className="grid flex-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <Pair k="Bank name" v={bank.name} />
            <Pair k="Branch name" v={b.name} />
            <Pair k="Branch ID" v={b.code} mono />
            <Pair k="Address" v={[b.address, b.city, b.state, b.pin].filter(Boolean).join(", ")} />
            <Pair k="Contact" v={b.contact} optional />
            <Pair k="Working hours" v={b.hours} optional />
            <Pair k="Visitors must give Branch ID" v={scanner.requireBranchId ? "Yes" : "No"} />
            <Pair k="Owner name" v={scanner.ownerContact.name} />
            <Pair k="Owner email" v={scanner.ownerContact.email} />
          </dl>
        </div>
      </Section>

      <Section title={`Services (${enabled.length})`} onEdit={() => go("services")}>
        <div className="flex flex-wrap gap-2">
          {enabled.map((s) => <span key={s.id} className="badge bg-brand-soft text-brand-dark">{s.name}</span>)}
          {!enabled.length && <p className="text-sm text-ink-mute">None enabled.</p>}
        </div>
      </Section>

      <Section title="Forms and document lists" onEdit={() => go("forms")}>
        <ul className="divide-y divide-line">
          {enabled.map((s) => (
            <li key={s.id} className="py-3 text-sm first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <button className="link font-bold" onClick={() => go("forms", s.id)}>{s.name}</button>
                <span className="text-ink-mute">{MODE_LABEL[s.mode]}</span>
                {!s.reviewed && <span className="badge bg-warn-soft text-warn">Not checked</span>}
              </div>
              {s.mode === "form" && (
                <p className="mt-1 text-ink-soft">
                  Form: <b>{s.formName || "name missing"}</b> · Blank: {s.blankForm ? <a className="link" href={s.blankForm.url} target="_blank" rel="noopener">{s.blankForm.name}</a> : s.sampleFields.length ? "built from sample fields" : "missing"} · Filled sample: {s.filledForm ? <a className="link" href={s.filledForm.url} target="_blank" rel="noopener">{s.filledForm.name}</a> : s.sampleFields.length ? `${s.sampleFields.length} fields created` : "missing"}
                </p>
              )}
              {s.mode !== "info" && <p className="mt-1 text-ink-soft">Documents: {s.documentsRequired ? s.documents.map((d) => d.name).filter(Boolean).join("; ") || "none listed" : "marked as not required"}</p>}
              <p className="mt-1 text-ink-soft">Where: {scanner.locations.filter((l) => l.serviceIds.includes(s.id)).map((l) => l.name).join(", ") || "no counter assigned"}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={`Branch sections and photos (${scanner.locations.filter(hasContent).length})`} onEdit={() => go("locations")}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {scanner.locations.filter(hasContent).map((l) => (
            <figure key={l.id} className="overflow-hidden rounded-lg border border-line">
              {l.photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={l.photo.url} alt={l.name} className="aspect-[4/3] w-full object-cover" />
                : <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1 bg-paper text-sm text-ink-mute"><ImageIcon />No photo</div>}
              <figcaption className="p-2.5 text-sm">
                <b className="block">{l.name || "Unnamed"}</b>
                <span className="text-ink-mute">{l.serviceIds.map((id) => enabled.find((s) => s.id === id)?.name).filter(Boolean).join(", ") || l.functions.join(", ") || "No services here"}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One line per requirement: a tick when it is met, otherwise what is missing, with a way to fix it. */
function Checklist({ draft, errors, go }: { draft: Draft; errors: Issue[]; go: Go }) {
  const [confirming, setConfirming] = useState(false);
  const enabled = draft.services.filter((e) => e.enabled).map((e) => e.service);
  const unchecked = enabled.filter((s) => !s.reviewed);
  const rows: [IssueArea[], string, (n: number) => string][] = [
    [["bank"], "Bank information complete", () => "Bank information is incomplete"],
    [["branch"], "Branch details complete", (n) => `${plural(n, "branch detail")} to fix`],
    [["owner"], "Owner information complete", () => "Owner information is incomplete"],
    [["services"], `${plural(enabled.length, "service")} configured`, () => "Services need attention"],
    [["forms"], "Forms complete", (n) => `${plural(n, "form item")} missing`],
    [["documents"], "Required documents listed", (n) => `${plural(n, "service")} missing a document list`],
    [["instructions"], "Instructions configured", (n) => `${plural(n, "instruction")} missing`],
    [["review"], "Content checked with the branch", (n) => `${plural(n, "service")} not yet checked`],
    [["counters"], "Every service has a counter", (n) => `${plural(n, "service has", "services have")} no counter assigned`],
    [["sections"], "Sections described", (n) => `${plural(n, "section detail")} missing`],
    [["photos"], "Photos uploaded", (n) => `${plural(n, "section has", "sections have")} no photo`],
    [["qr"], "QR destination valid", () => "QR address needs fixing"],
  ];

  return (
    <section className="card p-5" aria-label="Publishing checklist" data-testid="checklist">
      <h2 className="text-lg font-bold">{errors.length ? "Not ready to publish yet" : "Ready to publish"}</h2>
      <p className="text-ink-soft">{errors.length ? "Publishing stays off until every item below is ticked." : "All required information is in place."}</p>
      <ul className="mt-3 divide-y divide-line">
        {rows.map(([areas, good, bad]) => {
          const found = errors.filter((i) => areas.includes(i.area));
          // With no section set up there is nothing that could have a photo yet.
          if (areas[0] === "photos" && !found.length && !draft.view.scanner.locations.some(hasContent)) {
            return <li key="photos" className="flex min-h-[48px] items-center gap-2.5 py-2 font-semibold text-ink-mute"><ImageIcon width={20} height={20} /> Photos: set up a section first</li>;
          }
          return (
            <li key={areas[0]} className="py-2">
              {found.length === 0 ? (
                <p className="flex min-h-[32px] items-center gap-2.5 font-semibold text-ok"><Check width={20} height={20} /> {good}</p>
              ) : (
                <details>
                  <summary className="flex min-h-[44px] cursor-pointer items-center gap-2.5 font-semibold text-bad"><Alert width={20} height={20} /> {bad(found.length)} <span className="text-sm font-normal text-ink-mute">(show)</span></summary>
                  <ul className="mb-1 ml-7">
                    {found.map((e, i) => <li key={i}><button className="link text-left font-normal" onClick={() => go(e.step, e.serviceId)}>{e.message}</button></li>)}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      {errors.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => go(errors[0].step, errors[0].serviceId)}>Resolve issues</button>
          {unchecked.length > 0 && <button className="btn-ghost" onClick={() => setConfirming(true)}>Mark all services as checked</button>}
        </div>
      )}
      {confirming && (
        <ConfirmDialog title="Have you checked all of this content?" confirmLabel="Yes, I have checked it" onCancel={() => setConfirming(false)}
          onConfirm={() => { unchecked.forEach((s) => draft.updateService(s.id, (cur) => ({ ...cur, reviewed: true }), draft.scope)); setConfirming(false); }}>
          <p>Only confirm if the forms, documents and instructions below are correct for this branch. Visitors will no longer be told they are unverified examples.</p>
          <ul className="mt-2 list-disc pl-5">{unchecked.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
        </ConfirmDialog>
      )}
    </section>
  );
}

function Section({ title, onEdit, extra, children }: { title: string; onEdit: () => void; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-5">
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-lg font-bold">{title}</h2>
        {extra}
        <button className="btn-ghost btn-sm" onClick={onEdit} aria-label={`Edit ${title}`}><Pencil width={16} height={16} /> Edit</button>
      </header>
      {children}
    </section>
  );
}

function Pair({ k, v, mono, optional }: { k: string; v: string; mono?: boolean; optional?: boolean }) {
  return (
    <div>
      <dt className="text-ink-mute">{k}</dt>
      <dd className={`font-semibold [overflow-wrap:anywhere] ${mono ? "font-mono uppercase" : ""}`}>{v || <span className="font-normal text-ink-mute">{optional ? "Not provided" : "Missing"}</span>}</dd>
    </div>
  );
}
