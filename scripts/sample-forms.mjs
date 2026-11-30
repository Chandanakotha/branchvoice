/**
 * Generates the fictional sample forms and the branch floor map in public/sample/.
 * Run: node scripts/sample-forms.mjs
 * Every image is a BranchVoice demo illustration, clearly marked as not an official bank document.
 * The field labels and made-up values match the sample services in src/lib/templates.ts.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../public/sample/", import.meta.url));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SANS = "Segoe UI, Roboto, Arial, sans-serif";
const MONO = "Consolas, Courier New, monospace";
const t = (x, y, s, size, fill, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" font-family="${SANS}" fill="${fill}" ${extra}>${esc(s)}</text>`;

const NAME = ["Full name (as on ID proof)", "RAVI KUMAR"];
const ACCOUNT = ["Account number", "XXXX XXXX 1234"];
const MOBILE = ["Registered mobile number", "98765 43210"];

const FORMS = {
  "passbook": {
    title: "New / Duplicate Passbook Request", purpose: "For a new passbook when the old one is full, lost or damaged.",
    fields: [NAME, ACCOUNT, MOBILE],
    choice: ["Reason", ["Old passbook full", "Lost", "Damaged"], 0],
    docs: ["Identity proof (original + 1 photocopy)", "Old passbook, if you still have it"],
  },
  "card": {
    title: "Debit Card Application / Replacement", purpose: "For a new, replacement or re-issued ATM/debit card.",
    fields: [NAME, ACCOUNT, MOBILE, ["Name to print on card (CAPITALS)", "RAVI KUMAR"]],
    choice: ["Request type", ["New card", "Replacement (damaged)", "Re-issue (lost/blocked)"], 0],
    docs: ["Identity proof (original + 1 photocopy)", "Passbook or account number"],
    warn: "Never write your card PIN, CVV or OTP on this or any form.",
  },
  "address": {
    title: "Change of Address Request", purpose: "To update the address the bank has for your account.",
    fields: [NAME, ACCOUNT, ["New address with PIN code", "45, Example Colony, Sample City - 500000"], MOBILE],
    choice: ["Address type", ["Permanent", "Correspondence", "Both"], 2],
    docs: ["Proof of new address (original + 1 photocopy)", "Identity proof (original + 1 photocopy)", "Passbook"],
  },
  "mobile": {
    title: "Change of Registered Mobile Number", purpose: "To register a new mobile number for SMS alerts and OTPs.",
    fields: [NAME, ACCOUNT, ["Old mobile number", "90000 00000"], ["New mobile number", "98765 43210"]],
    choice: ["Old number available?", ["Yes, with me", "No, lost / not in use"], 0],
    docs: ["Identity proof (original + 1 photocopy)", "Passbook"],
  },
  "cheque": {
    title: "Cheque Book Requisition Slip", purpose: "To request a new cheque book for your account.",
    fields: [NAME, ACCOUNT],
    choice: ["Number of leaves", ["10", "25", "50"], 1],
    docs: ["Passbook or account number"],
  },
};

function form(key, f, filled) {
  const W = 620;
  let y = 0;
  const parts = [];
  parts.push(`<rect width="${W}" height="H" fill="#fff"/><rect x="12" y="12" width="${W - 24}" height="H2" fill="none" stroke="#33415f" stroke-width="2"/>`);
  parts.push(`<rect x="12" y="12" width="${W - 24}" height="34" fill="#b3261e"/>`);
  parts.push(t(W / 2, 35, "DEMO — NOT AN OFFICIAL BANK DOCUMENT", 15, "#fff", 'font-weight="700" text-anchor="middle" letter-spacing="1"'));
  parts.push(t(34, 76, "SAMPLE BHARAT BANK (fictional) · Lakeview Sample Branch", 14, "#17479e", 'font-weight="700"'));
  parts.push(t(34, 106, f.title, 22, "#13213c", 'font-weight="700"'));
  parts.push(t(34, 128, f.purpose, 13, "#64708a"));
  parts.push(`<line x1="34" y1="140" x2="${W - 34}" y2="140" stroke="#c9d3e3"/>`);
  y = 166;
  f.fields.forEach(([label, value], i) => {
    parts.push(t(34, y, `${i + 1}. ${label}`, 14, "#3b4863", 'font-weight="600"'));
    parts.push(`<rect x="34" y="${y + 9}" width="${W - 68}" height="36" fill="#fbfcfe" stroke="#8b98b0"/>`);
    if (filled) parts.push(`<text x="46" y="${y + 33}" font-size="17" fill="#1c3f8f" font-family="${MONO}">${esc(value)}</text>`);
    y += 70;
  });
  const [clabel, opts, pick] = f.choice;
  parts.push(t(34, y, `${f.fields.length + 1}. ${clabel} (tick one)`, 14, "#3b4863", 'font-weight="600"'));
  let x = 34;
  opts.forEach((o, i) => {
    parts.push(`<rect x="${x}" y="${y + 12}" width="18" height="18" fill="#fff" stroke="#33415f"/>`);
    if (filled && i === pick) parts.push(`<path d="M${x + 3} ${y + 21} l5 5 l8 -10" stroke="#1c3f8f" stroke-width="3" fill="none"/>`);
    parts.push(t(x + 26, y + 26, o, 14, "#13213c"));
    x += 30 + o.length * 7.6 + 24;
  });
  y += 60;
  parts.push(t(34, y, "Documents to attach", 14, "#3b4863", 'font-weight="700"'));
  f.docs.forEach((d, i) => {
    const yy = y + 22 + i * 22;
    parts.push(`<rect x="34" y="${yy - 13}" width="14" height="14" fill="#fff" stroke="#33415f"/>`);
    if (filled) parts.push(`<path d="M36 ${yy - 6} l4 4 l6 -8" stroke="#1c3f8f" stroke-width="2.5" fill="none"/>`);
    parts.push(t(56, yy, d, 13, "#13213c"));
  });
  y += 30 + f.docs.length * 22;
  if (f.warn) { parts.push(`<rect x="34" y="${y - 6}" width="${W - 68}" height="30" fill="#fdecea"/>`); parts.push(t(44, y + 14, f.warn, 13, "#b3261e", 'font-weight="700"')); y += 40; }
  // Date and signature
  parts.push(t(34, y + 10, "Date", 14, "#3b4863", 'font-weight="600"'));
  parts.push(`<rect x="34" y="${y + 18}" width="200" height="36" fill="#fbfcfe" stroke="#8b98b0"/>`);
  if (filled) parts.push(`<text x="46" y="${y + 42}" font-size="17" fill="#1c3f8f" font-family="${MONO}">01/12/2026</text>`);
  parts.push(t(W - 284, y + 10, "Customer signature / thumb impression", 14, "#3b4863", 'font-weight="600"'));
  parts.push(`<rect x="${W - 284}" y="${y + 18}" width="250" height="56" fill="#fbfcfe" stroke="#8b98b0"/>`);
  if (filled) parts.push(`<path d="M${W - 268} ${y + 58} c18 -26 30 10 46 -12 s22 18 40 -4 s16 8 30 0" stroke="#1c3f8f" stroke-width="2" fill="none"/>`);
  y += 96;
  parts.push(`<rect x="34" y="${y}" width="${W - 68}" height="44" fill="#eef2f8"/>`);
  parts.push(t(44, y + 18, "For bank use only — verified by: ____________   Date: ________", 12, "#64708a"));
  parts.push(t(44, y + 36, "Official SBI forms: sbi.bank.in → Customer Care → Forms. This page is a demo illustration.", 12, "#64708a"));
  y += 64;
  if (filled) parts.push(t(W / 2, 300, "SAMPLE — FICTIONAL DETAILS", 40, "#b3261e", `opacity="0.12" font-weight="800" text-anchor="middle" transform="rotate(-24 ${W / 2} 300)"`));
  const H = y;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join("").replace('height="H"', `height="${H}"`).replace('height="H2"', `height="${H - 24}"`)}</svg>`;
}

for (const [key, f] of Object.entries(FORMS)) {
  writeFileSync(`${out}${key}-blank.svg`, form(key, f, false));
  writeFileSync(`${out}${key}-filled.svg`, form(key, f, true));
}

/* ---------- branch floor map (sample illustration) ---------- */
function map() {
  const W = 760, H = 560;
  const box = (x, y, w, h, fill, title, sub, num) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="#33415f" stroke-width="1.5"/>${num ? `<circle cx="${x + 24}" cy="${y + 24}" r="15" fill="#13213c"/>${t(x + 24, y + 30, num, 16, "#fff", 'font-weight="800" text-anchor="middle"')}` : ""}${t(x + (num ? 46 : 14), y + 29, title, 15, "#13213c", 'font-weight="700"')}${t(x + 14, y + 52, sub, 12, "#3b4863")}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#f7f9fc"/>
<rect x="20" y="56" width="${W - 40}" height="${H - 110}" fill="#fff" stroke="#33415f" stroke-width="3"/>
${t(24, 36, "Lakeview Sample Branch — floor map", 20, "#13213c", 'font-weight="800"')}
${t(W - 24, 36, "SAMPLE ILLUSTRATION · not a real branch", 13, "#b3261e", 'font-weight="700" text-anchor="end"')}
${box(40, 76, 160, 70, "#e8f0fe", "Counter 1", "Account opening", "1")}
${box(212, 76, 160, 70, "#e6f4ea", "Counter 2", "KYC, address, mobile", "2")}
${box(384, 76, 160, 70, "#fef7e0", "Counter 3", "Passbook, cheque book", "3")}
${box(556, 76, 164, 70, "#f3e8fd", "Counter 4", "Debit card, ATM PIN", "4")}
${box(556, 190, 164, 74, "#fdecea", "Customer Service", "Manager · escalations")}
${box(40, 190, 170, 74, "#fff4e5", "Cash Counter", "Deposit / withdrawal")}
${box(250, 196, 260, 100, "#eef2f8", "Waiting area", "Sit here until your token is called")}
<g fill="#c9d3e3">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${270 + i * 38}" y="${262}" width="28" height="18" rx="4"/>`).join("")}</g>
${box(40, 320, 170, 74, "#eef7ee", "Form-filling desk", "Pens, sample forms")}
${box(470, 330, 250, 86, "#d2e3fc", "HELP DESK", "Start here · forms · tokens · directions")}
<circle cx="700" cy="350" r="8" fill="#1a73e8"/>
<rect x="300" y="${H - 58}" width="150" height="12" fill="#1e8e3e"/>
${t(375, H - 22, "ENTRANCE", 15, "#1e8e3e", 'font-weight="800" text-anchor="middle"')}
${t(560, H - 22, "Exit (beside entrance)", 13, "#1e8e3e", 'text-anchor="middle"')}
<g stroke="#1a73e8" stroke-width="3" stroke-dasharray="8 6" fill="none" marker-end="url(#a)">
<path d="M375 ${H - 64} L375 420 L465 390"/>
<path d="M375 420 L375 312"/>
<path d="M375 420 L215 357"/>
</g>
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1a73e8"/></marker></defs>
${t(390, 450, "Your route: Entrance → Help Desk → counter", 12, "#1a73e8", 'font-weight="700"')}
</svg>`;
}
writeFileSync(`${out}branch-map.svg`, map());

/* Signs for the two desks without a numbered board (sample illustrations). */
function sign(title, sub, color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
<rect width="640" height="480" fill="#eef2f8"/><rect y="330" width="640" height="150" fill="#d9dfe9"/>
<rect x="150" y="70" width="340" height="110" rx="12" fill="${color}"/>
${t(320, 128, title, 34, "#fff", 'font-weight="800" text-anchor="middle"')}
${t(320, 160, sub, 17, "#fff", 'text-anchor="middle"')}
<rect x="90" y="250" width="460" height="110" rx="6" fill="#8a6a4a"/><rect x="90" y="240" width="460" height="18" fill="#a5835f"/>
<circle cx="320" cy="215" r="24" fill="#5b6b86"/><rect x="290" y="236" width="60" height="20" rx="8" fill="#5b6b86"/>
${t(320, 455, "SAMPLE ILLUSTRATION", 14, "#64708a", 'font-weight="700" text-anchor="middle" letter-spacing="1"')}
</svg>`;
}
writeFileSync(`${out}cash.svg`, sign("CASH", "Deposit · Withdrawal", "#b06000"));
writeFileSync(`${out}customer-service.svg`, sign("CUSTOMER SERVICE", "Manager · Escalations", "#b3261e"));
console.log("sample forms and branch map written to", out);
