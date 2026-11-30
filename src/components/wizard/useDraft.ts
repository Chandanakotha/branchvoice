"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BankProfile, Issue, ScannerRecord, ScannerStatus, Service, ServiceSource } from "@/lib/types";
import { effectiveServices } from "@/lib/config";
import { api, ApiFail } from "@/components/api";

export interface ScannerView {
  scanner: ScannerRecord;
  bank: BankProfile;
  status: ScannerStatus;
  issues: Issue[];
  siblingCount: number;
}

export type Scope = "bank" | "branch";
export type SaveState = "saved" | "unsaved" | "saving" | "error";
type Change = (s: ScannerRecord, b: BankProfile) => { scanner?: Partial<ScannerRecord>; bank?: Partial<BankProfile> };

/**
 * The working copy being edited. Changes appear immediately and are saved in order in the
 * background; nothing typed is lost when moving between steps.
 */
export function useDraft(id: string) {
  const [view, setView] = useState<ScannerView | null>(null);
  const [loadError, setLoadError] = useState<ApiFail | null>(null);
  const [save, setSave] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState("");
  const current = useRef<ScannerView | null>(null);
  const pending = useRef<{ scanner: Partial<ScannerRecord>; bank: Partial<BankProfile> }>({ scanner: {}, bank: {} });
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scopeChoice, setScope] = useState<Scope | null>(null);

  const put = (v: ScannerView) => { current.current = v; setView(v); };
  const dirty = () => Object.keys(pending.current.scanner).length + Object.keys(pending.current.bank).length > 0;

  const load = useCallback(() => {
    setLoadError(null);
    api<ScannerView>(`/api/scanners/${id}`).then(put).catch((e) => setLoadError(e as ApiFail));
  }, [id]);
  useEffect(load, [load]);

  const flush = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      while (dirty()) {
        const batch = pending.current;
        pending.current = { scanner: {}, bank: {} };
        setSave("saving");
        try {
          if (Object.keys(batch.bank).length) {
            await api(`/api/banks/${current.current!.bank.id}`, { method: "PUT", body: { ...batch.bank, scannerId: id } });
            batch.bank = {};
          }
          // Always sent, so that the list of problems reflects bank changes too.
          const res = await api<ScannerView>(`/api/scanners/${id}`, { method: "PUT", body: batch.scanner });
          // Keep local edits; take only the server's judgement of them. A change of bank replaces both.
          const now = current.current!;
          put(batch.scanner.bankId
            ? res
            : { ...now, issues: res.issues, status: res.status, siblingCount: res.siblingCount, scanner: { ...now.scanner, published: res.scanner.published, publishedAt: res.scanner.publishedAt, updatedAt: res.scanner.updatedAt } });
          setSaveError("");
        } catch (e) {
          pending.current = { scanner: { ...batch.scanner, ...pending.current.scanner }, bank: { ...batch.bank, ...pending.current.bank } };
          setSave("error");
          setSaveError((e as ApiFail).message);
          return false;
        }
      }
      setSave("saved");
      return true;
    });
    return chain.current;
  }, [id]);

  const change = useCallback((fn: Change, delay = 700) => {
    const v = current.current;
    if (!v) return;
    const c = fn(v.scanner, v.bank);
    pending.current = { scanner: { ...pending.current.scanner, ...c.scanner }, bank: { ...pending.current.bank, ...c.bank } };
    put({ ...v, scanner: { ...v.scanner, ...c.scanner }, bank: { ...v.bank, ...c.bank } });
    setSave("unsaved");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), delay);
  }, [flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); flush(); };
  }, [flush]);

  /* ---------- services: bank-wide or this branch only ---------- */

  /** The first branch of a bank builds the bank profile; later branches override by default. */
  const scope: Scope = scopeChoice ?? ((view?.siblingCount ?? 0) === 0 ? "bank" : "branch");

  const updateService = useCallback((serviceId: string, fn: (s: Service) => Service, editScope: Scope) => {
    change((s, b) => {
      if (s.extraServices.some((x) => x.id === serviceId)) return { scanner: { extraServices: s.extraServices.map((x) => (x.id === serviceId ? fn(x) : x)) } };
      const override = s.serviceOverrides[serviceId];
      if (override) return { scanner: { serviceOverrides: { ...s.serviceOverrides, [serviceId]: fn(override) } } };
      if (editScope === "bank") return { bank: { services: b.services.map((x) => (x.id === serviceId ? fn(x) : x)) } };
      const base = b.services.find((x) => x.id === serviceId);
      return base ? { scanner: { serviceOverrides: { ...s.serviceOverrides, [serviceId]: fn(base) } } } : {};
    });
  }, [change]);

  const addService = useCallback((service: Service, where: Scope) => {
    change((s, b) => (where === "bank" ? { bank: { services: [...b.services, service] } } : { scanner: { extraServices: [...s.extraServices, service] } }));
  }, [change]);

  const removeService = useCallback((serviceId: string) => {
    change((s, b) => {
      const overrides = { ...s.serviceOverrides };
      delete overrides[serviceId];
      return {
        scanner: {
          extraServices: s.extraServices.filter((x) => x.id !== serviceId),
          serviceOverrides: overrides,
          disabledServiceIds: s.disabledServiceIds.filter((x) => x !== serviceId),
          locations: s.locations.map((l) => ({ ...l, serviceIds: l.serviceIds.filter((x) => x !== serviceId) })),
        },
        ...(b.services.some((x) => x.id === serviceId) ? { bank: { services: b.services.filter((x) => x.id !== serviceId) } } : {}),
      };
    });
  }, [change]);

  const resetOverride = useCallback((serviceId: string) => {
    change((s) => {
      const overrides = { ...s.serviceOverrides };
      delete overrides[serviceId];
      return { scanner: { serviceOverrides: overrides } };
    });
  }, [change]);

  const promoteOverride = useCallback((serviceId: string) => {
    change((s, b) => {
      const o = s.serviceOverrides[serviceId];
      if (!o) return {};
      const overrides = { ...s.serviceOverrides };
      delete overrides[serviceId];
      return { scanner: { serviceOverrides: overrides }, bank: { services: b.services.map((x) => (x.id === serviceId ? o : x)) } };
    });
  }, [change]);

  const services = view ? effectiveServices(view.bank, view.scanner) : [];
  const sourceOf = (serviceId: string): ServiceSource => services.find((e) => e.service.id === serviceId)?.source ?? "bank";

  return { view, loadError, reload: load, save, saveError, change, flush, scope, setScope, services, sourceOf, updateService, addService, removeService, resetOverride, promoteOverride };
}

export type Draft = ReturnType<typeof useDraft> & { view: ScannerView };
