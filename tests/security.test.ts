/**
 * Privacy, publishing rules, Hindi wording, rate limits, upload checks and QR codes.
 * Run: npm test
 */
import assert from "node:assert/strict";
import path from "node:path";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { redact, REDACTED } from "../src/lib/redact";
import { initialState, step } from "../src/lib/engine";
import { renderAll, renderRef, M } from "../src/lib/messages";
import { buildSnapshot, findIssues, snapshotIssues } from "../src/lib/config";
import { SAMPLE_SNAPSHOT as SAMPLE } from "../src/lib/sample";
import { blankBranch, defaultLocations, starterServices } from "../src/lib/templates";
import { parseScannerQr } from "../src/lib/qr";
import { limit, resetLimits, clientIp } from "../src/server/ratelimit";
import { assertRoom, intact, sniff, uploadPath } from "../src/server/files";
import { cleanEmail } from "../src/server/auth";
import type { BankProfile, FileRef, ScannerRecord, SessionState, Snapshot } from "../src/lib/types";
import type { DB } from "../src/server/store";

let passed = 0;
const test = (name: string, fn: () => void | Promise<void>) => queue.push([name, fn]);
const queue: [string, () => void | Promise<void>][] = [];

/* ---------------- secrets ---------------- */

test("OTPs, PINs, passwords and CVVs are masked (English)", () => {
  const cases: [string, string[]][] = [
    ["My OTP is 123456", ["123456"]],
    ["otp 4821", ["4821"]],
    ["O.T.P. is 12 34 56", ["12 34 56"]],
    ["my one time password is 998877", ["998877"]],
    ["the verification code: 55-66-77", ["55-66-77"]],
    ["my ATM pin is 4321", ["4321"]],
    ["upi mpin 112233", ["112233"]],
    ["cvv 123", ["123"]],
    ["my otp is one two three four five six", ["one two three"]],
    ["pin double four five six", ["double four"]],
    ["my password is Hunter2!", ["Hunter2"]],
    ["password: swordfish", ["swordfish"]],
    ["netbanking password Abc@9911", ["Abc@9911"]],
    ["my card number is 4111 1111 1111 1111", ["4111"]],
    ["aadhaar 1234 5678 9012", ["5678"]],
    ["123456", ["123456"]],
  ];
  for (const [said, secrets] of cases) {
    const r = redact(said);
    assert.ok(r.redacted && r.text.includes(REDACTED), `not masked: ${said}`);
    for (const s of secrets) assert.ok(!r.text.includes(s), `${said} → ${r.text}`);
  }
  assert.equal(redact("My OTP is 123456").text, "My OTP is [REDACTED]");
});
test("Hindi and Telugu secrets are masked, including native digits and spoken numbers", () => {
  for (const said of ["मेरा ओटीपी १२३४५६ है", "मेरा OTP एक दो तीन चार है", "मेरा पासवर्ड abc123 है", "मेरा पिन ४३२१ है",
    "నా ఓటీపీ ౧౨౩౪౫౬", "నా OTP ఒకటి రెండు మూడు నాలుగు", "నా పిన్ 4321", "mera otp ek do teen char hai"]) {
    const r = redact(said);
    assert.ok(r.redacted, `not masked: ${said}`);
    assert.doesNotMatch(r.text, /123456|१२३४५६|౧౨౩౪౫౬|4321|४३२१|abc123|एक दो|ఒకటి రెండు|ek do/, r.text);
  }
});
test("ordinary requests are left alone", () => {
  for (const said of ["I forgot my password", "I want to reset my password", "my pin code is 500001", "I am not receiving OTP messages",
    "go to counter 2", "I need 25 cheque leaves", "open a savings account", "H Y D one zero four", "पिन कोड 500001", "10000 rupees deposit"]) {
    assert.deepEqual(redact(said), { text: said, redacted: false }, said);
  }
  assert.equal(redact("104", { expectingId: true }).redacted, false);
  assert.equal(redact("100200300400", { expectingId: true }).redacted, false);
  assert.equal(redact("otp 123456", { expectingId: true }).redacted, true);
});
test("the conversation keeps no raw secret and warns the visitor", () => {
  const s = step(SAMPLE, initialState(), { text: "English" }).state;
  for (const said of ["My OTP is 123456", "123456"]) {
    const r = step(SAMPLE, s, { text: said, alternatives: ["my otp is 123456"], via: "voice" });
    assert.equal(r.redacted, true);
    assert.equal(r.say[0].k, "privacy");
    assert.doesNotMatch(JSON.stringify(r), /123456/);
    assert.match(renderAll(r.say, { lang: "en", config: SAMPLE }), /^For your safety, I hid/);
  }
});

/* ---------------- publishing rules ---------------- */

