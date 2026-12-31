import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/** Page numbers to show: the first and last page, and a window around the current one. */
function pageWindow(page: number, pageCount: number): (number | "…")[] {
  const pages = new Set<number>([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Previous / next links and numbered pages. Each page is a real link, so it works without JavaScript. */
export function Pagination({ basePath, page, pageCount, label = "Pages" }: {
  basePath: string;
  page: number;
  pageCount: number;
  label?: string;
}) {
  if (pageCount <= 1) return null;
  const href = (p: number) => (p === 1 ? basePath : `${basePath}?page=${p}`);

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={buttonClass("outline", "md")}>
          ← Previous
        </Link>
      ) : (
        <span className={`${buttonClass("outline", "md")} opacity-50`} aria-disabled="true">
          ← Previous
        </span>
      )}

      <ul className="flex flex-wrap items-center gap-1.5">
        {pageWindow(page, pageCount).map((p, i) =>
          p === "…" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-2 text-subtle">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 font-semibold ${
                  p === page ? "bg-ink text-white" : "bg-white text-text hover:bg-petal"
                }`}
              >
                {p}
              </Link>
            </li>
          ),
        )}
      </ul>

      {page < pageCount ? (
        <Link href={href(page + 1)} rel="next" className={buttonClass("outline", "md")}>
          Next →
        </Link>
      ) : (
        <span className={`${buttonClass("outline", "md")} opacity-50`} aria-disabled="true">
          Next →
        </span>
      )}
    </nav>
  );
}

/** Reads ?page= safely: anything that isn't a positive whole number means page 1. */
export function parsePage(raw: string | string[] | undefined) {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}
