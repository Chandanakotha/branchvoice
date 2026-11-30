"use client";
import { useState, type ReactNode } from "react";
import { LANGS, type BranchLocation, type Lang, type Service, type SessionState, type Snapshot } from "@/lib/types";
import { findService, locationsFor, staffPoint } from "@/lib/engine";
import { spellId } from "@/lib/nlu";
import { localize } from "@/lib/content-i18n";
import { t } from "@/lib/ui";
import { FilePreview, SampleSheet } from "@/components/files";
import { Check, ChevronRight, Doc, Globe, ImageIcon, Person, Pin, ServiceIcon, Shield } from "@/components/Icons";

export type Act = (action: string, label: string) => void;
interface Props { config: Snapshot; s: SessionState; act: Act }

/** The visual area: shows whatever the current step needs, from this scanner's configuration only. */
export default function Panels({ config, s, act }: Props) {
  const lang: Lang = s.lang ?? "en";
  const d = s.detour;

  if (d?.kind === "language") return <Languages current={s.langLocked ? s.lang : null} lang={lang} act={act} />;

  if (d?.kind === "human") {
    const desk = staffPoint(config);
    return (
      <Panel title={t("humanTitle", lang)} icon={<Person />}>
        <p className="mb-4 rounded-lg bg-warn-soft p-3 text-base text-warn">{t("humanNote", lang)}</p>
        {desk && <LocationCard location={desk} lang={lang} mixed={s.mixed} />}
      </Panel>
    );
  }

  if (d?.kind === "choose") {
    return (
      <Panel title={t("services", lang)} icon={<Doc />}>
        <div className="grid gap-2.5">
          {d.serviceIds.map((id) => { const v = findService(config, id); return v && <ServiceButton key={id} service={v} lang={lang} mixed={s.mixed} act={act} />; })}
        </div>
      </Panel>
    );
  }

  if (d?.kind === "answer" && d.locationId) {
    const l = config.locations.find((x) => x.id === d.locationId);
    if (l) {
      return (
        <Panel title={localize(l.name, lang, s.mixed)} icon={<Pin />}>
          <LocationCard location={l} lang={lang} mixed={s.mixed} config={config} />
        </Panel>
      );
    }
  }

  if (s.stage === "branchId") {
    return (
      <Panel title={t("branchIdTitle", lang)} icon={<Pin />}>
        <p className="text-[17px] text-ink-soft">{t("branchIdHint", lang)}</p>
        {config.demo && (
          <div className="mt-4">
            <p className="mb-2 text-base text-ink-mute">{t("sampleId", lang)}</p>
            <button className="chip font-mono" onClick={() => act(`id:${config.branch.code}`, config.branch.code)}>{config.branch.code}</button>
          </div>
        )}
      </Panel>
    );
  }

  if (s.stage === "branchConfirm") {
    return (
      <Panel title={t("branchIdTitle", lang)} icon={<Pin />}>
        <p className="text-center text-[17px] text-ink-soft">{t("heardId", lang)}</p>
        <p className="my-3 break-words rounded-xl bg-brand-soft px-3 py-4 text-center font-mono text-2xl font-bold">{spellId(s.candidate ?? "").replace(/, /g, " ")}</p>
        <div className="grid grid-cols-2 gap-3">
          <button className="btn-primary btn-lg" onClick={() => act("yes", t("yesCorrect", lang))}><Check /> {t("yesCorrect", lang)}</button>
          <button className="btn-ghost btn-lg" onClick={() => act("no", t("noSayAgain", lang))}>{t("noSayAgain", lang)}</button>
        </div>
      </Panel>
    );
  }

  if (s.stage === "need") {
    return (
      <div className="space-y-3">
        <Panel title={t("services", lang)} icon={<Doc />}>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {config.services.map((v) => <ServiceButton key={v.id} service={v} lang={lang} mixed={s.mixed} act={act} />)}
          </div>
          {!config.services.length && <Missing lang={lang} />}
        </Panel>
        {config.locations.length > 0 && (
          // Closed until asked for, so the services stay the one obvious choice.
          <details className="card px-4 py-1.5">
            <summary className="flex min-h-[52px] items-center gap-2.5 text-[17px] font-semibold"><Pin className="shrink-0 text-brand" /> <span className="flex-1">{t("sections", lang)}</span><ChevronRight className="shrink-0 text-ink-mute" /></summary>
            <div className="grid grid-cols-2 gap-2.5 pb-3 pt-1 sm:grid-cols-3">
              {config.locations.map((l) => (
                <button key={l.id} onClick={() => act(`location:${l.id}`, localize(l.name, lang, s.mixed))} className="overflow-hidden rounded-lg border border-line text-left hover:border-brand-ring focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring">
                  {l.photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={l.photo.url} alt="" className="aspect-[4/3] w-full object-cover" />
                    : <span className="flex aspect-[4/3] items-center justify-center bg-paper text-ink-mute"><ImageIcon /></span>}
                  <span className="block truncate px-2.5 py-2 text-base font-semibold">{localize(l.name, lang, s.mixed)}</span>
                </button>
              ))}
            </div>
          </details>
        )}
      </div>
    );
  }

  const service = findService(config, s.serviceId);
  if (!service) return null;
  return <ServiceStep key={service.id} config={config} s={s} act={act} service={service} lang={lang} />;
}

