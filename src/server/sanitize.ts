/** Accept only known fields, with limits, from the browser. */
import type { BranchDetails, BranchLocation, FileRef, LocationType, Service, ServiceKey, ServiceMode } from "@/lib/types";
import { TEMPLATES, LOCATION_TYPES } from "@/lib/templates";
import { ApiError } from "./http";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
export const str = (v: unknown, max = 200) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, max) : "");
const arr = (v: unknown, max: number): unknown[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ApiError(400, "Invalid request.");
  if (v.length > max) throw new ApiError(400, `Too many items (the limit is ${max}).`);
  return v;
};
const id = (v: unknown) => {
  if (typeof v !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v) || v === "__proto__") throw new ApiError(400, "Invalid item id.");
  return v;
};

/** Turns a browser-supplied file reference into the server's own record, or nothing. */
export type FileLookup = (fileId: string) => FileRef | null;
const file = (v: unknown, look: FileLookup) => (typeof obj(v).id === "string" ? look(obj(v).id as string) : null);

const KEYS = new Set<string>([...TEMPLATES.map((t) => t.key), "custom"]);
const MODES: ServiceMode[] = ["form", "no_form", "info"];

export function service(v: unknown, look: FileLookup): Service {
  const s = obj(v);
  return {
    id: id(s.id),
    key: (KEYS.has(s.key as string) ? s.key : "custom") as ServiceKey,
    name: str(s.name, 120),
    aliases: str(s.aliases, 400),
    mode: MODES.includes(s.mode as ServiceMode) ? (s.mode as ServiceMode) : "no_form",
    documentsRequired: s.documentsRequired === true,
    formName: str(s.formName, 160),
    blankForm: file(s.blankForm, look),
    filledForm: file(s.filledForm, look),
    sampleFields: arr(s.sampleFields, 60).map((f) => { const o = obj(f); return { id: id(o.id), label: str(o.label, 120), value: str(o.value, 200), help: str(o.help, 400) }; }),
    documents: arr(s.documents, 40).map((d) => { const o = obj(d); return { id: id(o.id), name: str(o.name, 200), note: str(o.note, 400) }; }),
    details: str(s.details, 1000),
    instructions: arr(s.instructions, 40).map((l) => str(l, 500)),
    requirements: arr(s.requirements, 40).map((l) => str(l, 500)),
    faqs: arr(s.faqs, 40).map((f) => { const o = obj(f); return { id: id(o.id), q: str(o.q, 200), a: str(o.a, 800) }; }),
    reviewed: s.reviewed === true,
  };
}

export const services = (v: unknown, look: FileLookup) => unique(arr(v, 60).map((s) => service(s, look)));

export function location(v: unknown, look: FileLookup): BranchLocation {
  const l = obj(v);
  return {
    id: id(l.id),
    name: str(l.name, 80),
    type: (LOCATION_TYPES.some((t) => t.id === l.type) ? l.type : "other") as LocationType,
    photo: file(l.photo, look),
    description: str(l.description, 600),
    howToFind: str(l.howToFind, 600),
    functions: arr(l.functions, 30).map((f) => str(f, 120)),
    serviceIds: [...new Set(arr(l.serviceIds, 60).map(id))],
    instructions: str(l.instructions, 600),
  };
}

export const locations = (v: unknown, look: FileLookup) => unique(arr(v, 60).map((l) => location(l, look)));

export function branch(v: unknown): BranchDetails {
  const b = obj(v);
  return {
    name: str(b.name, 120), code: str(b.code, 40), address: str(b.address, 300), city: str(b.city, 80),
    state: str(b.state, 80), pin: str(b.pin, 12), contact: str(b.contact, 120), hours: str(b.hours, 200),
  };
}

export function ownerContact(v: unknown) {
  const o = obj(v);
  return { name: str(o.name, 80), email: str(o.email, 200) };
}

export const idList = (v: unknown) => [...new Set(arr(v, 120).map(id))];
export const overrides = (v: unknown, look: FileLookup): Record<string, Service> =>
  Object.fromEntries(Object.entries(obj(v)).slice(0, 60).map(([k, s]) => [id(k), { ...service(s, look), id: k }]));
export { file as fileRef };

function unique<T extends { id: string }>(list: T[]): T[] {
  if (new Set(list.map((x) => x.id)).size !== list.length) throw new ApiError(400, "Two items have the same id.");
  return list;
}
