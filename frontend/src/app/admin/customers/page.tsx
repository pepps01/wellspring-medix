import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { cardClass } from "@/components/admin/classes";
import { Pagination, parsePage } from "@/components/ui/Pagination";
import { api } from "@/lib/api";
import { formatDate, formatNaira } from "@/lib/format";
import { requireAdmin } from "@/lib/staff";

export const metadata: Metadata = { title: "Customers", robots: { index: false } };

type Customer = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  marketingOptIn: boolean;
  joinedAt: string;
  orderCount: number;
  totalSpentKobo: number;
  lastOrderAt: string | null;
  lastItems: string[];
  points: number;
};

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <CustomersContent {...props} />
    </Suspense>
  );
}

async function CustomersContent(props: PageProps<"/admin/customers">) {
  const page = parsePage((await props.searchParams).page);
  const { token } = await requireAdmin("/admin/customers");
  const { customers, pagination } = await api<{
    customers: Customer[];
    pagination: { page: number; pageCount: number; total: number };
  }>(`/admin/customers?page=${page}&pageSize=50`, { token });

  return (
    <section className="flex flex-col gap-5">
      <div className={cardClass}>
        <h2 className="text-xl font-semibold text-ink">Customers ({pagination.total})</h2>
        <p className="text-sm text-muted">
          What each customer bought last, how much they&apos;ve spent, and whether they&apos;ve agreed to campaign emails.
        </p>
      </div>

      {customers.length === 0 ? (
        <p className={cardClass}>No customers yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-[26px] bg-white">
          <table className="w-full min-w-[960px] text-left text-[15px]">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Last bought</th>
                <th className="px-5 py-3 font-semibold">Orders</th>
                <th className="px-5 py-3 font-semibold">Spent</th>
                <th className="px-5 py-3 font-semibold">Points</th>
                <th className="px-5 py-3 font-semibold">Emails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-text">{c.name ?? "No name yet"}</div>
                    <div className="text-sm text-muted">{c.email ?? c.phone ?? "No contact"}</div>
                    <div className="text-xs text-subtle">Joined {formatDate(c.joinedAt)}</div>
                  </td>
                  <td className="px-5 py-3">
                    {c.lastOrderAt ? (
                      <>
                        <div>{formatDate(c.lastOrderAt)}</div>
                        <ul className="text-sm text-muted">
                          {c.lastItems.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <span className="text-muted">Not yet</span>
                    )}
                  </td>
                  <td className="px-5 py-3">{c.orderCount}</td>
                  <td className="px-5 py-3">{formatNaira(c.totalSpentKobo)}</td>
                  <td className="px-5 py-3">{c.points}</td>
                  <td className="px-5 py-3">
                    {c.marketingOptIn ? (
                      <span className="rounded-full bg-sky px-2.5 py-1 text-sm font-medium text-[#0b4f7c]">Opted in</span>
                    ) : (
                      <span className="rounded-full bg-blush px-2.5 py-1 text-sm text-muted">Not opted in</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination basePath="/admin/customers" page={page} pageCount={pagination.pageCount} label="Customer pages" />
    </section>
  );
}
