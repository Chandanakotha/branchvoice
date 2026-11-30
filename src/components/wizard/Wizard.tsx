"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { WizardStep } from "@/lib/types";
import { api, ApiFail } from "@/components/api";
import { Breadcrumbs, ErrorBox, Spinner, useToast } from "@/components/ui";
import { Alert, Check, ChevronLeft, ChevronRight } from "@/components/Icons";
import { useDraft, type Draft, type SaveState } from "./useDraft";
import StepBank from "./StepBank";
import StepBranch from "./StepBranch";
import StepServices from "./StepServices";
import StepForms, { type FormTab } from "./StepForms";
import StepLocations from "./StepLocations";
import StepReview from "./StepReview";

export const STEPS: { id: WizardStep; label: string; title: string; intro: string }[] = [
  { id: "bank", label: "Bank", title: "Which bank is this scanner for?", intro: "Bank details are shared by all of its branches." },
  { id: "branch", label: "Branch", title: "Identify the branch", intro: "Each scanner belongs to one specific branch." },
  { id: "services", label: "Services", title: "Banking services", intro: "Choose the work visitors may ask about." },
  { id: "forms", label: "Forms & documents", title: "Forms, documents and instructions", intro: "For each service: form name, required documents, blank form and a filled sample." },
  { id: "locations", label: "Counters & photos", title: "Branch sections and counters", intro: "Show visitors where to go, using photos of your branch." },
  { id: "review", label: "Review", title: "Review and create", intro: "Check everything visitors will see." },
];

const SAVE_TEXT: Record<SaveState, string> = { saved: "All changes saved", unsaved: "Unsaved changes…", saving: "Saving…", error: "Not saved" };

