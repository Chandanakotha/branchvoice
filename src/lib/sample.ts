import type { BranchLocation, FileRef, Service, Snapshot } from "./types";
import { blankService, starterServices } from "./templates";

/**
 * The always-available sample scanner. It lives in code, separate from stored scanners, so it
 * can never be edited or deleted. The bank, branch, forms and photos are all fictional.
 */
export const SAMPLE_ID = "sample";

const asset = (file: string, name: string): FileRef => ({ id: `sample-${file}`, name, mime: "image/svg+xml", size: 0, url: `/sample/${file}.svg` });

const services: Service[] = starterServices(true, (key) => `sample-${key}`).map((s) => {
  if (s.key === "account_open") return { ...s, blankForm: asset("account-blank", "Blank account opening form (sample)"), filledForm: asset("account-filled", "Filled account opening form (sample)") };
  if (s.key === "kyc") return { ...s, blankForm: asset("kyc-blank", "Blank KYC form (sample)"), filledForm: asset("kyc-filled", "Filled KYC form (sample)") };
  if (s.key === "passbook_new") return { ...s, aliases: "lost passbook, damaged passbook, duplicate passbook, passbook lost, passbook poyindi, passbook kho gaya", blankForm: asset("passbook-blank", "Blank passbook request form (sample)"), filledForm: asset("passbook-filled", "Filled passbook request form (sample)") };
  if (s.key === "chequebook") return { ...s, blankForm: asset("cheque-blank", "Blank cheque book slip (sample)"), filledForm: asset("cheque-filled", "Filled cheque book slip (sample)") };
  if (s.key === "address_update") return { ...s, blankForm: asset("address-blank", "Blank address change form (sample)"), filledForm: asset("address-filled", "Filled address change form (sample)") };
  if (s.key === "mobile_update") return {
    ...s, blankForm: asset("mobile-blank", "Blank mobile number change form (sample)"), filledForm: asset("mobile-filled", "Filled mobile number change form (sample)"),
    faqs: [...s.faqs, { id: "sample-mobile_update_q0", q: "My old number is lost or not in use", a: "You can still change it at the branch. Bring your identity proof and passbook, tick that the old number is not available, and the staff will verify you in person." }],
  };
  if (s.key === "atm_card") return {
    ...s, name: "ATM/debit card services", aliases: "debit card, atm card, card lost, card blocked, card not received, replacement card, card damaged, card poyindi, card kho gaya, card block",
    blankForm: asset("card-blank", "Blank debit card form (sample)"), filledForm: asset("card-filled", "Filled debit card form (sample)"),
    faqs: [
      { id: "sample-atm_card_q0", q: "My card is lost or stolen", a: "Block it first, at once: call the bank's official customer care number printed on its website or passbook, or use the bank's official app. Then ask at Counter 4 for a replacement. Never share your PIN, CVV or OTP with anyone who calls you." },
      { id: "sample-atm_card_q1", q: "My card is blocked", a: "Go to Counter 4 with your identity proof and passbook. The staff will check why it was blocked and tell you how to re-issue or unblock it." },
      { id: "sample-atm_card_q2", q: "I did not receive my card", a: "Ask at Counter 4. The staff can check the card's status. Bring your identity proof and passbook." },
      { id: "sample-atm_card_q3", q: "My card is damaged", a: "Fill the card form, tick replacement, and give it at Counter 4 with your identity proof." },
    ],
  };
  return s;
});

/* ATM PIN help. Nothing is ever typed, said or collected here: the PIN is set only by the visitor, privately. */
services.push(blankService({
  id: "sample-atm_pin", name: "ATM PIN setup or forgotten PIN",
  aliases: "atm pin, pin, green pin, new pin, forgot pin, forgotten pin, pin generation, pin marchipoyanu, pin bhool gaya, pin generate, पिन, పిన్",
  mode: "no_form", documentsRequired: true,
  documents: [{ id: "sample-atm_pin-d0", name: "Your debit card", note: "" }, { id: "sample-atm_pin-d1", name: "Your registered mobile phone", note: "to receive the OTP privately" }],
  details: "A new or forgotten PIN is set by you alone, privately. Staff will never ask for it.",
  instructions: [
    "Ask at Counter 4 which PIN options this bank offers, such as at the ATM, by SMS or in the official app.",
    "Follow the steps on the ATM screen or the official app yourself.",
    "Type the OTP and your new PIN only on the ATM or the official app, never on paper or to a person.",
    "If your PIN is blocked after wrong tries, ask at Counter 4.",
  ],
  faqs: [
    { id: "sample-atm_pin_q0", q: "Can the staff set my PIN for me?", a: "No. Only you set your PIN, privately. Never tell your PIN or OTP to anyone, not even bank staff." },
  ],
}));

