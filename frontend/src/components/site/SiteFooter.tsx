import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

const columns = [
  {
    title: "Care",
    links: [
      { href: "/prescriptions", label: "Prescriptions & refills" },
      { href: "/consult", label: "Wellness advice" },
      { href: "/shop", label: "Shop" },
    ],
  },
  {
    title: "You",
    links: [
      { href: "/account", label: "My account" },
      { href: "/rewards", label: "Rewards & referrals" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-8 bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-10 px-6 py-14">
        <div className="flex max-w-xs flex-col gap-3">
          <div className="flex items-center gap-2.5 text-ink">
            <LogoMark />
            <span className="text-lg font-bold">Wellspring-Medix Pharmacy</span>
          </div>
          <p className="text-[15px] leading-relaxed text-muted">
            High-quality medicines, everyday wellness and honest advice for our community.
          </p>
          {/* TODO(content): replace the store address with the real one (Settings, A5). */}
          <p className="text-[15px] text-muted">
            [Store address] · Open 8am – 9pm · <a href="tel:+2348129265836" className="hover:text-ink">+234 812 926 5836</a>
          </p>
        </div>
        <div className="flex flex-wrap gap-16">
          {columns.map((col) => (
            <div key={col.title} className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">{col.title}</h2>
              <ul className="flex flex-col gap-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-[15px] text-muted hover:text-berry-dark">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-[1200px] px-6 py-5 text-sm text-subtle">
          © Wellspring-Medix Pharmacy Limited. In an emergency, call your local emergency number.
        </p>
      </div>
    </footer>
  );
}
