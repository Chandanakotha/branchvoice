export type Lang = "en" | "te" | "hi";

export const LANGS: { id: Lang; native: string; english: string; speech: string }[] = [
  { id: "en", native: "English", english: "English", speech: "en-IN" },
  { id: "te", native: "తెలుగు", english: "Telugu", speech: "te-IN" },
  { id: "hi", native: "हिन्दी", english: "Hindi", speech: "hi-IN" },
];

export const speechLang = (l: Lang | null) => LANGS.find((x) => x.id === (l ?? "en"))!.speech;

/* ================= configuration data model ================= */

/** A stored file. `url` is where the browser loads it from. */
export interface FileRef {
  id: string;
  name: string;
  mime: string;
  size: number;
  url: string;
}

export type ServiceKey =
  | "account_open" | "kyc" | "passbook_update" | "passbook_new" | "chequebook"
  | "atm_card" | "mobile_banking" | "address_update" | "mobile_update" | "other" | "custom";

/** form = a form is filled; no_form = a task without a form; info = information / help only. */
export type ServiceMode = "form" | "no_form" | "info";

export interface DocItem { id: string; name: string; note: string }
export interface SampleField { id: string; label: string; value: string; help: string }
export interface QA { id: string; q: string; a: string }

export interface Service {
  id: string;
  key: ServiceKey;
  name: string;
  /** Comma-separated extra words customers might say for this service. */
  aliases: string;
  mode: ServiceMode;
  documentsRequired: boolean;
  formName: string;
  blankForm: FileRef | null;
  filledForm: FileRef | null;
  sampleFields: SampleField[];
  documents: DocItem[];
  /** Which details the customer needs to give or update. */
  details: string;
  instructions: string[];
  requirements: string[];
  faqs: QA[];
  /** The creator has confirmed this content with their branch. Unreviewed content is labelled to customers. */
  reviewed: boolean;
}

export type LocationType = "enquiry" | "counter" | "helpdesk" | "manager" | "exit" | "other";

export interface BranchLocation {
  id: string;
  name: string;
  type: LocationType;
  photo: FileRef | null;
  description: string;
  howToFind: string;
  functions: string[];
  serviceIds: string[];
  instructions: string;
}

export interface BranchDetails {
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  contact: string;
  hours: string;
}

export interface OwnerContact { name: string; email: string }

export interface BankProfile {
  id: string;
  ownerId: string;
  name: string;
  logo: FileRef | null;
  bankType: string;
  notes: string;
  services: Service[];
  createdAt: string;
  updatedAt: string;
}

export interface ScannerRecord {
  id: string;
  ownerId: string;
  bankId: string;
  /** Who to contact about this scanner. Typed by the creator; it grants no access. */
  ownerContact: OwnerContact;
  branch: BranchDetails;
  /** Ask the visitor to say the Branch ID before helping. */
  requireBranchId: boolean;
  /** Branch-level replacements of bank services, keyed by bank service id. */
  serviceOverrides: Record<string, Service>;
  /** Services that exist only at this branch. */
  extraServices: Service[];
  disabledServiceIds: string[];
  locations: BranchLocation[];
  /** Web address the QR points to. Empty = chosen automatically. */
  qrBaseUrl: string;
  /** The configuration customers currently see. Null until the scanner is created. */
  published: Snapshot | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Everything the customer experience needs for exactly one scanner. Contains no owner details. */
export interface Snapshot {
  scannerId: string;
  demo: boolean;
  version: string;
  bank: { name: string; logo: FileRef | null; notes: string };
  branch: BranchDetails;
  requireBranchId: boolean;
  services: Service[];
  /** Services the branch switched off, so the assistant can say they are not configured. */
  disabledServices: { key: ServiceKey; name: string; aliases: string }[];
  locations: BranchLocation[];
}

export type ServiceSource = "bank" | "override" | "branch";

export interface Issue {
  level: "error" | "warning";
  step: WizardStep;
  message: string;
  serviceId?: string;
  field?: keyof BranchDetails;
  /** Which line of the review checklist this belongs to. */
  area: IssueArea;
}

export type IssueArea = "bank" | "branch" | "owner" | "services" | "forms" | "documents" | "instructions" | "review" | "counters" | "sections" | "photos" | "files" | "qr";

export type WizardStep = "bank" | "branch" | "services" | "forms" | "locations" | "review";

export type ScannerStatus = "draft" | "active" | "changes";

export interface ScannerSummary {
  id: string;
  bankName: string;
  bankLogo: FileRef | null;
  branchName: string;
  branchCode: string;
  city: string;
  status: ScannerStatus;
  qrBaseUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface BankSummary {
  id: string;
  name: string;
  logo: FileRef | null;
  bankType: string;
  serviceCount: number;
  formCount: number;
  scannerCount: number;
}

/* ================= conversation ================= */

export type Stage = "branchId" | "branchConfirm" | "need" | "service";
export type StepKind = "overview" | "documents" | "form" | "fields" | "location" | "complete";

/** A short side trip. The visitor returns to where they were with "continue". */
export type Detour =
  | null
  | { kind: "human" }
  | { kind: "language" }
  | { kind: "answer"; locationId: string | null }
  | { kind: "switch"; serviceId: string; step: StepKind }
  | { kind: "choose"; serviceIds: string[]; step: StepKind };

/** A reference to a localized message. Rendered at display time so it can be re-rendered in another language. */
export interface Ref {
  k: string;
  p?: Record<string, string | number>;
  /** Render the shorter variant, if one exists. */
  s?: boolean;
}

export interface ChatMsg {
  id: string;
  role: "assistant" | "user";
  text: string;
  via?: "voice" | "text" | "button";
}

export interface SessionState {
  /** Detected from what the visitor says, or chosen by hand. Null until something tells us. */
  lang: Lang | null;
  /** The visitor mixes everyday English into Telugu or Hindi, so replies do too. */
  mixed: boolean;
  /** The language was chosen by hand, so speech no longer changes it. */
  langLocked: boolean;
  /** A different language for the microphone to try, after speech that was not understood. */
  listen: Lang | null;
  /** Spoken requests in a row that were not understood. */
  misses: number;
  stage: Stage;
  candidate: string | null;
  idAttempts: number;
  serviceId: string | null;
  step: StepKind;
  fieldIndex: number;
  docsChecked: string[];
  detour: Detour;
  pendingRestart: boolean;
  lastSay: Ref[];
}

export interface EngineInput {
  text?: string;
  alternatives?: string[];
  action?: string;
  via?: "voice" | "text" | "button";
  /** Recognition confidence (0–1, 0 = unknown). Low confidence is never acted on. */
  confidence?: number;
  /** The language the speech recogniser was set to. */
  heardAs?: Lang;
}

export interface EngineResult {
  state: SessionState;
  say: Ref[];
  /** Engine could not understand: in AI mode the client may ask the server. */
  unknown?: boolean;
  effects?: ("stopSpeech" | "slow" | "restart" | "silent")[];
  /** A secret or long personal number was hidden from what the visitor said. */
  redacted?: boolean;
}
