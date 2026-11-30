"use client";
import { useState } from "react";
import type { BranchLocation, LocationType } from "@/lib/types";
import { hasContent } from "@/lib/config";
import { blankLocation, LOCATION_TYPES, suggestedFunctions } from "@/lib/templates";
import { FileSlot } from "@/components/files";
import { ConfirmDialog, Field, Notice } from "@/components/ui";
import { ArrowDown, ArrowUp, Check, ChevronRight, ImageIcon, Plus, Trash } from "@/components/Icons";
import type { Draft } from "./useDraft";

export default function StepLocations({ draft }: { draft: Draft }) {
  const { scanner, bank } = draft.view;
  const list = scanner.locations;
  const [open, setOpen] = useState<string | null>(list[0]?.id ?? null);
  const [adding, setAdding] = useState<LocationType>("counter");
  const [removing, setRemoving] = useState<BranchLocation | null>(null);
  const enabled = draft.services.filter((e) => e.enabled).map((e) => e.service);
  const unassigned = enabled.filter((s) => !list.some((l) => l.serviceIds.includes(s.id)));

  const setList = (fn: (l: BranchLocation[]) => BranchLocation[]) => draft.change((s) => ({ scanner: { locations: fn(s.locations) } }));
  const edit = (id: string, patch: Partial<BranchLocation>) => setList((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => setList((l) => { const next = [...l]; const [it] = next.splice(i, 1); next.splice(i + d, 0, it); return next; });

  function add() {
    const label = adding === "counter" ? "Counter" : LOCATION_TYPES.find((t) => t.id === adding)!.label;
    const used = list.map((l) => l.name.toLowerCase());
    let n = adding === "counter" ? list.filter((l) => l.type === "counter").length + 1 : 1;
    let name = adding === "counter" ? `${label} ${n}` : label;
    while (used.includes(name.toLowerCase())) name = `${label} ${++n}`;
    const loc = blankLocation(name, adding);
    // New sections go before the exit, which visitors expect last.
    setList((l) => { const exit = l.findIndex((x) => x.type === "exit"); return exit < 0 || adding === "exit" ? [...l, loc] : [...l.slice(0, exit), loc, ...l.slice(exit)]; });
    setOpen(loc.id);
  }

  return (
    <div className="space-y-4">
      <Notice>The sections below are a starting point. Rename, reorder, remove or add to match this branch. Every section you use needs a photo, a description and, if it handles a service, directions. Sections left empty are never shown to visitors.</Notice>
      {unassigned.length > 0 && <Notice tone="warn"><b>Not yet assigned to any section:</b> {unassigned.map((s) => s.name).join(", ")}.</Notice>}

      <ol className="space-y-3">
        {list.map((l, i) => {
          const isOpen = open === l.id;
          const suggestions = suggestedFunctions(l.type);
          return (
            <li key={l.id} className="card" data-location={l.name}>
              <div className="flex items-center gap-3 p-3">
                <button className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring" onClick={() => setOpen(isOpen ? null : l.id)} aria-expanded={isOpen}>
                  <ChevronRight className={`shrink-0 text-ink-mute transition-transform ${isOpen ? "rotate-90" : ""}`} />
                  {l.photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={l.photo.url} alt="" className="h-12 w-16 shrink-0 rounded-md border border-line object-cover" />
                    : <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md border border-dashed border-[#cdd6e6] text-ink-mute"><ImageIcon width={18} height={18} /></span>}
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{l.name || "Unnamed section"}</span>
                    <span className="block truncate text-xs text-ink-mute">{LOCATION_TYPES.find((t) => t.id === l.type)?.label} · {plural(l.serviceIds.filter((id) => enabled.some((s) => s.id === id)).length, "service")}{!hasContent(l) ? " · empty, hidden from visitors" : l.photo ? "" : " · photo needed"}</span>
                  </span>
                </button>
                <button className="btn-ghost !w-12 !px-0" aria-label={`Move ${l.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp width={15} height={15} /></button>
                <button className="btn-ghost !w-12 !px-0" aria-label={`Move ${l.name} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown width={15} height={15} /></button>
                <button className="btn-quiet-danger !w-12 !px-0" aria-label={`Delete ${l.name}`} onClick={() => setRemoving(l)}><Trash width={15} height={15} /></button>
              </div>

              {isOpen && (
                <div className="grid gap-5 border-t border-line p-4 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Section name" required error={l.name.trim() ? undefined : "Every section needs a name."}>
                        <input className="input" maxLength={80} value={l.name} onChange={(e) => edit(l.id, { name: e.target.value })} />
                      </Field>
                      <Field label="Section type">
                        <select className="input" value={l.type} onChange={(e) => edit(l.id, { type: e.target.value as LocationType })}>
                          {LOCATION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                        </select>
                      </Field>
                    </div>
                    <FileSlot label="Photo of this location" kind="photo" camera bankId={bank.id} scannerId={scanner.id} value={l.photo} onChange={(photo) => edit(l.id, { photo })} previewHeight={220} />
                    <Field label="Description" required={hasContent(l)}><textarea className="input" rows={2} value={l.description} onChange={(e) => edit(l.id, { description: e.target.value })} /></Field>
                    <Field label="How to identify and reach it" required={l.serviceIds.length > 0} hint="Read to visitors, e.g. “Straight ahead from the entrance, under the green board”.">
                      <textarea className="input" rows={2} value={l.howToFind} onChange={(e) => edit(l.id, { howToFind: e.target.value })} />
                    </Field>
                    <Field label="Helpful instructions" hint="Optional"><textarea className="input" rows={2} value={l.instructions} onChange={(e) => edit(l.id, { instructions: e.target.value })} /></Field>
                  </div>
                  <div className="space-y-5">
                    <Functions location={l} suggestions={suggestions} onChange={(functions) => edit(l.id, { functions })} />
                    <fieldset>
                      <legend className="field-label">Banking services handled here</legend>
                      <div className="grid gap-1.5">
                        {enabled.map((s) => (
                          <label key={s.id} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${l.serviceIds.includes(s.id) ? "border-brand bg-brand-soft font-semibold" : "border-line"}`}>
                            <input type="checkbox" className="h-4 w-4 accent-brand" checked={l.serviceIds.includes(s.id)}
                              onChange={(e) => edit(l.id, { serviceIds: e.target.checked ? [...l.serviceIds, s.id] : l.serviceIds.filter((x) => x !== s.id) })} />
                            {s.name}
                          </label>
                        ))}
                      </div>
                      <p className="hint">Need another task, such as cash deposits? Add it as a custom service in step 3, or add it under “What customers can do here”.</p>
                    </fieldset>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!list.length && <p className="rounded-lg border border-dashed border-[#cdd6e6] p-6 text-center text-sm text-ink-mute">No sections yet. Add at least one.</p>}

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <select className="input !w-auto" value={adding} onChange={(e) => setAdding(e.target.value as LocationType)} aria-label="Type of section to add">
          {LOCATION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <button className="btn-primary" onClick={add}><Plus width={16} height={16} /> Add Section / Counter</button>
      </div>

      {removing && (
        <ConfirmDialog title={`Delete “${removing.name || "this section"}”?`} danger confirmLabel="Delete section" onCancel={() => setRemoving(null)}
          onConfirm={() => { setList((l) => l.filter((x) => x.id !== removing.id)); setRemoving(null); }}>
          Its photo, description and service assignments will be removed.
        </ConfirmDialog>
      )}
    </div>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Functions({ location: l, suggestions, onChange }: { location: BranchLocation; suggestions: string[]; onChange: (f: string[]) => void }) {
  const [custom, setCustom] = useState("");
  const all = [...suggestions, ...l.functions.filter((f) => !suggestions.includes(f))];
  const add = () => { const v = custom.trim(); if (v && !l.functions.includes(v)) onChange([...l.functions, v]); setCustom(""); };
  return (
    <fieldset>
      <legend className="field-label">What customers can do here</legend>
      <div className="flex flex-wrap gap-1.5">
        {all.map((f) => {
          const on = l.functions.includes(f);
          return (
            <button key={f} type="button" aria-pressed={on} onClick={() => onChange(on ? l.functions.filter((x) => x !== f) : [...l.functions, f])}
              className={`inline-flex items-center gap-1 min-h-[44px] rounded-full border px-4 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:border-brand-ring"}`}>
              {on && <Check width={13} height={13} />}{f}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        <input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Add your own task" aria-label="Custom task" />
        <button type="button" className="btn-ghost btn-sm" onClick={add} disabled={!custom.trim()}>Add</button>
      </div>
    </fieldset>
  );
}
