"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { parseScannerQr } from "@/lib/qr";
import { Breadcrumbs, ErrorBox, Notice } from "@/components/ui";
import { Camera, Close, QrIcon, Upload } from "@/components/Icons";

type CamState = "idle" | "starting" | "scanning" | "denied" | "unavailable" | "insecure";

const CAM_MESSAGE: Partial<Record<CamState, string>> = {
  denied: "Camera permission was denied. Allow it in your browser settings, or upload a photo of the QR.",
  unavailable: "No camera is available on this device. Upload a photo of the QR instead.",
  insecure: "The camera needs a secure (https) connection or localhost. Upload a photo of the QR instead.",
};

/** Check a BranchVoice QR with this device's camera, or from a photo. */
export default function ScanPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const [cam, setCam] = useState<CamState>("idle");
  const [problem, setProblem] = useState("");
  const [elsewhere, setElsewhere] = useState<string | null>(null);

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }
  useEffect(() => stopCamera, []);

  function handle(text: string) {
    const hit = parseScannerQr(text);
    if (!hit) { setProblem("This isn't a BranchVoice scanner QR code."); return false; }
    stopCamera();
    setCam("idle");
    setProblem("");
    if (hit.url.origin === window.location.origin) router.push(`/s/${hit.id}`);
    else setElsewhere(hit.url.href);
    return true;
  }

  async function startCamera() {
    setProblem(""); setElsewhere(null);
    if (!window.isSecureContext) return setCam("insecure");
    if (!navigator.mediaDevices?.getUserMedia) return setCam("unavailable");
    setCam("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      setCam("scanning");
      tick();
    } catch (e) {
      const name = (e as DOMException).name;
      stopCamera();
      setCam(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
    }
  }

  function tick() {
    const v = videoRef.current;
    const c = canvasRef.current;
    if (!v || !c || !streamRef.current) return;
    if (v.readyState === v.HAVE_ENOUGH_DATA) {
      const w = (c.width = Math.min(640, v.videoWidth));
      const h = (c.height = Math.round((v.videoHeight / v.videoWidth) * w));
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(v, 0, 0, w, h);
      const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
      if (code?.data && handle(code.data)) return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }

  async function fromImage(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setProblem(""); setElsewhere(null);
    const src = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = canvasRef.current!;
      const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const code = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (code) handle(code.data);
      else setProblem("No QR code was found in that picture.");
    } catch {
      setProblem("That picture could not be opened.");
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "Scan a QR code" }]} />
      <h1 className="text-2xl font-bold">Scan a BranchVoice QR</h1>
      <p className="mb-4 mt-1 text-sm text-ink-soft">Visitors normally use their phone&apos;s camera app. Use this page to check a printed QR from this device.</p>
      <div className="card space-y-4 p-5">
        <div className="relative overflow-hidden rounded-xl bg-ink" style={{ aspectRatio: "4 / 3" }}>
          <video ref={videoRef} className={`h-full w-full object-cover ${cam === "scanning" ? "" : "hidden"}`} playsInline muted />
          {cam === "scanning" ? (
            <button className="btn absolute right-3 top-3 bg-white/90 text-ink" onClick={() => { stopCamera(); setCam("idle"); }}><Close /> Close</button>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-white/90"><QrIcon width={48} height={48} /><p>{cam === "starting" ? "Starting camera…" : "Camera is off"}</p></div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />
        {CAM_MESSAGE[cam] && <Notice tone="warn">{CAM_MESSAGE[cam]}</Notice>}
        {problem && <ErrorBox message={problem} />}
        {elsewhere && <Notice>This QR opens another address: <a className="link break-all" href={elsewhere} rel="noopener noreferrer">{elsewhere}</a></Notice>}
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="btn-primary" onClick={startCamera} disabled={cam === "starting" || cam === "scanning"}><Camera /> Scan with camera</button>
          <label className="btn-ghost cursor-pointer"><Upload /> Upload QR photo<input type="file" accept="image/*" className="sr-only" onChange={(e) => fromImage(e.target)} /></label>
        </div>
      </div>
    </div>
  );
}
