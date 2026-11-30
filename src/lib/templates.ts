import type { BranchDetails, BranchLocation, LocationType, Service, ServiceKey, ServiceMode } from "./types";

/**
 * Starter content for new bank profiles. Everything here is an illustrative EXAMPLE —
 * it is not any bank's policy, it is created with `reviewed: false`, and the customer
 * experience labels it as unverified until the creator confirms it.
 */

let counter = 0;
export const newId = (prefix = "x") =>
  `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const BANK_SUGGESTIONS = ["SBI", "HDFC Bank", "ICICI Bank", "Axis Bank", "Bank of Baroda"];
export const BANK_TYPES = ["Public sector bank", "Private sector bank", "Cooperative bank", "Regional rural bank", "Small finance bank", "Other"];

type Field = [label: string, value: string, help: string];

interface Template {
  key: Exclude<ServiceKey, "custom">;
  name: string;
  mode: ServiceMode;
  formName?: string;
  documents?: string[];
  details?: string;
  instructions: string[];
  fields?: Field[];
  faqs?: [string, string][];
}

const NAME: Field = ["Name", "Ravi Kumar", "Write your full name as it appears on your identity proof."];
const ACCOUNT: Field = ["Account number", "XXXX XXXX 1234", "Copy your account number from your passbook."];
const DOB: Field = ["Date of birth", "12/05/1998", "Write the day, month and year."];
const MOBILE: Field = ["Mobile number", "9876543210", "Write the 10-digit mobile number you use."];
const ADDRESS: Field = ["Address", "12, Sample Street, Sample Nagar - 500000", "Write your current address with the PIN code."];
const SIGN: Field = ["Signature", "R. Kumar", "Sign the same way you sign for the bank."];

export const TEMPLATES: Template[] = [
  {
    key: "account_open", name: "New savings account opening", mode: "form", formName: "Savings Account Opening Form",
    documents: ["Identity proof (for example Aadhaar or another accepted ID)", "PAN card or the accepted alternative", "Passport-size photographs", "Any other document the bank asks for"],
    instructions: ["Collect the form from the enquiry section.", "Fill in your details exactly as they appear on your identity proof.", "Carry the original documents and copies.", "Submit the form at the assigned counter."],
    fields: [NAME, DOB, MOBILE, ADDRESS, ["Account type", "Savings", "Write or tick the type of account you want."], SIGN],
  },
  {
    key: "kyc", name: "KYC update", mode: "form", formName: "KYC Update Form",
    documents: ["Identity proof accepted by the bank", "Address proof, if your address has changed", "Passbook or account number"],
    details: "Tell the staff which details have changed, such as your address, mobile number or identity document.",
    instructions: ["Collect the form from the enquiry section.", "Fill in the details that need to be updated.", "Submit the form with your documents at the assigned counter."],
    fields: [NAME, ACCOUNT, DOB, MOBILE, ADDRESS, SIGN],
  },
  {
    key: "passbook_update", name: "Passbook update", mode: "no_form",
    documents: ["Your passbook"],
    instructions: ["Take your passbook to the assigned counter.", "Check the printed entries before you leave."],
  },
  {
    key: "passbook_new", name: "New passbook request", mode: "form", formName: "New Passbook Request Form",
    documents: ["Identity proof accepted by the bank", "Account number", "Old passbook, if you still have it"],
    instructions: ["Collect the form from the enquiry section.", "Fill in your account details.", "Submit the form at the assigned counter."],
    fields: [NAME, ACCOUNT, ["Reason", "Old passbook is full", "Write why you need a new passbook."], SIGN],
  },
  {
    key: "chequebook", name: "Cheque book request", mode: "form", formName: "Cheque Book Request Slip",
    documents: ["Passbook or account number"],
    instructions: ["Collect the request slip from the enquiry section.", "Fill in your account details.", "Submit the slip at the assigned counter."],
    fields: [NAME, ACCOUNT, ["Number of cheque leaves", "25", "Write how many cheque leaves you need."], SIGN],
  },
  {
    key: "atm_card", name: "New ATM/debit card request", mode: "form", formName: "Debit Card Application Form",
    documents: ["Identity proof accepted by the bank", "Passbook or account number"],
    instructions: ["Collect the form from the enquiry section.", "Fill in your account details.", "Submit the form at the assigned counter.", "Never share your card PIN or OTP with anyone."],
    fields: [NAME, ACCOUNT, MOBILE, ["Name to print on card", "RAVI KUMAR", "Write the name in capital letters."], SIGN],
  },
  {
    key: "mobile_banking", name: "Mobile banking issues", mode: "no_form",
    instructions: ["Keep your phone with you.", "Explain the problem to the staff at the assigned counter.", "Never share your password, PIN or OTP with anyone."],
    faqs: [
      ["I forgot my password", "Use the forgot password option in the bank's official app, or ask the staff for help."],
      ["The app is not opening", "Check your internet connection and update the app from the official app store."],
      ["I am not receiving OTP messages", "Check that your phone has network. Ask the staff to confirm your registered mobile number."],
    ],
  },
  {
    key: "address_update", name: "Address update", mode: "form", formName: "Address Change Request Form",
    documents: ["Proof of your new address accepted by the bank", "Identity proof accepted by the bank", "Passbook or account number"],
    instructions: ["Collect the form from the enquiry section.", "Write your new address exactly as it appears on the address proof.", "Submit the form with your documents at the assigned counter."],
    fields: [NAME, ACCOUNT, ["New address", "45, Example Colony, Sample City - 500000", "Write the new address with the PIN code."], MOBILE, SIGN],
  },
  {
    key: "mobile_update", name: "Update/change mobile number", mode: "form", formName: "Mobile Number Change Request Form",
    documents: ["Identity proof accepted by the bank", "Passbook or account number"],
    instructions: ["Visit the branch in person.", "Fill in the old and new mobile numbers.", "The staff will verify your identity before changing the number."],
    fields: [NAME, ACCOUNT, ["Old mobile number", "9000000000", "Write the number the bank has now."], ["New mobile number", "9876543210", "Write the new number carefully and check each digit."], SIGN],
  },
  {
    key: "other", name: "Other banking enquiry", mode: "info",
    instructions: ["Tell the staff at the enquiry section what you need."],
  },
];

export function blankService(partial: Partial<Service> = {}): Service {
  return {
    id: newId("svc"), key: "custom", name: "", aliases: "", mode: "no_form", documentsRequired: false, formName: "",
    blankForm: null, filledForm: null, sampleFields: [], documents: [], details: "", instructions: [], requirements: [],
    faqs: [], reviewed: false, ...partial,
  };
}

/** The ten standard services, with or without example content. */
export function starterServices(withExamples: boolean, id: (key: string) => string = () => newId("svc")): Service[] {
  return TEMPLATES.map((t) => {
    const sid = id(t.key);
    const base = blankService({ id: sid, key: t.key, name: t.name, mode: t.mode, documentsRequired: !!t.documents?.length });
    if (!withExamples) return base;
    return {
      ...base,
      formName: t.formName ?? "",
      documents: (t.documents ?? []).map((name, i) => ({ id: `${sid}_d${i}`, name, note: "" })),
      details: t.details ?? "",
      instructions: [...t.instructions],
      sampleFields: (t.fields ?? []).map(([label, value, help], i) => ({ id: `${sid}_f${i}`, label, value, help })),
      faqs: (t.faqs ?? []).map(([q, a], i) => ({ id: `${sid}_q${i}`, q, a })),
    };
  });
}

export const LOCATION_TYPES: { id: LocationType; label: string }[] = [
  { id: "enquiry", label: "Enquiry section" },
  { id: "counter", label: "Counter" },
  { id: "helpdesk", label: "Help desk" },
  { id: "manager", label: "Manager room" },
  { id: "exit", label: "Exit" },
  { id: "other", label: "Other area" },
];

const ENQUIRY_FUNCTIONS = ["Form supply", "General enquiries", "Fingerprint/biometric assistance", "Customer guidance", "Token assistance"];
const COUNTER_FUNCTIONS = ["Cash deposits", "Cash withdrawals", "Account opening", "KYC updates", "Passbook updates", "Card services"];

export const suggestedFunctions = (type: LocationType): string[] =>
  type === "enquiry" || type === "helpdesk" ? ENQUIRY_FUNCTIONS
    : type === "counter" ? COUNTER_FUNCTIONS
    : type === "manager" ? ["Complaints", "Approvals", "General enquiries"]
    : [];

export function blankLocation(name: string, type: LocationType): BranchLocation {
  return { id: newId("loc"), name, type, photo: null, description: "", howToFind: "", functions: [], serviceIds: [], instructions: "" };
}

export const defaultLocations = (): BranchLocation[] => [
  blankLocation("Enquiry section", "enquiry"),
  blankLocation("Counter 1", "counter"),
  blankLocation("Counter 2", "counter"),
  blankLocation("Counter 3", "counter"),
  blankLocation("Counter 4", "counter"),
  blankLocation("Exit", "exit"),
];

export const blankBranch = (): BranchDetails => ({
  name: "", code: "", address: "", city: "", state: "", pin: "", contact: "", hours: "",
});
