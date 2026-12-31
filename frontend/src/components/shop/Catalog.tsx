import Link from "next/link";
import { ShieldCheckIcon } from "@/components/icons";
import { AddToCart } from "@/components/shop/AddToCart";
import { CartSummary } from "@/components/shop/CartSummary";
import { toneClass } from "@/components/shop/CategoryCard";
import { notFound } from "next/navigation";
import { getCategories, getProductPage, getProducts } from "@/lib/catalog";
import { formatNaira } from "@/lib/format";
import { Pagination, parsePage } from "@/components/ui/Pagination";

const PAGE_SIZE = 12;

export async function Catalog({
  activeSlug,
  searchParams,
}: {
  activeSlug?: string;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const page = parsePage((await searchParams).page);
  const [categories, products, pageData] = await Promise.all([
    getCategories(),
    getProducts(),
    getProductPage({ category: activeSlug, page, pageSize: PAGE_SIZE }),
  ]);
  if (page > pageData.pagination.pageCount) notFound();
  const active = categories.find((c) => c.slug === activeSlug);
  const list = pageData.products;
  const basePath = active ? `/shop/${active.slug}` : "/shop";

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pt-12 pb-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-[44px] leading-tight font-semibold tracking-tight text-ink">
          {active ? active.name : "Shop wellness"}
        </h1>
        <p className="max-w-xl text-lg text-muted">
          {active ? active.blurb : "Everyday medicines and health essentials, checked by our pharmacists."}
        </p>
      </header>

      <nav aria-label="Categories">
        <ul className="flex flex-wrap gap-2">
          <li>
            <Link
              href="/shop"
              aria-current={!active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-4 font-medium ${
                !active ? "bg-ink text-white" : "bg-white text-text hover:bg-petal"
              }`}
            >
              All
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/shop/${c.slug}`}
                aria-current={active?.slug === c.slug ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-4 font-medium ${
                  active?.slug === c.slug ? "bg-ink text-white" : "bg-white text-text hover:bg-petal"
                }`}
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-wrap items-start gap-6">
        <ul className="grid min-w-0 flex-[999_1_560px] grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {list.length === 0 && (
            <li className="col-span-full rounded-[var(--radius-card)] bg-white p-6 text-muted">
              Nothing in this category right now. Check back soon, or ask a pharmacist.
            </li>
          )}
          {list.map((p) => {
            const cat = categories.find((c) => c.slug === p.category);
            return (
              <li key={p.sku} className="flex flex-col gap-3 rounded-[var(--radius-card)] bg-white p-3 pb-4">
                <div
                  className={`flex h-36 items-center justify-center overflow-hidden rounded-[18px] text-sm font-medium ${toneClass[cat?.tone ?? "sky"]}`}
                >
                  {p.imageIds[0] ? (
                    // Served by our own /media route, so there's no third-party image host to configure.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/media/${p.imageIds[0]}`} alt={p.name} loading="lazy" className="size-full object-cover" />
                  ) : (
                    <>
                      <span className="sr-only">No photo yet</span>
                      <span aria-hidden="true" className="text-3xl font-semibold opacity-40">
                        {p.name.charAt(0)}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 px-1.5">
                  <span className="text-xs font-semibold tracking-wide text-subtle uppercase">{cat?.name}</span>
                  <h2 className="text-base leading-snug font-semibold text-text">{p.name}</h2>
                  <span className="text-sm text-subtle">{p.detail}</span>
                  {p.pharmacistCheck && (
                    <span className="mt-1 inline-flex items-center gap-1 self-start rounded-full bg-sky px-2 py-0.5 text-xs font-medium text-[#0b4f7c]">
                      <ShieldCheckIcon size={14} /> Pharmacist check
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 px-1.5">
                  <span className="text-lg font-semibold text-ink">{formatNaira(p.priceKobo)}</span>
                  {p.inStock ? (
                    <AddToCart productId={p.sku} productName={p.name} />
                  ) : (
                    <span className="text-sm font-medium text-subtle">Out of stock</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="min-w-0 flex-[1_1_300px] lg:sticky lg:top-28">
          <CartSummary products={products} />
        </div>
      </div>

      <Pagination basePath={basePath} page={page} pageCount={pageData.pagination.pageCount} label="Shop pages" />
    </div>
  );
}