export default function Wizard({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const draft = useDraft(id);
  const [showErrors, setShowErrors] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const step = (STEPS.find((s) => s.id === params.get("step")) ?? STEPS[1]).id;
  const index = STEPS.findIndex((s) => s.id === step);
  const serviceId = params.get("service");
  const tab = (params.get("tab") as FormTab) || "setup";

  useEffect(() => { window.scrollTo(0, 0); setShowErrors(false); }, [step]);

  if (draft.loadError) return <ErrorBox message={draft.loadError.message} onRetry={draft.reload}><Link className="btn-ghost btn-sm" href="/scanners">My Scanners</Link></ErrorBox>;
  if (!draft.view) return <Spinner label="Opening the scanner…" />;
  const d = draft as Draft;
  const { scanner, bank, issues, status } = d.view;
  const live = !!scanner.published;

  const go = (to: WizardStep, svc?: string, t?: FormTab) => {
    d.flush();
    const q = new URLSearchParams({ step: to });
    if (svc) q.set("service", svc);
    if (t) q.set("tab", t);
    router.push(`/scanners/${id}/edit?${q}`, { scroll: false });
  };

  async function next() {
    const saved = await d.flush();
    if (!saved) return toast(d.saveError || "Your changes could not be saved yet.", "bad");
    if (step === "branch") {
      // Read the server's verdict after saving: the Branch ID must be valid and unique.
      const fresh = await api<Draft["view"]>(`/api/scanners/${id}`);
      if (fresh.issues.some((i) => i.step === "branch" && i.level === "error")) {
        setShowErrors(true);
        return toast("Check the branch details.", "bad");
      }
    }
    go(STEPS[index + 1].id);
  }

  async function publish() {
    setPublishing(true);
    if (await d.flush()) {
      try {
        await api(`/api/scanners/${id}/publish`, { method: "POST" });
        toast(live ? "Changes published. The QR code is unchanged." : "Branch scanner created");
        router.push(`/scanners/${id}${live ? "" : "?created=1"}`);
        return;
      } catch (e) {
        toast((e as ApiFail).message, "bad");
        d.reload();
      }
    }
    setPublishing(false);
  }

  const saveDraft = async (leave: boolean) => {
    if (await d.flush()) {
      toast(live ? "Saved. Publish to show visitors." : "Draft saved");
      if (leave) router.push("/scanners");
    }
  };

  const errorsIn = (s: WizardStep) => issues.some((i) => i.step === s && i.level === "error");

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "My Scanners", href: "/scanners" }, { label: scanner.branch.name || "New scanner", href: live ? `/scanners/${id}` : undefined }, { label: STEPS[index].label }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label">{live ? "Edit scanner" : "New scanner"} · {bank.name}</p>
          <h1 className="mt-1 text-2xl font-bold">{STEPS[index].title}</h1>
          <p className="mt-1 text-sm text-ink-soft">{STEPS[index].intro}</p>
        </div>
        <div className="flex items-center gap-3">
          <span role="status" className={`text-xs font-semibold ${draft.save === "error" ? "text-bad" : "text-ink-mute"}`} data-testid="save-state">{SAVE_TEXT[draft.save]}</span>
          <button className="btn-ghost btn-sm" onClick={() => saveDraft(true)}>{live ? "Save & exit" : "Save draft & exit"}</button>
        </div>
      </div>

      <p className="mt-4 text-sm font-semibold text-ink-soft sm:hidden">Step {index + 1} of {STEPS.length}: {STEPS[index].label}</p>
      <ol className="mt-1 flex gap-1 sm:mt-5" aria-label="Progress">
        {STEPS.map((s, i) => {
          const current = i === index;
          const done = i < index || (live && !current);
          const bad = errorsIn(s.id) && (i < index || live);
          return (
            <li key={s.id} className="min-w-0 flex-1">
              <button onClick={() => go(s.id)} aria-current={current ? "step" : undefined} aria-label={s.label} className="min-h-[48px] w-full rounded-md text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring">
                <span className={`block h-1.5 rounded-full ${bad ? "bg-bad" : current ? "bg-brand" : done ? "bg-brand/50" : "bg-line"}`} />
                <span className={`mt-1.5 flex items-center gap-1.5 text-xs font-semibold ${current ? "text-brand-dark" : "text-ink-mute"}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${bad ? "bg-bad text-white" : current ? "bg-brand text-white" : "bg-white ring-1 ring-line"}`}>
                    {bad ? <Alert width={11} height={11} /> : done ? <Check width={12} height={12} /> : i + 1}
                  </span>
                  <span className="hidden truncate sm:inline">{s.label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {draft.save === "error" && <div className="mt-4"><ErrorBox message={`Your latest changes are not saved: ${draft.saveError}`} onRetry={() => d.flush()} /></div>}

      <div className="mt-5">
        {step === "bank" && <StepBank draft={d} />}
        {step === "branch" && <StepBranch draft={d} showErrors={showErrors || live} />}
        {step === "services" && <StepServices draft={d} onEdit={(s) => go("forms", s)} />}
        {step === "forms" && <StepForms draft={d} serviceId={serviceId} tab={tab} onSelect={(s, t) => go("forms", s, t)} />}
        {step === "locations" && <StepLocations draft={d} />}
        {step === "review" && <StepReview draft={d} go={go} />}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        {index > 0 ? <button className="btn-ghost" onClick={() => go(STEPS[index - 1].id)}><ChevronLeft width={18} height={18} /> Back</button> : <span />}
        <div className="flex gap-2">
          {live && step !== "review" && status === "changes" && <button className="btn-soft" onClick={() => go("review")}>Review & publish</button>}
          {step === "review" ? (
            <button className="btn-primary btn-lg px-6" onClick={publish} disabled={publishing || issues.some((i) => i.level === "error") || status === "active"}>
              {publishing ? "Please wait…" : live ? "Publish changes" : "Create Branch Scanner"}
            </button>
          ) : (
            <button className="btn-primary" onClick={next}>Save and continue <ChevronRight width={18} height={18} /></button>
          )}
        </div>
      </div>
    </div>
  );
}
