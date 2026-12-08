import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 px-6 py-24 text-center">
      <p className="rounded-full bg-petal px-3.5 py-1.5 text-sm font-semibold text-berry-dark">Page not found</p>
      <h1 className="text-4xl font-semibold text-ink">We couldn&apos;t find that page</h1>
      <p className="text-lg text-muted">It may have moved. Try the shop, or send us a prescription.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonClass("ink")}>
          Go home
        </Link>
        <Link href="/shop" className={buttonClass("outline")}>
          Visit the shop
        </Link>
      </div>
    </div>
  );
}
