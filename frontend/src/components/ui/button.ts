/**
 * Shared pill-button class names for Gentle Bloom. Used on <Link>, <a> and
 * <button> alike so every call-to-action has the same shape and states.
 */
const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

const sizes = {
  md: "min-h-11 px-5 text-[15px]",
  lg: "min-h-14 px-7 text-[17px]",
} as const;

const variants = {
  primary: "bg-berry text-white hover:bg-berry-dark",
  ink: "bg-ink text-white hover:bg-[#0d1e38]",
  outline: "border border-line bg-white text-ink hover:border-berry hover:text-berry-dark",
  soft: "bg-petal text-berry-dark hover:bg-rose",
  white: "bg-white text-ink hover:bg-petal",
} as const;

export function buttonClass(
  variant: keyof typeof variants = "primary",
  size: keyof typeof sizes = "md",
  extra = "",
) {
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`.trim();
}
