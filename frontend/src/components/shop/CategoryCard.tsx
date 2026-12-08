import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import {
  ArrowRightIcon,
  ClockIcon,
  HeartIcon,
  PillIcon,
  ShieldCheckIcon,
  StarIcon,
  UserIcon,
} from "@/components/icons";
import type { Category, Tone } from "@/lib/types";

export const toneClass: Record<Tone, string> = {
  sky: "bg-sky text-blue",
  rose: "bg-rose text-berry-dark",
  lilac: "bg-lilac text-plum",
};

const categoryIcon: Record<string, ComponentType<SVGProps<SVGSVGElement> & { size?: number }>> = {
  "pain-fever": PillIcon,
  "mother-baby": HeartIcon,
  "chronic-care": ClockIcon,
  vitamins: StarIcon,
  "skin-beauty": UserIcon,
  devices: ShieldCheckIcon,
};

export function CategoryCard({ category }: { category: Category }) {
  const Icon = categoryIcon[category.slug] ?? PillIcon;
  return (
    <Link
      href={`/shop/${category.slug}`}
      className="group flex flex-col gap-3.5 rounded-[var(--radius-card)] bg-white p-3 pb-5 transition-shadow hover:shadow-[var(--shadow-soft)]"
    >
      <span className={`flex h-28 items-center justify-center rounded-[18px] ${toneClass[category.tone]}`}>
        <Icon size={36} />
      </span>
      <span className="flex items-center justify-between gap-2 px-1.5 text-base font-semibold text-text">
        {category.name}
        <ArrowRightIcon size={18} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
