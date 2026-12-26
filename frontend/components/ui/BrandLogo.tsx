"use client";

import { useId } from "react";

interface BrandLogoProps {
  size?: "xs" | "sm" | "md" | "lg";
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
  wordmarkClassName?: string;
}

const SIZES = {
  xs: { box: 24, text: "text-[13.5px]" },
  sm: { box: 30, text: "text-[15px]" },
  md: { box: 36, text: "text-[18px]" },
  lg: { box: 46, text: "text-[22px]" },
} as const;

export function BrandLogo({
  size = "md",
  showWordmark = true,
  subtitle,
  className = "",
  wordmarkClassName = "",
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const dim = SIZES[size].box;

  return (
    <span className={`group/brand inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className="relative inline-flex shrink-0 items-center justify-center rounded-[26%] transition-transform duration-300 ease-out group-hover/brand:scale-105"
        style={{ width: dim, height: dim }}
      >
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="relative block"
        >
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#23252c" />
              <stop offset="100%" stopColor="#121316" />
            </linearGradient>
            <linearGradient id={`${uid}-rim`} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e07b42" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#3b3e47" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#2a2d35" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={`${uid}-left`} x1="12" y1="18" x2="32" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f09b63" />
              <stop offset="100%" stopColor="#d86d35" />
            </linearGradient>
            <linearGradient id={`${uid}-right`} x1="52" y1="18" x2="32" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f4f3ef" />
              <stop offset="100%" stopColor="#c9c6be" />
            </linearGradient>
          </defs>

          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${uid}-bg)`} />
          <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke={`url(#${uid}-rim)`} strokeWidth="1.5" />

          <path
            d="M27.5 19L15 32L27.5 45"
            stroke={`url(#${uid}-left)`}
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-300 ease-out group-hover/brand:-translate-x-[1.5px]"
          />
          <path
            d="M36.5 19L49 32L36.5 45"
            stroke={`url(#${uid}-right)`}
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-300 ease-out group-hover/brand:translate-x-[1.5px]"
          />
          <g className="transition-transform duration-500 ease-out group-hover/brand:rotate-90" style={{ transformOrigin: "32px 32px" }}>
            <rect
              x="26.8"
              y="26.8"
              width="10.4"
              height="10.4"
              rx="2.4"
              transform="rotate(45 32 32)"
              fill="#e07b42"
            />
            <circle cx="32" cy="32" r="2.2" fill="#141518" />
          </g>
        </svg>
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`font-semibold tracking-[-0.025em] text-foreground ${SIZES[size].text} ${wordmarkClassName}`}>
            Collab<span className="text-primary">Code</span>
          </span>
          {subtitle && (
            <span className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
