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
        className="relative inline-flex shrink-0 items-center justify-center rounded-[26%] transition-all duration-300 ease-out group-hover/brand:scale-[1.07] group-hover/brand:-translate-y-[1px] group-hover/brand:shadow-[0_6px_18px_-6px_rgba(59,130,246,0.55)]"
        style={{ width: dim, height: dim }}
      >
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="relative block overflow-visible"
        >
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1f232b" />
              <stop offset="100%" stopColor="#111317" />
            </linearGradient>
          </defs>

          <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${uid}-bg)`} />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="14.25"
            stroke="#2f3542"
            strokeWidth="1.5"
            className="transition-colors duration-300 group-hover/brand:stroke-[#3b82f6]/60"
          />

          <path
            d="M27.5 19L15 32L27.5 45"
            stroke="#3b82f6"
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-300 ease-out group-hover/brand:-translate-x-[2px]"
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          />
          <path
            d="M36.5 19L49 32L36.5 45"
            stroke="#f1f5f9"
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-300 ease-out group-hover/brand:translate-x-[2px]"
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          />
          <g
            className="transition-transform duration-500 ease-out group-hover/brand:rotate-90"
            style={{ transformBox: "view-box", transformOrigin: "32px 32px" }}
          >
            <rect
              x="27"
              y="27"
              width="10"
              height="10"
              rx="2.2"
              transform="rotate(45 32 32)"
              fill="#3b82f6"
            />
            <circle cx="32" cy="32" r="2.1" fill="#111317" />
          </g>
        </svg>
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`font-semibold tracking-[-0.025em] text-foreground transition-colors duration-200 ${SIZES[size].text} ${wordmarkClassName}`}>
            Collab<span className="text-primary transition-colors duration-200 group-hover/brand:text-blue-400">Code</span>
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
