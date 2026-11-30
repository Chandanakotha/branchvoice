"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AuthProvider, useAuth, userLabel } from "./auth";
import { ConfirmDialog, ToastProvider } from "./ui";
import { Close, Menu, Mic, Person, Plus } from "./Icons";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/scanners", label: "My Scanners" },
  { href: "/help", label: "Help" },
];

export function Logo({ admin }: { admin?: boolean }) {
  return (
    <Link href="/" className="flex min-h-[48px] items-center gap-2.5 rounded-lg">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white"><Mic width={20} height={20} /></span>
      <span className="leading-tight">
        <span className="block text-lg font-bold tracking-tight">BranchVoice</span>
        {/* Visitors never see this header: their screen shows the bank and branch instead. */}
        {admin && <span className="block text-xs font-semibold text-ink-mute">Branch admin</span>}
      </span>
    </Link>
  );
}

function Header() {
  const path = usePathname();
  const { user, ready, signOut } = useAuth();
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { setMenu(false); setAccount(false); }, [path]);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) && path !== "/scanners/new");
  const links = NAV.map((n) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
      className={`flex min-h-[48px] items-center rounded-lg px-4 text-base font-semibold ${active(n.href) ? "bg-brand-soft text-brand-dark" : "text-ink-soft hover:bg-paper hover:text-ink"}`}>
      {n.label}
    </Link>
  ));
  const out = () => { setAccount(false); if (user?.method === "demo") setLeaving(true); else signOut(); };
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center gap-2 px-3 sm:px-4">
        <button className="flex h-12 w-12 items-center justify-center rounded-lg text-ink hover:bg-paper md:hidden" onClick={() => setMenu((v) => !v)} aria-label="Menu" aria-expanded={menu}>
          {menu ? <Close /> : <Menu />}
        </button>
        <Logo admin={path.startsWith("/scanners")} />
        <nav className="ml-6 hidden gap-1 md:flex" aria-label="Main">{links}</nav>
        <div className="ml-auto flex items-center gap-2">
          {ready && (user ? (
            <div className="relative">
              <button className="btn-ghost !px-2.5" onClick={() => setAccount((v) => !v)} aria-expanded={account} aria-label={`Account: ${userLabel(user)}`}>
                <Person width={20} height={20} /><span className="hidden max-w-[200px] truncate lg:inline">{userLabel(user)}</span>
              </button>
              {account && (
                <div className="card absolute right-0 mt-2 w-72 p-2 shadow-lg">
                  <p className="px-3 pt-1 text-xs text-ink-mute">{user.method === "demo" ? "Simulated sign-in (not verified)" : "Signed in as"}</p>
                  <p className="break-all px-3 pb-2 text-sm font-semibold">{userLabel(user)}</p>
                  <Link href="/scanners" className="flex min-h-[48px] items-center rounded-lg px-3 hover:bg-paper">My Scanners</Link>
                  <button className="flex min-h-[48px] w-full items-center rounded-lg px-3 text-left text-bad hover:bg-bad-soft" onClick={out}>Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/signin" className="btn-ghost !px-3" aria-label="Account: sign in"><Person width={20} height={20} /><span className="hidden sm:inline">Account</span></Link>
          ))}
          {/* The dashboard and the new-scanner page already offer this. */}
          {path !== "/" && path !== "/scanners/new" && (
            <Link href="/scanners/new" className="btn-primary !px-3 sm:!px-4">
              <Plus width={20} height={20} /> <span className="hidden sm:inline">Create New Scanner</span><span className="sm:hidden">New</span>
            </Link>
          )}
        </div>
      </div>
      {menu && <nav className="flex flex-col gap-1 border-t border-line p-3 md:hidden" aria-label="Main">{links}</nav>}
      {leaving && (
        <ConfirmDialog title="Leave this demo workspace?" confirmLabel="Sign out" onCancel={() => setLeaving(false)} onConfirm={() => { setLeaving(false); signOut(); }}>
          To come back you need the recovery key shown when the workspace was started. Without it, its scanners cannot be managed again.
        </ConfirmDialog>
      )}
    </header>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-navy focus:px-4 focus:py-3 focus:text-white">Skip to content</a>
        <Header />
        <main id="main" className="mx-auto max-w-6xl px-4 pb-20 pt-6 md:pt-8">{children}</main>
        <footer className="border-t border-line bg-white">
          <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-ink-mute">BranchVoice is a hackathon prototype. It is not affiliated with any bank and holds no official bank data.</p>
        </footer>
      </ToastProvider>
    </AuthProvider>
  );
}
