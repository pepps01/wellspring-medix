import type { MetadataRoute } from "next";
import { getCategories } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

/** Lists the public pages so search engines find every shop category. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed = ["/", "/shop", "/consult", "/prescriptions", "/rewards"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "/shop" ? ("daily" as const) : ("weekly" as const),
    priority: path === "/" ? 1 : 0.7,
  }));

  let categories: { slug: string }[] = [];
  try {
    categories = await getCategories();
  } catch {
    // If the API is asleep, the sitemap still lists the fixed pages.
  }
  return [
    ...fixed,
    ...categories.map((c) => ({
      url: `${SITE_URL}/shop/${c.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