const bank = (): BankProfile => ({ id: "b1", ownerId: "o", name: "Test Bank", logo: null, bankType: "", notes: "", services: starterServices(true, (k) => `s-${k}`).map((s) => ({ ...s, reviewed: true })), createdAt: "", updatedAt: "" });
const photo: FileRef = { id: "f1", name: "p.png", mime: "image/png", size: 1, url: "/api/files/f1" };
/** A scanner that satisfies every rule. */
function complete(): ScannerRecord {
  const locations = defaultLocations().slice(0, 2);
  Object.assign(locations[0], { description: "Help", howToFind: "By the door", photo });
  Object.assign(locations[1], { description: "All services", howToFind: "Straight ahead", photo, serviceIds: bank().services.map((s) => s.id) });
  return {
    id: "sc_1", ownerId: "o", bankId: "b1", ownerContact: { name: "Asha", email: "asha@example.com" },
    branch: { ...blankBranch(), name: "Main", code: "TB-1", address: "1 Road", city: "City", state: "State", pin: "500001" },
    requireBranchId: false, serviceOverrides: {}, extraServices: [], disabledServiceIds: [], locations, qrBaseUrl: "", published: null, publishedAt: null, createdAt: "", updatedAt: "",
  };
}
const errors = (s: ScannerRecord, b = bank()) => findIssues(b, s, []).filter((i) => i.level === "error");

test("a complete scanner passes, and the built-in sample is complete", () => {
  assert.deepEqual(errors(complete()), []);
  assert.deepEqual(snapshotIssues(buildSnapshot(bank(), complete(), "v")), []);
  assert.deepEqual(snapshotIssues(SAMPLE), []);
});
test("each missing requirement blocks publishing", () => {
  const cases: [string, (s: ScannerRecord, b: BankProfile) => void][] = [
    ["bank", (_s, b) => { b.name = ""; }],
    ["branch", (s) => { s.branch.name = ""; }],
    ["branch", (s) => { s.branch.address = ""; }],
    ["branch", (s) => { s.branch.pin = "12"; }],
    ["owner", (s) => { s.ownerContact.name = ""; }],
    ["owner", (s) => { s.ownerContact.email = "nobody"; }],
    ["services", (s, b) => { s.disabledServiceIds = b.services.map((x) => x.id); }],
    ["forms", (_s, b) => { b.services[0].formName = ""; }],
    ["forms", (_s, b) => { b.services[0].sampleFields = []; }],
    ["forms", (_s, b) => { b.services[0].sampleFields[0].value = ""; }],
    ["documents", (_s, b) => { b.services[0].documents = []; }],
    ["instructions", (_s, b) => { b.services[0].instructions = []; b.services[0].details = ""; }],
    ["review", (_s, b) => { b.services[0].reviewed = false; }],
    ["counters", (s) => { s.locations[1].serviceIds.shift(); }],
    ["sections", (s) => { s.locations[0].name = ""; }],
    ["sections", (s) => { s.locations[0].description = ""; }],
    ["instructions", (s) => { s.locations[1].howToFind = ""; }],
    ["photos", (s) => { s.locations[1].photo = null; }],
    ["qr", (s) => { s.qrBaseUrl = "javascript:alert(1)"; }],
  ];
  for (const [area, spoil] of cases) {
    const s = complete(), b = bank();
    spoil(s, b);
    assert.ok(errors(s, b).some((i) => i.area === area), `${area}: ${spoil}`);
  }
});
test("documents marked as not required are accepted; an exit cannot be the only counter", () => {
  const b = bank();
  b.services[0].documents = []; b.services[0].documentsRequired = false;
  assert.deepEqual(errors(complete(), b), []);
  const s = complete();
  s.locations[1].type = "exit";
  assert.ok(errors(s).some((i) => i.area === "counters"));
});
test("service-to-counter mapping reaches the visitor, and empty sections never do", () => {
  const s = complete();
  const extra = defaultLocations();
  s.locations.push(extra[3], extra[5]);
  const snap = buildSnapshot(bank(), s, "v");
  assert.equal(snap.locations.length, 2);
  const state: SessionState = { ...initialState(), lang: "en", stage: "need" };
  const r = step(snap, state, { text: "where do I update my KYC" });
  assert.match(renderAll(r.say, { lang: "en", config: snap }), /Go to Counter 1\. Straight ahead/);
});
test("an older, incomplete published copy is recognised as unfit to show", () => {
  const snap = buildSnapshot(bank(), complete(), "v");
  assert.ok(snapshotIssues({ ...snap, locations: [] }).length > 0);
});

/* ---------------- Hindi ---------------- */

test("Hindi uses 'खाता खोलने के लिए', never 'खाता खोलना के लिए'", () => {
  const c = { lang: "hi" as const, config: SAMPLE };
  const id = "sample-account_open";
  assert.match(renderRef({ k: "documents", p: { id } }, c), /नया बचत खाता खोलने के लिए लाइए/);
  assert.match(renderRef({ k: "location", p: { id } }, c), /खाता खोलने के लिए:/);
});
test("no Hindi sentence puts an unchanged name before a postposition", () => {
  const c = { lang: "hi" as const, config: SAMPLE };
  const bad = /(खोलना|बदलना|का अनुरोध|दिक्कतें) (के लिए|के बारे|के दस्तावेज़|की जानकारी|में|पर )|नया ATM\/डेबिट कार्ड (के|में|पर)/;
  for (const service of SAMPLE.services) {
    for (const key of Object.keys(M)) {
      const text = renderRef({ k: key, p: { id: service.id, i: 0, loc: "sample-c1", ids: service.id, name: service.name, spoken: "A", q: "", doc: "" } }, c);
      assert.doesNotMatch(text, bad, `${key} / ${service.name}: ${text}`);
    }
  }
});
test("a creator's own Hindi wording is never altered", () => {
  const config: Snapshot = { ...SAMPLE, services: [{ ...SAMPLE.services[0], name: "बीमा योजना" }] };
  assert.match(renderRef({ k: "documents", p: { id: config.services[0].id } }, { lang: "hi", config }), /बीमा योजना के लिए/);
});

