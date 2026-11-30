import Link from "next/link";
import { Breadcrumbs } from "@/components/ui";

const SECTIONS: { title: string; items: [string, string][] }[] = [
  {
    title: "Creating a scanner",
    items: [
      ["What do I need?", "A demo workspace or a verified email account, the branch details, the forms you want to show (PDF or image), a filled sample using made-up details, and a photo of each counter."],
      ["Can I stop and continue later?", "Yes. Changes are saved as you type. Open My Scanners and choose Continue setup."],
      ["What is a bank profile?", "Services, forms and documents shared by all branches of one bank. A new branch reuses them, and can override any service for itself."],
      ["Are the example requirements official?", "No. Pre-filled content is illustrative. Check it with your branch, edit it, then tick “I have checked this content”. A scanner cannot be published until every service is checked."],
      ["Why can't I publish?", "The Review step lists what is missing: every service needs its forms, documents, instructions and a counter, and every section you use needs a photo and a description. Switch off services your branch does not offer."],
    ],
  },
  {
    title: "QR codes and phones",
    items: [
      ["My phone can't open the QR link", "The phone must be able to reach this server. On a laptop, use the network address (not localhost), keep both on the same Wi-Fi and allow Node.js through the firewall. For real use, host BranchVoice on https and set PUBLIC_BASE_URL."],
      ["The microphone doesn't work on the phone", "Browsers allow the microphone only on https or localhost. Over plain http, visitors can still type and hear replies."],
      ["Does editing change the QR?", "No. The QR stays the same; visitors see edits after you press Publish changes. Only changing the web address changes the QR."],
    ],
  },
  {
    title: "Ownership and recovery",
    items: [
      ["Who can edit a scanner?", "Only the account that created it. Knowing the Branch ID, the contact email or having the QR is not enough."],
      ["I lost my QR code", "Use Recover my scanners with your registered email, or your demo recovery key, then download or print it again."],
      ["What is a demo workspace?", "A private trial account that needs no email. It is simulated sign-in: it proves no identity and cannot open anything owned by an email account. Keep its recovery key to come back."],
    ],
  },
];

export default function Help() {
  return (
    <div className="max-w-3xl space-y-5">
      <Breadcrumbs items={[{ label: "Dashboard", href: "/" }, { label: "Help & support" }]} />
      <div>
        <h1 className="text-2xl font-bold">Help & support</h1>
        <p className="mt-1 text-sm text-ink-soft">Common questions about setting up and using BranchVoice.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/s/sample" className="btn-soft">Try the sample scanner</Link>
        <Link href="/scan" className="btn-ghost">Scan a QR code with this device</Link>
        <Link href="/recover" className="btn-ghost">Forgot QR? Recover my scanners</Link>
      </div>
      {SECTIONS.map((s) => (
        <section key={s.title} className="card p-5">
          <h2 className="mb-2 font-bold">{s.title}</h2>
          <div className="divide-y divide-line">
            {s.items.map(([q, a]) => (
              <details key={q} className="py-2.5">
                <summary className="cursor-pointer text-sm font-semibold">{q}</summary>
                <p className="mt-1.5 text-sm text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-ink-mute">BranchVoice is a prototype. It is not affiliated with any bank and holds no official bank data.</p>
    </div>
  );
}