function ServiceStep({ config, s, act, service: v, lang }: Props & { service: Service; lang: Lang }) {
  const x = (text: string) => localize(text, lang, s.mixed);
  const title = x(v.name);
  const trust = (
    <p className={`mt-4 flex gap-2 rounded-lg p-3 text-sm ${v.reviewed ? "bg-paper text-ink-soft" : "bg-warn-soft text-warn"}`}>
      <Shield className="shrink-0" width={18} height={18} />{t(v.reviewed ? "provided" : "unverified", lang)}
    </p>
  );
  const places = locationsFor(config, v.id);

  switch (s.step) {
    case "overview":
      return (
        <Panel title={title} icon={<ServiceIcon service={v.key} />}>
          {v.details && <p className="mb-3 text-[17px]">{x(v.details)}</p>}
          {v.instructions.length > 0 && (
            <ol className="space-y-2">
              {v.instructions.map((line, i) => (
                <li key={i} className="flex gap-3 text-[16px] leading-snug"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-dark">{i + 1}</span>{x(line)}</li>
              ))}
            </ol>
          )}
          {v.requirements.length > 0 && <><p className="label mt-4">{t("requirements", lang)}</p><ul className="mt-1.5 list-disc space-y-1 pl-5 text-[16px]">{v.requirements.map((r, i) => <li key={i}>{x(r)}</li>)}</ul></>}
          {!v.details && !v.instructions.length && !v.requirements.length && <Missing lang={lang} />}
          {v.faqs.length > 0 && (
            <>
              <p className="label mt-5">{t("questions", lang)}</p>
              <div className="mt-1.5 divide-y divide-line rounded-lg border border-line">
                {v.faqs.map((f) => <details key={f.id} className="px-3 py-2.5"><summary className="cursor-pointer text-[16px] font-semibold">{x(f.q)}</summary><p className="mt-1 text-base text-ink-soft">{x(f.a)}</p></details>)}
              </div>
            </>
          )}
          {config.bank.notes && <p className="mt-4 rounded-lg bg-brand-soft p-3 text-base text-brand-dark">{x(config.bank.notes)}</p>}
          {trust}
        </Panel>
      );

    case "documents":
      return (
        <Panel title={t("docsTitle", lang)} icon={<Doc />} badge={v.documents.length ? `${s.docsChecked.length}/${v.documents.length} ${t("docsHave", lang)}` : undefined}>
          {v.documents.length > 0 && <p className="mb-3 text-base text-ink-soft">{t("tapDocs", lang)}</p>}
          <ul className="space-y-2.5">
            {v.documents.map((d) => {
              const on = s.docsChecked.includes(d.id);
              return (
                <li key={d.id}>
                  <button role="checkbox" aria-checked={on} onClick={() => act(`doc:${d.id}`, "")}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring ${on ? "border-ok bg-ok-soft" : "border-line bg-white"}`}>
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${on ? "border-ok bg-ok text-white" : "border-[#9aa6bd]"}`}>{on && <Check width={18} height={18} />}</span>
                    <span><span className="block text-[17px] font-semibold">{x(d.name)}</span>{d.note && <span className="mt-0.5 block text-base text-ink-soft">{x(d.note)}</span>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!v.documents.length && <Missing lang={lang} />}
          {trust}
        </Panel>
      );

    case "form":
      return (
        <Panel title={v.formName ? x(v.formName) : title} icon={<Doc />}>
          <FormViewer service={v} lang={lang} mixed={s.mixed} />
          {v.sampleFields.length > 0 && <button className="link mt-2 text-base" onClick={() => act("goto:fields", t("fieldGuide", lang))}>{t("fieldGuide", lang)}</button>}
          {trust}
        </Panel>
      );

    case "fields":
      return (
        <Panel title={t("fieldGuide", lang)} icon={<Doc />} badge={`${s.fieldIndex + 1} / ${v.sampleFields.length}`}>
          <SampleSheet title={v.formName ? x(v.formName) : title} fields={v.sampleFields} active={s.fieldIndex} warning={t("sampleWarn", lang)} render={x}
            onSelect={(i) => act(`field:${i}`, x(v.sampleFields[i].label))} />
          {(v.filledForm || v.blankForm) && <button className="link mt-3 text-base" onClick={() => act("goto:form", t("filledForm", lang))}>{t("blankForm", lang)} / {t("filledForm", lang)}</button>}
        </Panel>
      );

    case "location":
      return (
        <Panel title={t("where", lang)} icon={<Pin />} badge={title}>
          {places.length ? (
            <div className="space-y-4">{places.map((l) => <LocationCard key={l.id} location={l} lang={lang} mixed={s.mixed} />)}</div>
          ) : (
            <>
              <p className="mb-3 rounded-lg bg-warn-soft p-3 text-[16px] text-warn">{t("noCounter", lang)}</p>
              {staffPoint(config) && <LocationCard location={staffPoint(config)!} lang={lang} mixed={s.mixed} />}
            </>
          )}
        </Panel>
      );

    case "complete":
      return (
        <Panel title={t("summaryTitle", lang)} icon={<Check />} badge={title}>
          {v.documentsRequired && (
            <section>
              <p className="label">{t("carry", lang)}</p>
              <ul className="mt-2 space-y-1.5">
                {v.documents.map((d) => (
                  <li key={d.id} className="flex items-start gap-2 text-[16px]">
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded ${s.docsChecked.includes(d.id) ? "bg-ok text-white" : "border-2 border-[#9aa6bd]"}`}>{s.docsChecked.includes(d.id) && <Check width={14} height={14} />}</span>
                    {x(d.name)}
                  </li>
                ))}
              </ul>
              {!v.documents.length && <Missing lang={lang} />}
            </section>
          )}
          {v.mode === "form" && v.formName && <p className="mt-3 text-[16px]"><b>{x(v.formName)}</b></p>}
          <section className="mt-4">
            <p className="label">{t("where", lang)}</p>
            {places.length ? places.map((l) => (
              <button key={l.id} onClick={() => act(`location:${l.id}`, x(l.name))} className="mt-2 flex w-full items-center gap-3 rounded-xl border border-line p-2.5 text-left hover:border-brand-ring">
                {l.photo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={l.photo.url} alt="" className="h-14 w-20 rounded-lg object-cover" />
                  : <span className="flex h-14 w-20 items-center justify-center rounded-lg bg-paper text-ink-mute"><ImageIcon /></span>}
                <span className="text-lg font-bold">{x(l.name)}</span>
              </button>
            )) : <p className="mt-1 text-[16px] text-ink-soft">{t("noCounter", lang)}</p>}
          </section>
          <p className="mt-4 flex gap-2 rounded-lg bg-paper p-3 text-sm text-ink-soft"><Shield className="shrink-0 text-ok" width={18} height={18} />{t("safety", lang)}</p>
        </Panel>
      );
  }
}

/** The blank form and the filled sample: switch between them, or see both on a wide screen. */
function FormViewer({ service: v, lang, mixed }: { service: Service; lang: Lang; mixed: boolean }) {
  const x = (text: string) => localize(text, lang, mixed);
  const title = x(v.formName || v.name);
  const hasFields = v.sampleFields.length > 0;
  const hasBlank = !!v.blankForm || hasFields;
  const hasFilled = !!v.filledForm || hasFields;
  const [view, setView] = useState<"blank" | "filled" | "both">(v.blankForm ? "blank" : "filled");
  if (!hasBlank && !hasFilled) return <Missing lang={lang} />;

  const blank: ReactNode = v.blankForm
    ? <FilePreview file={v.blankForm} alt={`${t("blankForm", lang)}: ${title}`} openLabel={t("openFile", lang)} height={460} />
    : <><SampleSheet title={title} fields={v.sampleFields} filled={false} render={x} /><p className="hint">{t("layoutNote", lang)}</p></>;
  const filled: ReactNode = (
    <div className="space-y-3">
      <p className="rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-center text-base font-bold text-warn">{t("sampleWarn", lang)}</p>
      {v.filledForm
        ? <FilePreview file={v.filledForm} alt={`${t("filledForm", lang)}: ${title}`} openLabel={t("openFile", lang)} height={460} />
        : <SampleSheet title={title} fields={v.sampleFields} warning={t("sampleWarn", lang)} render={x} />}
    </div>
  );
  const tabs = [
    hasBlank && ["blank", t("blankForm", lang)],
    hasFilled && ["filled", t("filledForm", lang)],
    hasBlank && hasFilled && ["both", t("sideBySide", lang)],
  ].filter(Boolean) as [typeof view, string][];

  return (
    <div>
      <div className="mb-3 flex gap-1 rounded-xl bg-paper p-1" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className={`min-h-[48px] flex-1 rounded-lg px-2 text-base font-semibold ${view === id ? "bg-white text-brand-dark shadow-card" : "text-ink-soft"}`}>{label}</button>
        ))}
      </div>
      {view === "both" && hasBlank && hasFilled ? (
        <div className="grid grid-cols-2 gap-2 sm:gap-4">
          <div className="min-w-0"><p className="label mb-1">{t("blankForm", lang)}</p>{blank}</div>
          <div className="min-w-0"><p className="label mb-1">{t("filledForm", lang)}</p>{filled}</div>
        </div>
      ) : view === "filled" || !hasBlank ? filled : blank}
    </div>
  );
}

export function LocationCard({ location: l, lang, mixed, config }: { location: BranchLocation; lang: Lang; mixed?: boolean; config?: Snapshot }) {
  const x = (text: string) => localize(text, lang, mixed);
  const here = config?.services.filter((s) => l.serviceIds.includes(s.id)).map((s) => x(s.name)) ?? [];
  const doing = config ? [...new Set([...l.functions.map(x), ...here])] : [];
  return (
    <article className="overflow-hidden rounded-xl border border-line" data-testid="location-card">
      {l.photo ? (
        <a href={l.photo.url} target="_blank" rel="noopener" aria-label={`${t("openFile", lang)}: ${x(l.name)}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={l.photo.url} alt={x(l.name)} className="max-h-[340px] w-full bg-paper object-cover" />
        </a>
      ) : (
        <div className="flex h-24 items-center justify-center gap-2 bg-paper text-base text-ink-mute"><ImageIcon /> {t("noPhoto", lang)}</div>
      )}
      <div className="space-y-2.5 p-4">
        <p className="label !text-brand-dark">{t("goTo", lang)}</p>
        <h3 className="!mt-0 text-2xl font-bold">{x(l.name)}</h3>
        {l.description && <p className="text-[16px] text-ink-soft">{x(l.description)}</p>}
        {l.howToFind && <p className="rounded-lg bg-brand-soft p-3 text-[16px]"><b className="block text-xs uppercase tracking-wide text-brand-dark">{t("howFind", lang)}</b>{x(l.howToFind)}</p>}
        {doing.length > 0 && (
          <div><p className="label">{t("helpsWith", lang)}</p><div className="mt-1.5 flex flex-wrap gap-1.5">{doing.map((f) => <span key={f} className="rounded-full bg-paper px-3 py-1 text-sm font-medium">{f}</span>)}</div></div>
        )}
        {l.instructions && <p className="text-base text-ink-soft">{x(l.instructions)}</p>}
      </div>
    </article>
  );
}

function ServiceButton({ service, lang, mixed, act }: { service: Service; lang: Lang; mixed: boolean; act: Act }) {
  const label = localize(service.name, lang, mixed);
  return (
    <button onClick={() => act(`service:${service.id}`, label)}
      className="flex min-h-[60px] items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-3 text-left text-[16px] font-semibold hover:border-brand-ring hover:bg-brand-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-dark"><ServiceIcon service={service.key} /></span>
      {label}
    </button>
  );
}

/** The optional manual override. "Automatic" goes back to following the visitor's speech. */
function Languages({ current, lang, act }: { current: Lang | null; lang: Lang; act: Act }) {
  return (
    <Panel title="Language · భాష · भाषा" icon={<Globe />}>
      <div className="grid gap-3">
        <button onClick={() => act("lang:auto", t("autoLang", lang))} aria-pressed={!current}
          className={`flex min-h-[64px] items-center justify-between gap-3 rounded-xl border-2 px-5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring ${!current ? "border-brand bg-brand-soft" : "border-line hover:border-brand-ring hover:bg-brand-soft"}`}>
          <span className="text-2xl font-bold">{t("autoLang", lang)}</span><span className="text-base text-ink-mute">{t("autoHint", lang)}</span>
        </button>
        {LANGS.map((l) => (
          <button key={l.id} onClick={() => act(`lang:${l.id}`, l.native)}
            className={`flex min-h-[64px] items-center justify-between rounded-xl border-2 px-5 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring ${current === l.id ? "border-brand bg-brand-soft" : "border-line hover:border-brand-ring hover:bg-brand-soft"}`}>
            <span className="text-2xl font-bold">{l.native}</span><span className="text-base text-ink-mute">{l.english}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

const Missing = ({ lang }: { lang: Lang }) => <p className="rounded-lg bg-paper p-3 text-[16px] text-ink-soft">{t("notConfigured", lang)}</p>;

function Panel({ title, icon, badge, children }: { title: string; icon?: ReactNode; badge?: string; children: ReactNode }) {
  return (
    <section className="card bv-in p-4 sm:p-5">
      <header className="mb-3 flex items-center gap-3">
        {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-dark">{icon}</span>}
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold leading-tight">{title}</h2>
          {badge && <p className="text-xs font-semibold text-ink-mute">{badge}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}
