/** Pure functions that turn a bank profile + branch record into what customers see. */
import type { BankProfile, BranchDetails, BranchLocation, Issue, ScannerRecord, ScannerStatus, Service, ServiceSource, Snapshot } from "./types";

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

export interface EffectiveService { service: Service; source: ServiceSource; enabled: boolean }

export function effectiveServices(bank: Pick<BankProfile, "services">, s: Pick<ScannerRecord, "serviceOverrides" | "extraServices" | "disabledServiceIds">): EffectiveService[] {
  const off = new Set(s.disabledServiceIds);
  return [
    ...bank.services.map((svc): EffectiveService => {
      const o = s.serviceOverrides[svc.id];
      return { service: o ?? svc, source: o ? "override" : "bank", enabled: !off.has(svc.id) };
    }),
    ...s.extraServices.map((svc): EffectiveService => ({ service: svc, source: "branch", enabled: !off.has(svc.id) })),
  ];
}

const lines = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);

/** Whether a section holds anything a visitor could use (a name alone is not enough). */
export const hasContent = (l: BranchLocation) =>
  !!(l.serviceIds.length || lines(l.functions).length || l.description.trim() || l.howToFind.trim() || l.instructions.trim() || l.photo);

/** Drop half-typed rows so customers never see empty entries. */
function cleanService(s: Service): Service {
  const form = s.mode === "form";
  return {
    ...s,
    name: s.name.trim(),
    documentsRequired: s.mode !== "info" && s.documentsRequired,
    formName: form ? s.formName.trim() : "",
    blankForm: form ? s.blankForm : null,
    filledForm: form ? s.filledForm : null,
    sampleFields: form ? s.sampleFields.filter((f) => f.label.trim()) : [],
    documents: s.mode !== "info" && s.documentsRequired ? s.documents.filter((d) => d.name.trim()) : [],
    instructions: lines(s.instructions),
    requirements: lines(s.requirements),
    faqs: s.faqs.filter((f) => f.q.trim() && f.a.trim()),
  };
}

export function buildSnapshot(bank: BankProfile, s: ScannerRecord, version: string): Snapshot {
  const all = effectiveServices(bank, s);
  const services = all.filter((e) => e.enabled && e.service.name.trim()).map((e) => cleanService(e.service));
  const ids = new Set(services.map((x) => x.id));
  return {
    scannerId: s.id,
    demo: false,
    version,
    bank: { name: bank.name, logo: bank.logo, notes: bank.notes.trim() },
    branch: { ...s.branch },
    requireBranchId: s.requireBranchId && !!normalizeCode(s.branch.code),
    services,
    disabledServices: all.filter((e) => !e.enabled).map(({ service }) => ({ key: service.key, name: service.name, aliases: service.aliases })),
    locations: s.locations
      .map((l) => ({ ...l, functions: lines(l.functions), serviceIds: l.serviceIds.filter((id) => ids.has(id)) }))
      // An empty or unnamed section is never shown to visitors.
      .filter((l) => l.name.trim() && hasContent(l)),
  };
}

/** JSON with sorted keys, so equal content always compares equal. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

export function scannerStatus(bank: BankProfile, s: ScannerRecord): ScannerStatus {
  if (!s.published) return "draft";
  return stable(buildSnapshot(bank, s, s.published.version)) === stable(s.published) ? "active" : "changes";
}

type Report = (step: Issue["step"], area: Issue["area"], message: string, extra?: Partial<Issue>) => void;

const REQUIRED_BRANCH = [["name", "Branch name"], ["code", "Branch ID"], ["address", "Branch address"], ["city", "City"], ["state", "State"], ["pin", "PIN code"]] as const;

/**
 * Everything a visitor needs. The same rules guard the publish button, the publish API and what
 * the public API is willing to serve. `sections` must already exclude empty ones.
 */
