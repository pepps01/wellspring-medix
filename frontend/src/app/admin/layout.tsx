import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { buttonClass } from "@/components/ui/button";
import { requireStaff } from "@/lib/staff";

export const metadata: Metadata = {
  title: "Operations",
  robots: { index: false },
};

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/prescriptions", label: "Prescriptions" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/catalogue", label: "Catalogue" },
  { href: "/admin/consults", label: "Consults" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/campaigns", label: "Campaigns" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const { user } = await requireStaff("/admin");
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-10 pb-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold tracking-wide text-berry-dark uppercase">
          {user.role === "admin" ? "Admin" : "Pharmacist"} · {user.firstName ?? "Signed in"}
        </p>
        <h1 className="text-[36px] leading-tight font-semibold tracking-tight text-ink">Operations</h1>
      </header>
      <nav aria-label="Admin sections">
        <ul className="flex flex-wrap gap-2">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={buttonClass("outline")}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </div>
  );
}
