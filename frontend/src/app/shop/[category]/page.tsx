import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Catalog } from "@/components/shop/Catalog";
import { getCategories } from "@/lib/catalog";

// The seeded category slugs, used when the API can't be reached during a build (for
// example a sleeping free Render service). Other categories still render on request.
const FALLBACK_CATEGORY_SLUGS = ["pain-fever", "mother-baby", "chronic-care", "vitamins", "skin-beauty", "devices"];

export async function generateStaticParams() {
  try {
    const categories = await getCategories();
    if (categories.length > 0) return categories.map((c) => ({ category: c.slug }));
  } catch {
    // fall through: don't fail the whole build because the API is asleep
  }
  return FALLBACK_CATEGORY_SLUGS.map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[category]">): Promise<Metadata> {
  const { category } = await params;
  const match = (await getCategories()).find((c) => c.slug === category);
  return match ? { title: match.name, description: match.blurb } : {};
}

export default async function CategoryPage(props: PageProps<"/shop/[category]">) {
  const { category } = await props.params;
  if (!(await getCategories()).some((c) => c.slug === category)) notFound();
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-[1200px] animate-pulse px-6 pt-12" aria-busy="true" />}>
      <Catalog activeSlug={category} searchParams={props.searchParams} />
    </Suspense>
  );
}