services.push(blankService({
  id: "sample-cash", name: "Cash deposit or withdrawal", aliases: "cash, deposit, withdraw, withdrawal, money, जमा, निकालने, నగదు, డబ్బు",
  mode: "no_form", documentsRequired: true,
  documents: [{ id: "sample-cash-d0", name: "Passbook or account number", note: "" }],
  instructions: ["Fill in a deposit or withdrawal slip.", "Take it to the cash counter with your passbook."],
}));

const loc = (l: Omit<BranchLocation, "serviceIds"> & { keys: string[] }): BranchLocation => {
  const { keys, ...rest } = l;
  return { ...rest, serviceIds: keys.map((k) => `sample-${k}`) };
};

export const SAMPLE_SNAPSHOT: Snapshot = {
  scannerId: SAMPLE_ID,
  demo: true,
  version: "sample-2",
  bank: { name: "Sample Bharat Bank", logo: asset("logo", "Sample bank logo"), notes: "" },
  branch: {
    name: "Lakeview Sample Branch", code: "DEMO-HYD-001", address: "1, Example Road, Sample Nagar", city: "Hyderabad",
    state: "Telangana", pin: "500000", contact: "", hours: "10:00 AM to 4:00 PM, Monday to Saturday (sample timings)",
  },
  requireBranchId: false,
  services,
  disabledServices: [],
  locations: [
    loc({ id: "sample-enquiry", name: "Help Desk", type: "enquiry", photo: asset("branch-map", "Branch floor map (sample illustration)"), description: "Start here. Tell us what you need: we explain the service, give you the form, help you fill it, give you a token and show you the way.", howToFind: "On your right, a few steps in from the main entrance, under the blue Help Desk sign.", functions: ["Finding the right service", "Forms and sample forms", "Tokens", "Help filling forms", "Directions", "General enquiries"], keys: ["other"], instructions: "If you are not sure what you need, just tell the staff here in your own words." }),
    loc({ id: "sample-c1", name: "Counter 1", type: "counter", photo: asset("counter-1", "Counter 1 (sample picture)"), description: "Account opening: new account forms and document submission.", howToFind: "Walk straight from the entrance past the waiting area to the back wall. It is the first counter on the left, under the number 1 board.", functions: ["New accounts", "Account forms", "Document checking"], keys: ["account_open"], instructions: "Give your filled form with the originals and photocopies. The staff check the originals, return them, and tell you when the account will be ready." }),
    loc({ id: "sample-c2", name: "Counter 2", type: "counter", photo: asset("counter-2", "Counter 2 (sample picture)"), description: "KYC and customer details: KYC, address and mobile number updates.", howToFind: "Back wall, second from the left, under the number 2 board.", functions: ["KYC / Re-KYC", "Address update", "Mobile number update"], keys: ["kyc", "address_update", "mobile_update"], instructions: "The staff verify your originals and give you an acknowledgement. Keep it until the update is confirmed." }),
    loc({ id: "sample-c3", name: "Counter 3", type: "counter", photo: asset("counter-3", "Counter 3 (sample picture)"), description: "Passbook and account services.", howToFind: "Back wall, third from the left, under the number 3 board.", functions: ["Passbook update", "New or duplicate passbook", "Cheque book"], keys: ["passbook_update", "passbook_new", "chequebook"], instructions: "" }),
    loc({ id: "sample-c4", name: "Counter 4", type: "counter", photo: asset("counter-4", "Counter 4 (sample picture)"), description: "Debit card services and safe PIN guidance.", howToFind: "Back wall, on the far right, under the number 4 board.", functions: ["New card", "Replacement card", "Lost or blocked card", "PIN guidance"], keys: ["atm_card", "atm_pin"], instructions: "Staff will never ask for your PIN, CVV or OTP." }),
    loc({ id: "sample-cash", name: "Cash Counter", type: "counter", photo: asset("cash", "Cash counter (sample illustration)"), description: "Cash deposits and withdrawals.", howToFind: "On the left wall, between Counter 1 and the form-filling desk.", functions: ["Cash deposits", "Cash withdrawals"], keys: ["cash"], instructions: "" }),
    loc({ id: "sample-manager", name: "Customer Service desk", type: "counter", photo: asset("customer-service", "Customer service desk (sample illustration)"), description: "Customer service and the branch manager, for problems that are not solved at a counter.", howToFind: "On the right wall, past the Help Desk and before Counter 4.", functions: ["Complaints", "Escalations", "Mobile banking problems"], keys: ["mobile_banking"], instructions: "" }),
    loc({ id: "sample-exit", name: "Exit", type: "exit", photo: asset("exit", "Exit door (sample picture)"), description: "The way out of the branch.", howToFind: "The glass door with the green Exit sign, beside the main entrance.", functions: [], keys: [], instructions: "" }),
  ],
};
