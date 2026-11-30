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
  return s;
});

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
  version: "sample-1",
  bank: { name: "Sample Bharat Bank", logo: asset("logo", "Sample bank logo"), notes: "" },
  branch: {
    name: "Lakeview Sample Branch", code: "DEMO-HYD-001", address: "1, Example Road, Sample Nagar", city: "Hyderabad",
    state: "Telangana", pin: "500000", contact: "", hours: "10:00 AM to 4:00 PM, Monday to Saturday (sample timings)",
  },
  requireBranchId: false,
  services,
  disabledServices: [],
  locations: [
    loc({ id: "sample-enquiry", name: "Enquiry Desk", type: "enquiry", photo: asset("enquiry", "Enquiry desk (sample picture)"), description: "Ask here for forms, tokens and general guidance.", howToFind: "The first desk on your right as you come in through the main door.", functions: ["Form supply", "General enquiries", "Token assistance", "Customer guidance"], keys: ["other"], instructions: "" }),
    loc({ id: "sample-c1", name: "Counter 1", type: "counter", photo: asset("counter-1", "Counter 1 (sample picture)"), description: "Cash deposits and withdrawals.", howToFind: "Straight ahead from the entrance, under the green number 1 board.", functions: ["Cash deposits", "Cash withdrawals"], keys: ["cash"], instructions: "" }),
    loc({ id: "sample-c2", name: "Counter 2", type: "counter", photo: asset("counter-2", "Counter 2 (sample picture)"), description: "KYC and passbook work.", howToFind: "Next to Counter 1, under the blue number 2 board.", functions: ["KYC updates", "Passbook updates"], keys: ["kyc", "passbook_update", "passbook_new"], instructions: "" }),
    loc({ id: "sample-c3", name: "Counter 3", type: "counter", photo: asset("counter-3", "Counter 3 (sample picture)"), description: "New accounts, cheque books and cards.", howToFind: "Next to Counter 2, under the orange number 3 board.", functions: ["Account opening", "Card services"], keys: ["account_open", "chequebook", "atm_card"], instructions: "" }),
    loc({ id: "sample-c4", name: "Counter 4", type: "counter", photo: asset("counter-4", "Counter 4 (sample picture)"), description: "Address, mobile number and mobile banking help.", howToFind: "The last counter on the left side, under the purple number 4 board.", functions: [], keys: ["address_update", "mobile_update", "mobile_banking"], instructions: "" }),
    loc({ id: "sample-exit", name: "Exit", type: "exit", photo: asset("exit", "Exit door (sample picture)"), description: "The way out of the branch.", howToFind: "The glass door with the green Exit sign, beside the main entrance.", functions: [], keys: [], instructions: "" }),
  ],
};
