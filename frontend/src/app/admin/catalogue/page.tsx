import type { Metadata } from "next";
import { Suspense } from "react";
import { deleteProductImage, saveProduct, uploadProductImage } from "@/actions/admin";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { Pagination, parsePage } from "@/components/ui/Pagination";
import { ActionForm } from "@/components/admin/ActionForm";
import { cardClass, inputClass, labelClass } from "@/components/admin/classes";
import { api } from "@/lib/api";
import { formatNaira } from "@/lib/format";
import { requireStaff } from "@/lib/staff";
import type { Category, Product } from "@/lib/types";

export const metadata: Metadata = { title: "Catalogue", robots: { index: false } };

type AdminProduct = Product & { stock: number; active: boolean };

export default function CataloguePage(props: PageProps<"/admin/catalogue">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <CatalogueContent {...props} />
    </Suspense>
  );
}

async function CatalogueContent(props: PageProps<"/admin/catalogue">) {
  const page = parsePage((await props.searchParams).page);
  const { token } = await requireStaff("/admin/catalogue");
  const [{ products, pagination }, { categories }] = await Promise.all([
    api<{ products: AdminProduct[]; pagination: { page: number; pageCount: number; total: number } }>(
      `/admin/products?page=${page}&pageSize=25`,
      { token },
    ),
    api<{ categories: Category[] }>("/catalog/categories"),
  ]);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.6fr]">
      <section className={cardClass}>
        <h2 className="text-xl font-semibold text-ink">Add a product</h2>
        <ActionForm action={saveProduct} submitLabel="Add product" pendingLabel="Adding…">
          <input type="hidden" name="mode" value="create" />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              SKU
              <input name="sku" required pattern="[a-z0-9-]{3,60}" placeholder="vitamin-c-500" className={inputClass} />
            </label>
            <label className={labelClass}>
              Category
              <select name="category" required className={inputClass}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={labelClass}>
            Name
            <input name="name" required minLength={2} className={inputClass} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Price (₦)
              <input name="priceNaira" type="number" min="0" step="0.01" required className={inputClass} />
            </label>
            <label className={labelClass}>
              Stock
              <input name="stock" type="number" min="0" step="1" defaultValue={0} required className={inputClass} />
            </label>
          </div>
          <label className={labelClass}>
            Detail (e.g. “24 tablets”)
            <input name="detail" maxLength={200} className={inputClass} />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-text">
            <input name="pharmacistCheck" type="checkbox" className="size-5 accent-berry" />
            Needs a pharmacist check before sale
          </label>
        </ActionForm>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold text-ink">Products ({pagination.total})</h2>
        {products.map((p) => (
          <details key={p.sku} className="group rounded-[22px] bg-white p-5">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 marker:content-none">
              <span className="flex flex-col">
                <span className="font-semibold text-text">{p.name}</span>
                <span className="text-sm text-muted">
                  {p.sku} · {formatNaira(p.priceKobo)} · {p.stock} in stock{p.active ? "" : " · hidden from shop"}
                </span>
              </span>
              <span className="text-sm font-semibold text-berry-dark group-open:hidden">Edit</span>
            </summary>
            <div className="mt-4">
              <ActionForm action={saveProduct} submitLabel="Save changes">
                <input type="hidden" name="mode" value="update" />
                <input type="hidden" name="sku" value={p.sku} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    Name
                    <input name="name" defaultValue={p.name} required minLength={2} className={inputClass} />
                  </label>
                  <label className={labelClass}>
                    Price (₦)
                    <input
                      name="priceNaira"
                      type="number"
                      min="0"
                      step="0.01"
                      defaultValue={p.priceKobo / 100}
                      required
                      className={inputClass}
                    />
                  </label>
                  <label className={labelClass}>
                    Stock (leave blank to keep {p.stock})
                    <input name="stock" type="number" min="0" step="1" placeholder={String(p.stock)} className={inputClass} />
                  </label>
                  <label className={labelClass}>
                    Detail
                    <input name="detail" defaultValue={p.detail} maxLength={200} className={inputClass} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-5">
                  <label className="flex items-center gap-2 text-sm font-medium text-text">
                    <input name="pharmacistCheck" type="checkbox" defaultChecked={p.pharmacistCheck} className="size-5 accent-berry" />
                    Pharmacist check
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium text-text">
                    <input name="active" type="checkbox" defaultChecked={p.active} className="size-5 accent-berry" />
                    Show in shop
                  </label>
                </div>
              </ActionForm>
            </div>
            <div className="mt-6 flex flex-col gap-4 border-t border-line pt-5">
              <h3 className="font-semibold text-text">Photos</h3>
              {p.imageIds.length > 0 && (
                <ul className="flex flex-wrap gap-4">
                  {p.imageIds.map((imageId, n) => (
                    <li key={imageId} className="flex flex-col items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/media/${imageId}`} alt={`${p.name} photo ${n + 1}`} className="size-24 rounded-xl bg-blush object-cover" />
                      <ActionForm action={deleteProductImage} submitLabel="Remove" variant="outline">
                        <input type="hidden" name="sku" value={p.sku} />
                        <input type="hidden" name="imageId" value={imageId} />
                      </ActionForm>
                    </li>
                  ))}
                </ul>
              )}
              <ActionForm action={uploadProductImage} submitLabel="Upload photo" pendingLabel="Uploading…" variant="ink">
                <input type="hidden" name="sku" value={p.sku} />
                <input name="file" type="file" accept="image/jpeg,image/png" required className={inputClass} />
              </ActionForm>
              <p className="text-sm text-muted">JPG or PNG, up to 10 MB. Up to 8 photos per product.</p>
            </div>
          </details>
        ))}
        <Pagination basePath="/admin/catalogue" page={page} pageCount={pagination.pageCount} label="Product pages" />
      </section>
    </div>
  );
}
