"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { api } from "./api";
import { useAuth } from "./auth";
import { Notice, useToast } from "./ui";
import { Copy, Download, External, Printer } from "./Icons";

interface Meta { publicBaseUrl: string; lanUrls: string[] }
const isLocal = (url: string) => /^https?:\/\/(localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(url);

/** Which web address QR codes should point to. A phone cannot open "localhost", so prefer the network address. */
export function useBaseUrl(saved = "") {
  const { user } = useAuth();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    api<Meta>("/api/meta").then(setMeta).catch(() => setMeta({ publicBaseUrl: "", lanUrls: [] }));
  }, [user?.id]);
  if (!origin || !meta) return { base: "", options: [] as string[] };
  const auto = meta.publicBaseUrl || (isLocal(origin) && meta.lanUrls[0]) || origin;
  const options = [...new Set([saved, meta.publicBaseUrl, ...meta.lanUrls, origin].filter(Boolean))];
  return { base: saved || auto, options };
}

export const customerUrl = (base: string, id: string) => `${base}/s/${id}`;

export function useQr(text: string) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!text) return setSrc("");
    let live = true;
    QRCode.toDataURL(text, { width: 640, margin: 2, errorCorrectionLevel: "M", color: { dark: "#13213c", light: "#ffffff" } })
      .then((d) => live && setSrc(d)).catch(() => live && setSrc(""));
    return () => { live = false; };
  }, [text]);
  return src;
}

export function QrImage({ url, size, label }: { url: string; size: number; label: string }) {
  const src = useQr(url);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={label} data-qr-url={url} width={size} height={size} className="rounded-lg border border-line bg-white" style={{ width: size, height: size, maxWidth: "100%" }} />
  ) : <span className="block animate-pulse rounded-lg bg-paper" style={{ width: size, height: size }} />;
}

export interface PosterInfo { bankName: string; branchName: string; branchCode: string; url: string }

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "branch";

/** A labelled PNG poster: bank, branch and the QR code, ready to print. */
export async function downloadPoster(p: PosterInfo) {
  const W = 1000, H = 1360;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#13213c"; g.fillRect(0, 0, W, 18);
  g.textAlign = "center";
  const line = (text: string, y: number, size: number, weight = 700, color = "#13213c") => {
    g.fillStyle = color;
    let px = size;
    do { g.font = `${weight} ${px}px system-ui, "Segoe UI", "Nirmala UI", sans-serif`; px -= 2; } while (g.measureText(text).width > W - 100 && px > 14);
    g.fillText(text, W / 2, y);
  };
  line(p.bankName, 110, 58);
  line(p.branchName, 175, 42, 600);
  line(`Branch ID: ${p.branchCode}`, 228, 30, 500, "#64708a");
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, p.url, { width: 760, margin: 2, errorCorrectionLevel: "M", color: { dark: "#13213c", light: "#ffffff" } });
  g.drawImage(qr, (W - 760) / 2, 260, 760, 760);
  line("Scan for help with your banking work", 1090, 40);
  line("English · తెలుగు · हिन्दी", 1155, 36, 600, "#17479e");
  line("Open your phone camera and point it at this code", 1210, 28, 500, "#3b4863");
  line(p.url, 1285, 22, 400, "#64708a");
  line("Powered by BranchVoice. Never share your OTP, PIN or password.", 1325, 22, 400, "#64708a");
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (blob) saveBlob(blob, `branchvoice-qr-${slug(p.branchCode)}.png`);
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  // The clipboard API needs https; this works over plain http on a local network.
  const t = document.createElement("textarea");
  t.value = text;
  document.body.appendChild(t);
  t.select();
  const ok = document.execCommand("copy");
  t.remove();
  return ok;
}

