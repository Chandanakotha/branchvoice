/**
 * Conversation-engine and configuration tests. Run: npm test
 * They exercise the same code path the customer screen uses for voice, typed text and buttons.
 */
import assert from "node:assert/strict";
import { initialState, locationsFor, progressOf, reconcile, step, stepsFor } from "../src/lib/engine";
import { renderAll } from "../src/lib/messages";
import { codeMatches, detectInfo, globalCommand, matchLocation, matchServices, spokenCode } from "../src/lib/nlu";
import { buildSnapshot, effectiveServices, findIssues, scannerStatus } from "../src/lib/config";
import { SAMPLE_SNAPSHOT as SAMPLE } from "../src/lib/sample";
import { blankBranch, blankService, defaultLocations, starterServices } from "../src/lib/templates";
import { parseScannerQr } from "../src/lib/qr";
import type { BankProfile, EngineInput, ScannerRecord, SessionState, Snapshot } from "../src/lib/types";

let passed = 0;
const test = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
};

function run(inputs: (string | EngineInput)[], start = initialState(), config: Snapshot = SAMPLE) {
  let s: SessionState = start;
  let last = "";
  let res = step(config, s, { action: "noop" });
  for (const i of inputs) {
    res = step(config, s, typeof i === "string" ? { text: i, via: "text" } : i);
    s = res.state;
    last = renderAll(res.say, { lang: s.lang ?? "en", config });
  }
  return { s, last, res };
}
const atNeed = (lang = "English", config: Snapshot = SAMPLE) => run([lang], initialState(), config).s;
const ids = (t: string, config: Snapshot = SAMPLE) => matchServices(config, t).ids.map((i) => config.services.find((s) => s.id === i)!.key);

