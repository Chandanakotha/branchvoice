/**
 * Email delivery through the Resend HTTP API. It is switched on only when all three settings
 * exist; otherwise email sign-in is disabled and nothing is sent.
 * PUBLIC_BASE_URL is required so that emailed links are never built from request headers.
 */
export const publicBaseUrl = () => (process.env.PUBLIC_BASE_URL ?? "").trim().replace(/\/+$/, "");

export const emailEnabled = () => !!(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim() && publicBaseUrl());

export async function sendSignInEmail(to: string, code: string, link: string) {
  const api = (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/+$/, "");
  const res = await fetch(`${api}/emails`, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject: "Your BranchVoice sign-in code",
      text: [
        "Use this to manage your BranchVoice scanners.",
        "",
        `Code: ${code}`,
        `Or open this link: ${link}`,
        "",
        "Both expire in 15 minutes and work once. If you did not ask for this, you can ignore this email.",
      ].join("\n"),
    }),
  });
  if (!res.ok) throw new Error(`Email service replied ${res.status}.`);
}