function checkContent(branch: BranchDetails, services: Service[], sections: BranchLocation[], sample: boolean, err: Report) {
  for (const [field, label] of REQUIRED_BRANCH) if (!branch[field].trim()) err("branch", "branch", `${label} is required.`, { field });
  if (branch.pin.trim() && !/^[1-9]\d{5}$/.test(branch.pin.replace(/\s/g, ""))) err("branch", "branch", "PIN code must be 6 digits.", { field: "pin" });
  if (branch.code.trim() && normalizeCode(branch.code).length < 3) err("branch", "branch", "Branch ID needs at least 3 letters or numbers.", { field: "code" });

  if (!services.length) err("services", "services", "Enable at least one banking service.");
  const places = sections.filter((l) => l.type !== "exit");
  for (const v of services) {
    const at = { serviceId: v.id };
    const name = v.name.trim();
    if (!name) { err("services", "services", "A service has no name.", at); continue; }
    if (v.mode === "form") {
      const fields = v.sampleFields.filter((f) => f.label.trim());
      if (!v.formName.trim()) err("forms", "forms", `${name}: enter the form name.`, at);
      if (!v.blankForm && !fields.length) err("forms", "forms", `${name}: upload a blank form, or create the sample fields.`, at);
      if (!v.filledForm && !(fields.length && fields.every((f) => f.value.trim()))) {
        err("forms", "forms", `${name}: upload a filled sample, or give every sample field a made-up value.`, at);
      }
    }
    if (v.mode !== "info" && v.documentsRequired && !v.documents.some((d) => d.name.trim())) {
      err("forms", "documents", `${name}: list the required documents, or mark documents as not required.`, at);
    }
    if (!v.instructions.some((l) => l.trim()) && !v.details.trim()) err("forms", "instructions", `${name}: add the branch instructions (procedure).`, at);
    if (!v.reviewed && !sample) err("forms", "review", `${name}: check the content and tick “I have checked this content”.`, at);
    if (!places.some((l) => l.serviceIds.includes(v.id))) err("locations", "counters", `${name}: assign a counter or section.`, at);
  }

  if (!sections.length) err("locations", "sections", "Set up at least one branch section or counter.");
  for (const l of sections) {
    const label = l.name.trim() || "Unnamed section";
    if (!l.name.trim()) err("locations", "sections", "A section with content has no name.");
    if (!l.description.trim()) err("locations", "sections", `${label}: add a short description.`);
    if (l.serviceIds.length && !l.howToFind.trim()) err("locations", "instructions", `${label}: say how to find it.`);
    if (!l.photo) err("locations", "photos", `${label}: upload a photo.`);
  }
}

/** Why a published configuration may not be shown to visitors (empty = it may). */
export function snapshotIssues(s: Snapshot): Issue[] {
  const out: Issue[] = [];
  checkContent(s.branch, s.services, s.locations.filter(hasContent), s.demo, (step, area, message, extra) => out.push({ level: "error", step, area, message, ...extra }));
  return out;
}

/** Errors block creation and publishing; warnings are information. `others` are the same bank's other scanners. */
export function findIssues(bank: BankProfile, s: ScannerRecord, others: ScannerRecord[]): Issue[] {
  const out: Issue[] = [];
  const err: Report = (step, area, message, extra) => out.push({ level: "error", step, area, message, ...extra });
  const warn: Report = (step, area, message, extra) => out.push({ level: "warning", step, area, message, ...extra });

  if (bank.name.trim().length < 2) err("bank", "bank", "The bank needs a name.");

  const code = normalizeCode(s.branch.code);
  if (code && others.some((o) => o.id !== s.id && [o.branch.code, o.published?.branch.code ?? ""].some((c) => normalizeCode(c) === code))) {
    err("branch", "branch", `Branch ID "${s.branch.code.trim()}" is already used by another ${bank.name} scanner.`, { field: "code" });
  }
  if (s.ownerContact.name.trim().length < 2) err("branch", "owner", "Enter the name of the person responsible for this scanner.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.ownerContact.email.trim())) err("branch", "owner", "Enter the owner's contact email.");

  const services = effectiveServices(bank, s).filter((e) => e.enabled).map((e) => e.service);
  const ids = new Set(services.map((v) => v.id));
  const live = s.locations.map((l) => ({ ...l, serviceIds: l.serviceIds.filter((id) => ids.has(id)) }));
  checkContent(s.branch, services, live.filter(hasContent), false, err);
  for (const l of live.filter((x) => !hasContent(x))) warn("locations", "sections", `${l.name || "An unnamed section"} is empty, so visitors will not see it.`);
  if (s.qrBaseUrl && !isWebAddress(s.qrBaseUrl)) err("review", "qr", "The QR web address is not a valid http or https address.");
  return out;
}

export const isWebAddress = (url: string) => /^https?:\/\/[^\s/?#@]+(\/[^\s?#]*)?$/i.test(url);

/** Every uploaded file a piece of configuration points to. */
export function fileIds(value: unknown, into: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => fileIds(v, into));
  else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.id === "string" && typeof o.url === "string" && typeof o.mime === "string") into.add(o.id);
    else Object.values(o).forEach((v) => fileIds(v, into));
  }
  return into;
}
