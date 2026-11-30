/** Read a scanned QR payload. A BranchVoice code is a web link ending in /s/<scanner id>. */
export function parseScannerQr(payload: string): { id: string; url: URL } | null {
  try {
    const url = new URL(payload.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const id = url.pathname.match(/\/s\/([A-Za-z0-9_-]{1,80})\/?$/)?.[1];
    return id ? { id, url } : null;
  } catch {
    return null;
  }
}
