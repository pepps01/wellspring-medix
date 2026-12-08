import Link from "next/link";
import { useId } from "react";

/**
 * The Wellspring-Medix cross: a blue half and a magenta half joined by a
 * flowing S-curve. `gapColor` should match the surface it sits on so the
 * seam between the halves reads as a cut.
 */
export function LogoMark({
  size = 32,
  gapColor = "#FFFFFF",
}: {
  size?: number;
  gapColor?: string;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}-l`}>
          <path d="M0 0H62C70 45 30 55 38 100H0Z" />
        </clipPath>
        <clipPath id={`${id}-r`}>
          <path d="M62 0H100V100H38C30 55 70 45 62 0Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-l)`} fill="#12B5E8">
        <rect x="34" y="6" width="32" height="88" rx="10" />
        <rect x="6" y="34" width="88" height="32" rx="10" />
      </g>
      <g clipPath={`url(#${id}-r)`} fill="#EC2D84">
        <rect x="34" y="6" width="32" height="88" rx="10" />
        <rect x="6" y="34" width="88" height="32" rx="10" />
      </g>
      <path d="M62 0C70 45 30 55 38 100" fill="none" stroke={gapColor} strokeWidth="4" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-full text-ink">
      <LogoMark />
      <span className="text-[19px] font-bold tracking-tight">Wellspring-Medix</span>
    </Link>
  );
}