/* ---------------- rate limits ---------------- */

test("rate limits refuse the extra request and recover after the window", () => {
  resetLimits();
  const rules = [{ key: "a", limit: 3, windowMs: 1000 }];
  for (let i = 0; i < 3; i++) limit(rules, "slow down", 10_000 + i);
  assert.throws(() => limit(rules, "slow down", 10_100), (e: { status: number; headers: Record<string, string> }) => e.status === 429 && Number(e.headers["Retry-After"]) >= 1);
  assert.doesNotThrow(() => limit(rules, "slow down", 11_050));
});
test("a new session cannot get round a shared limit, and a refused request is not counted", () => {
  resetLimits();
  const call = (session: string) => limit([{ key: `s:${session}`, limit: 2, windowMs: 1000 }, { key: "ip", limit: 3, windowMs: 1000 }], "x", 5000);
  call("1"); call("1");
  assert.throws(() => call("1"));
  call("2");
  assert.throws(() => call("3"));
});
test("the caller address ignores forwarded headers unless a proxy is trusted", () => {
  const req = new Request("http://x", { headers: { "x-forwarded-for": "9.9.9.9, 1.2.3.4", "x-bv-client-ip": "10.0.0.5" } });
  delete process.env.TRUST_PROXY;
  assert.equal(clientIp(req), "10.0.0.5");
  process.env.TRUST_PROXY = "1";
  assert.equal(clientIp(req), "1.2.3.4");
  delete process.env.TRUST_PROXY;
});

/* ---------------- uploads, accounts, QR ---------------- */

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
test("disguised, truncated and active files are refused", () => {
  assert.equal(sniff(png), "image/png");
  assert.ok(intact(png, "image/png"));
  assert.ok(!intact(png.subarray(0, 30), "image/png"));
  assert.equal(sniff(Buffer.from("<svg onload=alert(1)>")), null);
  assert.ok(intact(Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF\n"), "application/pdf"));
  assert.ok(!intact(Buffer.from("%PDF-1.4 x"), "application/pdf"));
  assert.ok(!intact(Buffer.from("%PDF-1.4\n<</S /JavaScript /JS (app.alert(1))>>\n%%EOF"), "application/pdf"));
});
test("file paths cannot leave the uploads folder", () => {
  assert.ok(uploadPath({ path: "uploads/b/s/x.png" }).includes(`uploads${path.sep}b`));
  for (const bad of ["../db.json", "uploads/../db.json", "uploads/../../x", "/etc/passwd", "C:\\Windows\\win.ini"]) assert.throws(() => uploadPath({ path: bad }), bad);
});
test("the storage quota counts all of one owner's files, across scanners", () => {
  process.env.UPLOAD_QUOTA_MB = "1";
  const file = (ownerId: string, size: number, scannerId: string) => ({ ownerId, size, scannerId });
  const db = { files: [file("me", 600_000, "a"), file("me", 400_000, "b"), file("other", 900_000, "c")] } as unknown as DB;
  assert.throws(() => assertRoom(db, "me", 100_000), /Storage limit/);
  assert.doesNotThrow(() => assertRoom(db, "me", 40_000));
  db.files.pop(); db.files.pop();
  assert.doesNotThrow(() => assertRoom(db, "me", 400_000), "deleted files free their space");
  delete process.env.UPLOAD_QUOTA_MB;
});
test("an email can never look like a demo workspace", () => {
  for (const bad of ["demo:abc@x.com", "demo:abc", "a@b", ""]) assert.throws(() => cleanEmail(bad), bad);
  assert.equal(cleanEmail(" Owner@Example.COM "), "owner@example.com");
});
test("the generated QR code decodes to exactly this scanner", () => {
  const url = "https://help.example.com/s/sc_0123456789abcdef";
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const scale = 6, quiet = 4, size = (modules.size + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const mx = Math.floor(x / scale) - quiet, my = Math.floor(y / scale) - quiet;
    if (mx >= 0 && my >= 0 && mx < modules.size && my < modules.size && modules.get(my, mx)) pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
  }
  const decoded = jsQR(pixels, size, size)?.data;
  assert.equal(decoded, url);
  assert.equal(parseScannerQr(decoded!)?.id, "sc_0123456789abcdef");
});

(async () => {
  console.log("Privacy, publishing, language and limits");
  for (const [name, fn] of queue) {
    try { await fn(); passed++; console.log(`  ✓ ${name}`); }
    catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
  }
  console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
})();
