"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SyncStatus, useSyncLabel } from "./cloud/SyncStatus";
import { ChartIcon, CloudIcon, ListIcon, PlusIcon } from "./Icons";
import { useExpenseModal } from "./ExpenseModalProvider";

const LINKS = [
  { href: "/", label: "Dashboard", icon: ChartIcon },
  { href: "/expenses", label: "Expenses", icon: ListIcon },
  { href: "/exports", label: "Share & sync", icon: CloudIcon },
];

/** trailingSlash is on, so paths arrive as "/expenses/". */
const isActive = (pathname: string, href: string) => pathname.replace(/\/$/, "") === href.replace(/\/$/, "") || (href === "/" && pathname === "/");

export function Navbar() {
  const pathname = usePathname();
  const { openAdd } = useExpenseModal();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 16l5-5 4 4 5-7" />
              </svg>
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">Spendwise</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
            {LINKS.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  <Icon width={16} height={16} />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden lg:inline-flex">
              <SyncStatus />
            </span>
            <span className="hidden sm:inline-flex lg:hidden">
              <SyncStatus compact />
            </span>
            <button onClick={openAdd} className="btn-primary hidden sm:inline-flex">
              <PlusIcon width={16} height={16} />
              Add expense
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        <div className="grid grid-cols-5 items-center">
          {LINKS.slice(0, 2).map(({ href, label, icon: Icon }) => (
            <MobileLink key={href} href={href} label={label} active={isActive(pathname, href)} Icon={Icon} />
          ))}
          <div className="flex justify-center">
            <button
              onClick={openAdd}
              aria-label="Add expense"
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition active:scale-95"
            >
              <PlusIcon width={24} height={24} />
            </button>
          </div>
          <MobileLink href="/exports" label="Share" active={isActive(pathname, "/exports")} Icon={CloudIcon} />
          <MobileSync />
        </div>
      </nav>
    </>
  );
}

function MobileSync() {
  const s = useSyncLabel();
  const color = { green: "text-emerald-600", blue: "text-sky-600", amber: "text-amber-600", red: "text-red-600", slate: "text-slate-500" }[s.tone];
  return (
    <Link href="/exports/#history" className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${color}`}>
      <s.Icon width={20} height={20} className={s.tone === "blue" ? "animate-spin [animation-duration:2s]" : ""} />
      {s.short}
    </Link>
  );
}

function MobileLink({ href, label, active, Icon }: { href: string; label: string; active: boolean; Icon: typeof ChartIcon }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? "text-brand-600" : "text-slate-500"}`}
    >
      <Icon width={20} height={20} />
      {label}
    </Link>
  );
}