console.log("Language and welcome");
test("welcome names this bank and branch", () => {
  assert.match(renderAll(initialState().lastSay, { lang: "en", config: SAMPLE }), /Welcome to Sample Bharat Bank, Lakeview Sample Branch\. Just tell me what you need/);
  assert.equal(initialState().stage, "need", "no language step");
});
test("spoken language selection, then asks what work is needed", () => {
  const { s, last } = run(["తెలుగు"]);
  assert.equal(s.lang, "te"); assert.equal(s.stage, "need"); assert.match(last, /బ్యాంకు పని/);
});
test("unclear speech asks to hear it again", () => {
  assert.match(run(["banana"]).last, /didn't catch that/);
});

console.log("Understanding requests");
test("each standard service is recognised in English", () => {
  const cases: [string, string][] = [
    ["I want to open a savings account", "account_open"], ["I need to update my KYC", "kyc"], ["please print my passbook entries", "passbook_update"],
    ["I lost my passbook and need a new one", "passbook_new"], ["I want a cheque book", "chequebook"], ["I need a new ATM card", "atm_card"],
    ["my mobile banking app is not working", "mobile_banking"], ["I want to change my address", "address_update"], ["I want to update my mobile number", "mobile_update"],
  ];
  for (const [say, key] of cases) assert.deepEqual(ids(say), [key], say);
});
test("Hindi, Telugu and mixed speech", () => {
  assert.deepEqual(ids("mujhe savings account kholna hai"), ["account_open"]);
  assert.deepEqual(ids("मुझे KYC अपडेट करना है"), ["kyc"]);
  assert.deepEqual(ids("నాకు కొత్త చెక్ బుక్ కావాలి"), ["chequebook"]);
  assert.deepEqual(ids("చిరునామా మార్చాలి"), ["address_update"]);
  assert.deepEqual(ids("पैसे जमा करने हैं"), ["custom"]);
});
test("ambiguous request asks which one", () => {
  const { s, last } = run(["passbook"], atNeed());
  assert.equal(s.detour?.kind, "choose"); assert.match(last, /Passbook update or New passbook request/);
  assert.equal(run(["the new one"], s).s.serviceId, "sample-passbook_new");
});
test("custom and renamed services match by name and extra words", () => {
  const config: Snapshot = { ...SAMPLE, services: [...SAMPLE.services, blankService({ id: "locker", name: "Locker request", aliases: "safe deposit, लॉकर" })] };
  assert.deepEqual(matchServices(config, "I want a locker").ids, ["locker"]);
  assert.deepEqual(matchServices(config, "about safe deposit please").ids, ["locker"]);
  assert.deepEqual(matchServices(config, "मुझे लॉकर चाहिए").ids, ["locker"]);
});

console.log("Guided journey");
test("full flow: procedure → documents → form → every field → counter → summary", () => {
  let { s, last } = run(["I want to open a savings account"], atNeed());
  assert.equal(s.step, "overview"); assert.match(last, /Collect the form from the enquiry section/);
  ({ s, last } = run(["next"], s)); assert.equal(s.step, "documents"); assert.match(last, /PAN card or the accepted alternative/); assert.match(last, /not been verified/);
  ({ s } = run([{ action: "doc:sample-account_open_d0" }], s)); assert.equal(s.docsChecked.length, 1);
  ({ s, last } = run(["next"], s)); assert.equal(s.step, "form"); assert.match(last, /Savings Account Opening Form/);
  ({ s, last } = run(["next"], s)); assert.equal(s.step, "fields"); assert.match(last, /Field 1 of 6: Name.*Ravi Kumar.*made up/);
  for (let i = 1; i < 6; i++) ({ s, last } = run(["next"], s));
  assert.match(last, /Field 6 of 6/);
  ({ s, last } = run(["back"], s)); assert.match(last, /Field 5 of 6/);
  ({ s, last } = run(["next", "next"], s)); assert.equal(s.step, "location"); assert.match(last, /Go to Counter 1\. Walk straight from the entrance/); assert.match(last, /photo is on your screen/);
  ({ s, last } = run(["next"], s)); assert.equal(s.step, "complete"); assert.equal(progressOf(SAMPLE, s).index, progressOf(SAMPLE, s).steps.length - 1);
});
test("steps follow the configuration (no form, info only)", () => {
  const by = (k: string) => stepsFor(SAMPLE.services.find((s) => s.key === k)!);
  assert.deepEqual(by("passbook_update"), ["overview", "documents", "location", "complete"]);
  assert.deepEqual(by("other"), ["overview", "location", "complete"]);
  assert.deepEqual(by("mobile_banking"), ["overview", "location", "complete"]);
});
test("'Where do I update my KYC?' shows the assigned counter", () => {
  const { s, last } = run(["Where do I update my KYC?"], atNeed());
  assert.equal(s.serviceId, "sample-kyc"); assert.equal(s.step, "location"); assert.match(last, /Go to Counter 2.*under the number 2 board/);
});
test("the answer follows the saved mapping, not a built-in one", () => {
  const moved: Snapshot = { ...SAMPLE, locations: SAMPLE.locations.map((l) => ({ ...l, name: l.id === "sample-c4" ? "KYC Window" : l.name, howToFind: l.id === "sample-c4" ? "Behind the stairs." : l.howToFind, serviceIds: l.id === "sample-c4" ? ["sample-kyc"] : l.serviceIds.filter((i) => i !== "sample-kyc") })) };
  const { last } = run(["Where do I update my KYC?"], atNeed("English", moved), moved);
  assert.match(last, /Go to KYC Window\. Behind the stairs/); assert.doesNotMatch(last, /Counter 2/);
});
test("side question keeps the visitor's place", () => {
  let { s } = run(["open savings account", "next", "next", "next", "next"], atNeed());
  const place = { step: s.step, field: s.fieldIndex };
  let last: string;
  ({ s, last } = run(["where is counter 1"], s));
  assert.match(last, /Go to Counter 1/); assert.equal(s.detour?.kind, "answer");
  ({ s, last } = run(["continue"], s));
  assert.equal(s.detour, null); assert.deepEqual({ step: s.step, field: s.fieldIndex }, place); assert.match(last, /Field 2 of 6/);
});
test("asking about another service mid-way does not lose progress without consent", () => {
  const base = run(["open savings account", "next"], atNeed()).s;
  const ask = run(["I also need a cheque book"], base);
  assert.equal(ask.s.serviceId, "sample-account_open"); assert.match(ask.last, /switch to Cheque book request/);
  assert.equal(run(["no"], ask.s).s.step, "documents");
  assert.equal(run(["yes"], ask.s).s.serviceId, "sample-chequebook");
  const where = run(["where do I update KYC"], base);
  assert.equal(where.s.serviceId, "sample-account_open"); assert.match(where.last, /Counter 2/);
});
test("jumping straight to documents or the form", () => {
  const base = run(["KYC update"], atNeed()).s;
  assert.equal(run(["show me the form"], base).s.step, "form");
  assert.equal(run(["what documents do I need"], base).s.step, "documents");
  assert.equal(run(["how do I fill it"], base).s.step, "fields");
});
test("configured questions are answered in the branch's words", () => {
  assert.match(run(["I forgot my password"], atNeed()).last, /forgot password option in the bank's official app/);
});
test("document question uses only configured information", () => {
  const s = run(["open savings account", "next"], atNeed()).s;
  assert.match(run(["I don't have a PAN card"], s).last, /This service asks for: PAN card or the accepted alternative.*Help Desk/);
});

console.log("Honesty about missing information");
test("unconfigured counter, hours, form and unknown questions send the visitor to staff", () => {
  assert.match(run(["where is counter 9"], atNeed()).last, /don't have Counter 9 listed.*Help Desk/);
  const bare: Snapshot = { ...SAMPLE, branch: { ...SAMPLE.branch, hours: "" } };
  assert.match(run(["what time do you close"], atNeed("English", bare), bare).last, /don't have the working hours/);
  const empty: Snapshot = { ...SAMPLE, services: [blankService({ id: "x", name: "Locker request", mode: "form", documentsRequired: true })], locations: [] };
  const { s, last } = run(["locker"], atNeed("English", empty), empty);
  assert.match(last, /don't have the steps/);
  const docs = run(["next"], s, empty); assert.match(docs.last, /don't have the document list/);
  const form = run(["next"], docs.s, empty); assert.match(form.last, /don't have the name of the form/); assert.match(form.last, /No sample/);
  assert.match(run(["next"], form.s, empty).last, /don't have a counter listed/);
  const odd = run(["can my grandson come along with me tomorrow"], atNeed());
  assert.ok(odd.res.unknown); assert.match(odd.last, /don't have that information/);
});
test("a place the branch hasn't described is never answered with the current counter", () => {
  const mid = run(["KYC update"], atNeed()).s;
  for (const q of ["where is the ATM", "where is the washroom", "where is drinking water", "where is the manager", "पानी कहाँ है"]) {
    const r = run([q], mid);
    assert.match(r.last, /don't have|नहीं/, q); assert.doesNotMatch(r.last, /Counter 2/, q); assert.equal(r.s.step, "overview", q);
  }
  for (const q of ["where do I go", "which counter", "where do I submit the form", "मुझे कहाँ जाना है"]) assert.equal(run([q], mid).s.step, "location", q);
});
test("section tasks answer 'where do I get…'", () => {
  assert.match(run(["where do I get a token"], atNeed()).last, /Go to Help Desk/);
  assert.match(run(["where can I get forms"], run(["KYC update"], atNeed()).s).last, /Go to Help Desk/);
});
test("small talk and missing documents", () => {
  assert.match(run(["thank you"], atNeed()).last, /Thanks for coming in/);
  assert.match(run(["help"], atNeed()).last, /I can explain the documents/);
  const mid = run(["KYC update"], atNeed()).s;
  assert.match(run(["I don't have my passbook"], mid).last, /This service asks for: Passbook or account number/);
  assert.equal(run(["can I bring my son"], mid).s.step, "overview");
});
test("a switched-off service is reported as not configured", () => {
  const off: Snapshot = { ...SAMPLE, services: SAMPLE.services.filter((s) => s.key !== "chequebook"), disabledServices: [{ key: "chequebook", name: "Cheque book request", aliases: "" }] };
  assert.match(run(["I want a cheque book"], atNeed("English", off), off).last, /don't have information about Cheque book request/);
});
test("safety advice for OTP and PIN", () => {
  assert.equal(detectInfo("someone is asking my OTP"), "safety");
  assert.notEqual(detectInfo("what is the branch pin code"), "safety");
});

console.log("Conversation behaviour");
test("language switch mid-journey keeps progress", () => {
  const s = run(["open savings account", "next"], atNeed()).s;
  const r = run(["Hindi mein bolo"], s);
  assert.equal(r.s.lang, "hi"); assert.equal(r.s.step, "documents"); assert.match(r.last, /के लिए लाइए.*पैन कार्ड/);
});
test("repeat, simplify, back and staff help", () => {
  const base = run(["open savings account", "next"], atNeed()).s;
  assert.deepEqual(step(SAMPLE, base, { text: "please repeat", via: "voice" }).say, base.lastSay);
  assert.ok(run(["I don't understand"], base).res.effects?.includes("slow"));
  assert.equal(run(["go back"], base).s.step, "overview");
  const help = run(["I want to talk to staff"], base);
  assert.equal(help.s.detour?.kind, "human"); assert.match(help.last, /Help Desk/);
  assert.equal(run(["continue"], help.s).s.step, "documents");
});
test("restart asks for confirmation first", () => {
  const ask = run(["start over"], run(["KYC update"], atNeed()).s);
  assert.ok(ask.s.pendingRestart);
  assert.equal(run(["no"], ask.s).s.stage, "service");
  assert.deepEqual([run(["yes"], ask.s).s.stage, run(["yes"], ask.s).s.lang], ["need", null]);
});
test("mobile banking password reset is not treated as restart", () => {
  assert.equal(globalCommand("how do I reset my password"), null);
});
test("Telugu flow and counter question", () => {
  const { s, last } = run(["తెలుగు", "KYC ఎక్కడ చేయాలి"]);
  assert.equal(s.step, "location"); assert.match(last, /కౌంటర్ 2 కి వెళ్ళండి/);
});
test("counter numbers are matched exactly", () => {
  const config: Snapshot = { ...SAMPLE, locations: [{ ...SAMPLE.locations[1], id: "ten", name: "Counter 10" }, SAMPLE.locations[1]] };
  const hit = matchLocation(config, "where is counter one");
  assert.ok(hit && "location" in hit); assert.equal((hit as { location: { name: string } }).location.name, "Counter 1");
});
test("reload after the configuration changed drops stale places", () => {
  const s = run(["KYC update", "next"], atNeed()).s;
  assert.equal(reconcile({ ...SAMPLE, services: [] }, s).stage, "need");
});

console.log("Branch ID");
const strict: Snapshot = { ...SAMPLE, requireBranchId: true, branch: { ...SAMPLE.branch, code: "SBI-LBN-001" } };
test("spoken IDs of any format", () => {
  assert.ok(codeMatches(spokenCode("S B I L B N zero zero one"), "SBI-LBN-001"));
  assert.ok(codeMatches(spokenCode("sbi lbn double zero one"), "SBI-LBN-001"));
  assert.ok(codeMatches(spokenCode("एस बी आई एल बी एन शून्य शून्य एक"), "SBI-LBN-001"));
});
test("ID is confirmed before use; a wrong ID is rejected", () => {
  let r = run(["English", "SBI LBN 001"], initialState(strict), strict);
  assert.equal(r.s.stage, "branchConfirm");
  assert.equal(run([{ text: "yes", via: "voice", confidence: 0.2 }], r.s, strict).s.stage, "branchConfirm");
  assert.equal(run(["yes"], r.s, strict).s.stage, "need");
  r = run(["English", "HDF 999 222", "yes"], initialState(strict), strict);
  assert.equal(r.s.stage, "branchId"); assert.match(r.last, /does not match/);
});

console.log("Configuration");
const bank: BankProfile = { id: "b1", ownerId: "a@example.com", name: "Test Bank", logo: null, bankType: "", notes: "", services: starterServices(true, (k) => `s-${k}`), createdAt: "", updatedAt: "" };
const record = (id: string, code: string): ScannerRecord => ({
  id, ownerId: "a@example.com", bankId: "b1", branch: { ...blankBranch(), name: "Main", code, address: "1 Road", city: "City", state: "State", pin: "500001" },
  ownerContact: { name: "Asha", email: "a@example.com" }, requireBranchId: false, serviceOverrides: {}, extraServices: [], disabledServiceIds: [], locations: defaultLocations(), qrBaseUrl: "", published: null, publishedAt: null, createdAt: "", updatedAt: "",
});
test("branch override changes only that branch", () => {
  const a = record("a", "TB-1"), b = record("b", "TB-2");
  a.serviceOverrides["s-kyc"] = { ...bank.services.find((s) => s.id === "s-kyc")!, formName: "Branch A KYC Form" };
  const name = (r: ScannerRecord) => buildSnapshot(bank, r, "1").services.find((s) => s.id === "s-kyc")!.formName;
  assert.equal(name(a), "Branch A KYC Form"); assert.equal(name(b), "KYC Update Form");
  assert.equal(effectiveServices(bank, a).find((e) => e.service.id === "s-kyc")!.source, "override");
});
test("disabled services and half-typed rows never reach visitors", () => {
  const a = record("a", "TB-1");
  a.disabledServiceIds = ["s-chequebook"]; a.locations[1].serviceIds = ["s-chequebook", "s-kyc"];
  a.extraServices = [blankService({ id: "n", name: "Locker", documentsRequired: true, documents: [{ id: "d", name: " ", note: "" }], instructions: ["", "Ask."] })];
  const snap = buildSnapshot(bank, a, "1");
  assert.ok(!snap.services.some((s) => s.id === "s-chequebook"));
  assert.equal(snap.locations.length, 1, "empty sections are hidden");
  assert.deepEqual(snap.locations[0].serviceIds, ["s-kyc"]);
  const locker = snap.services.find((s) => s.id === "n")!;
  assert.deepEqual([locker.documents.length, locker.instructions], [0, ["Ask."]]);
  assert.ok(!("ownerId" in snap));
});
test("Branch ID must be unique within a bank, ignoring punctuation and case", () => {
  const a = record("a", "TB-001"), b = record("b", "tb 001");
  assert.ok(findIssues(bank, b, [a]).some((i) => i.level === "error" && i.field === "code"));
  assert.ok(!findIssues(bank, record("c", "TB-002"), [a]).some((i) => i.field === "code"));
});
test("status: draft, active, then unpublished changes", () => {
  const a = record("a", "TB-1");
  assert.equal(scannerStatus(bank, a), "draft");
  a.published = buildSnapshot(bank, a, "v1");
  assert.equal(scannerStatus(bank, a), "active");
  a.branch.hours = "9 to 5";
  assert.equal(scannerStatus(bank, a), "changes");
});
test("QR payloads", () => {
  assert.equal(parseScannerQr("http://192.168.1.5:3000/s/sc_abc123")?.id, "sc_abc123");
  assert.equal(parseScannerQr("https://example.com/other"), null);
  assert.equal(parseScannerQr("javascript:alert(1)//s/x"), null);
});

console.log("Sample branch: Help Desk, seven services and counters");
test("'I don't know which service I need' gets Help Desk guidance, not 'no information'", () => {
  for (const t of ["I don't know which service I need", "naaku em kavalo teliyadu", "mujhe pata nahi"]) {
    const r = run([t]).res;
    assert.ok(r.say.some((x) => x.k === "help_desk"), t);
  }
});
test("each sample service reaches its own counter", () => {
  const where: [string, string, string][] = [
    ["I want to open a new account", "sample-account_open", "Counter 1"],
    ["I need to do KYC", "sample-kyc", "Counter 2"],
    ["I want to change my address", "sample-address_update", "Counter 2"],
    ["I want to change my mobile number", "sample-mobile_update", "Counter 2"],
    ["passbook update", "sample-passbook_update", "Counter 3"],
    ["my passbook is damaged", "sample-passbook_new", "Counter 3"],
    ["I want a new debit card", "sample-atm_card", "Counter 4"],
    ["I forgot my ATM PIN", "sample-atm_pin", "Counter 4"],
  ];
  for (const [said, id, counter] of where) {
    const s = run([said]).s;
    assert.equal(s.serviceId, id, said);
    assert.deepEqual(locationsFor(SAMPLE, id).map((l) => l.name), [counter], said);
  }
});
test("every sample form service has a blank and a filled form", () => {
  for (const s of SAMPLE.services.filter((x) => x.mode === "form")) assert.ok(s.blankForm && s.filledForm, s.name);
});
test("the PIN service never asks for a PIN, and lost-card advice says to block first", () => {
  const pin = SAMPLE.services.find((s) => s.id === "sample-atm_pin")!;
  assert.ok(!pin.sampleFields.length && pin.instructions.some((i) => /never/i.test(i)));
  assert.match(run(["my debit card is lost"]).last, /Block it first/);
});
test("mixed-language requests route correctly", () => {
  assert.equal(run(["Naaku bank account open cheyyali"]).s.serviceId, "sample-account_open");
  assert.equal(run(["Mujhe naya account kholna hai"]).s.serviceId, "sample-account_open");
  assert.equal(run(["Address change cheyyali, em documents kavali?"]).s.serviceId, "sample-address_update");
  assert.equal(run(["Passbook update ekkada cheyinchali?"]).s.step, "location");
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
