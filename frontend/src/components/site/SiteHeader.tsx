"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { CartIcon, CloseIcon, MenuIcon } from "@/components/icons";
import { useCart } from "@/components/shop/CartProvider";
import { buttonClass } from "@/components/ui/button";

export const navItems = [
  { href: "/shop", label: "Shop" },
  { href: "/prescriptions", label: "Prescriptions" },
  { href: "/consult", label: "Wellness advice" },
  { href: "/rewards", label: "Rewards" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  // Close the mobile menu whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-[1200px] rounded-[28px] bg-white/95 shadow-[var(--shadow-soft)] backdrop-blur">
        <div className="flex items-center gap-4 py-2.5 pr-2.5 pl-5">
          <Logo />

          <nav aria-label="Main" className="hidden flex-1 justify-center lg:flex">
            <ul className="flex gap-1">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-full px-4 text-base font-medium transition-colors ${
                      isActive(item.href) ? "bg-petal text-berry-dark" : "text-text hover:bg-blush"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
            <Link
              href="/shop#cart"
              aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
              className="relative inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-blush"
            >
              <CartIcon size={22} />
              {count > 0 && (
                <span className="absolute top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-berry px-1 text-[11px] leading-5 font-semibold text-white">
                  {count}
                </span>
              )}
            </Link>
            <Link
              href="/account"
              className="hidden min-h-11 items-center rounded-full px-4 font-medium text-ink hover:bg-blush sm:inline-flex"
            >
              My account
            </Link>
            <Link href="/prescriptions" className={buttonClass("primary", "md", "hidden sm:inline-flex")}>
              Refill now
            </Link>
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-blush lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {open && (
          <nav id="mobile-menu" aria-label="Main" className="border-t border-line px-3 pt-2 pb-4 lg:hidden">
            <ul className="flex flex-col">
              {[...navItems, { href: "/account", label: "My account" }].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={`flex min-h-12 items-center rounded-2xl px-4 text-lg font-medium ${
                      isActive(item.href) ? "bg-petal text-berry-dark" : "text-text"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/prescriptions" className={buttonClass("primary", "lg", "mt-3 w-full")}>
              Refill a prescription
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
