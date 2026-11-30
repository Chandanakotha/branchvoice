import type { ReactNode, SVGProps } from "react";
import type { ServiceKey } from "@/lib/types";

const icon = (children: ReactNode) =>
  function Icon(p: SVGProps<SVGSVGElement>) {
    return (
      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
        {children}
      </svg>
    );
  };

export const Mic = icon(<><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" /></>);
export const Send = icon(<path d="M4 12 20 4l-6 16-2.5-6.5L4 12Z" />);
export const StopIcon = icon(<rect x="6" y="6" width="12" height="12" rx="2" />);
export const Replay = icon(<><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>);
export const Speaker = icon(<><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>);
export const Globe = icon(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>);
export const Restart = icon(<><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></>);
export const Check = icon(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const ChevronLeft = icon(<path d="m15 18-6-6 6-6" />);
export const ChevronRight = icon(<path d="m9 18 6-6-6-6" />);
export const ArrowUp = icon(<path d="M12 19V5M6 11l6-6 6 6" />);
export const ArrowDown = icon(<path d="M12 5v14M6 13l6 6 6-6" />);
export const Person = icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>);
export const Camera = icon(<><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13.5" r="3.5" /></>);
export const QrIcon = icon(<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></>);
export const Upload = icon(<path d="M12 16V4M7 9l5-5 5 5M4 20h16" />);
export const Download = icon(<path d="M12 4v12M7 11l5 5 5-5M4 20h16" />);
export const Printer = icon(<><path d="M7 8V3h10v5M7 17H4v-7h16v7h-3" /><path d="M7 14h10v7H7z" /></>);
export const Copy = icon(<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4V4h11v1" /></>);
export const External = icon(<path d="M14 4h6v6M20 4l-9 9M18 13v7H4V6h7" />);
export const Alert = icon(<><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17v.01" /></>);
export const Info = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>);
export const Shield = icon(<><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>);
export const Doc = icon(<><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>);
export const Pin = icon(<><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>);
export const Close = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const Menu = icon(<path d="M4 7h16M4 12h16M4 17h16" />);
export const Keyboard = icon(<><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>);
export const Plus = icon(<path d="M12 5v14M5 12h14" />);
export const Trash = icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />);
export const Pencil = icon(<><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></>);
export const Search = icon(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>);
export const Bank = icon(<path d="M3 9 12 4l9 5H3ZM5 10v7M10 10v7M14 10v7M19 10v7M3 20h18" />);
export const Mail = icon(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>);
export const ImageIcon = icon(<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="m4 18 5-5 4 4 3-3 5 5" /></>);
export const Book = icon(<path d="M5 4h14v16H7a2 2 0 0 1-2-2V4Zm0 14a2 2 0 0 1 2-2h12M9 8h6" />);
export const CardIcon = icon(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>);
export const Phone = icon(<><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18h2" /></>);
export const IdCard = icon(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.5-2 5.500-2 6 0M14 10h4M14 14h4" /></>);
export const Home = icon(<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z" />);
export const Help = icon(<><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.8.4-1 .9-1 1.7M12 17v.01" /></>);

const SERVICE_ICONS: Record<ServiceKey, ReturnType<typeof icon>> = {
  account_open: Bank, kyc: IdCard, passbook_update: Book, passbook_new: Book, chequebook: Doc, atm_card: CardIcon,
  mobile_banking: Phone, address_update: Home, mobile_update: Phone, other: Help, custom: Doc,
};
export function ServiceIcon({ service, ...p }: { service: ServiceKey } & SVGProps<SVGSVGElement>) {
  const I = SERVICE_ICONS[service] ?? Doc;
  return <I {...p} />;
}