/** Large QR with download, print, copy and test actions. */
export default function QrPanel({ id, bankName, branchName, branchCode, savedBase, onBaseChange }: {
  id: string; bankName: string; branchName: string; branchCode: string; savedBase: string; onBaseChange: (url: string) => Promise<void>;
}) {
  const toast = useToast();
  const { base, options } = useBaseUrl(savedBase);
  const [custom, setCustom] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const url = base ? customerUrl(base, id) : "";
  const src = useQr(url);
  const info = { bankName, branchName, branchCode, url };

  return (
    <section className="card p-5 md:p-6" aria-label="Branch QR code">
      <div className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div className="text-center">
          <p className="text-base font-bold">{bankName}</p>
          <p className="text-sm text-ink-soft">{branchName} · {branchCode}</p>
          <div className="mt-3 flex justify-center">{url ? <QrImage url={url} size={300} label={`QR code for ${branchName}`} /> : <span className="block h-[300px] w-[300px] animate-pulse rounded-lg bg-paper" />}</div>
        </div>
        <div className="min-w-0 space-y-4">
          <div>
            <p className="field-label">Customer link (encoded in the QR)</p>
            <p className="break-all rounded-lg border border-line bg-paper px-3 py-2 font-mono text-xs" data-testid="customer-url">{url || "…"}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary" disabled={!url} onClick={() => downloadPoster(info).then(() => toast("QR poster downloaded"))}><Download width={18} height={18} /> Download QR</button>
            <button className="btn-ghost" disabled={!src} onClick={() => window.print()}><Printer width={18} height={18} /> Print QR</button>
            <button className="btn-ghost" disabled={!url} onClick={async () => {
              if (await copyText(url)) toast("Customer link copied");
              else toast("Couldn't copy. Select the link and copy it.", "bad");
            }}><Copy width={18} height={18} /> Copy customer link</button>
            <Link className="btn-soft" href={`/s/${id}`} target="_blank"><External width={18} height={18} /> Test QR</Link>
          </div>
          {url && isLocal(url) && <Notice tone="warn">This link uses <b>localhost</b>, which only works on this computer. Choose a network address below, or set <code>PUBLIC_BASE_URL</code>, before printing.</Notice>}
          {url && url.startsWith("http://") && !isLocal(url) && <Notice tone="info">Over plain http, phones can open the assistant and type, but browsers block the microphone. Host it on https for voice input.</Notice>}
          <details className="rounded-lg border border-line px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-ink-soft">Change the QR web address</summary>
            <p className="hint">The address where phones can reach this BranchVoice server. Changing it changes the QR code, so reprint it.</p>
            <select className="input mt-2" value={custom === null ? base : "__custom"} aria-label="QR web address"
              onChange={(e) => { if (e.target.value === "__custom") setCustom(base); else { setCustom(null); onBaseChange(e.target.value); } }}>
              {options.map((o) => <option key={o} value={o}>{o}</option>)}
              <option value="__custom">Another address…</option>
            </select>
            {custom !== null && (
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); onBaseChange(custom).then(() => setCustom(null)); }}>
                <input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="https://help.yourbank.example" aria-label="Custom web address" />
                <button className="btn-primary btn-sm">Save</button>
              </form>
            )}
          </details>
        </div>
      </div>
      {mounted && createPortal(
        <div className="print-poster" style={{ textAlign: "center", color: "#13213c" }}>
          <h1 style={{ fontSize: 34, fontWeight: 700 }}>{bankName}</h1>
          <p style={{ fontSize: 24, fontWeight: 600 }}>{branchName}</p>
          <p style={{ fontSize: 16 }}>Branch ID: {branchCode}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {src && <img src={src} alt="" style={{ width: "120mm", height: "120mm", margin: "8mm auto", display: "block" }} />}
          <p style={{ fontSize: 24, fontWeight: 700 }}>Scan for help with your banking work</p>
          <p style={{ fontSize: 20 }}>English · తెలుగు · हिन्दी</p>
          <p style={{ fontSize: 12, marginTop: "6mm", wordBreak: "break-all" }}>{url}</p>
          <p style={{ fontSize: 12 }}>Never share your OTP, PIN or password.</p>
        </div>,
        document.body,
      )}
    </section>
  );
}
