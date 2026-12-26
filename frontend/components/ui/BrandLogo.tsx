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
  xs: { box: 26, text: "text-[14px]" },
  sm: { box: 32, text: "text-[16px]" },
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
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-[32%] opacity-0 blur-md transition-opacity duration-300 group-hover/brand:opacity-80"
          style={{
            background:
              "linear-gradient(135deg, hsl(var(--primary) / 0.55), hsl(var(--accent) / 0.55))",
          }}
        />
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
              <stop offset="0%" stopColor="#0f172f" />
              <stop offset="55%" stopColor="#080c18" />
              <stop offset="100%" stopColor="#140d2b" />
            </linearGradient>
            <linearGradient id={`${uid}-rim`} x1="2" y1="2" x2="62" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#18f2d0" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#38b2ff" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#8b5cff" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id={`${uid}-left`} x1="12" y1="18" x2="36" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22f5d4" />
              <stop offset="100%" stopColor="#38b2ff" />
            </linearGradient>
            <linearGradient id={`${uid}-right`} x1="52" y1="18" x2="28" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#6d4aff" />
            </linearGradient>
            <linearGradient id={`${uid}-node`} x1="26" y1="26" x2="38" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5efce8" />
              <stop offset="100%" stopColor="#9d7bff" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#18f2d0" stopOpacity="0.32" />
              <stop offset="55%" stopColor="#8b5cff" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#080c18" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${uid}-bg)`} />
          <circle cx="32" cy="32" r="24" fill={`url(#${uid}-glow)`} />
          <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke={`url(#${uid}-rim)`} strokeWidth="1.5" />

          <path
            d="M27.5 18.5L14.5 32L27.5 45.5"
            stroke={`url(#${uid}-left)`}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-300 ease-out group-hover/brand:-translate-x-[1.5px]"
          />
          <path
            d="M36.5 18.5L49.5 32L36.5 45.5"
            stroke={`url(#${uid}-right)`}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform duration-300 ease-out group-hover/brand:translate-x-[1.5px]"
          />
          <g className="origin-center transition-transform duration-500 ease-out group-hover/brand:rotate-90" style={{ transformOrigin: "32px 32px" }}>
            <rect
              x="26.3"
              y="26.3"
              width="11.4"
              height="11.4"
              rx="2.6"
              transform="rotate(45 32 32)"
              fill={`url(#${uid}-node)`}
            />
            <circle cx="32" cy="32" r="2.2" fill="#080c18" />
          </g>
        </svg>
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`font-bold tracking-[-0.03em] text-foreground ${SIZES[size].text} ${wordmarkClassName}`}>
            Collab
            <span className="cc-gradient-text-static">Code</span>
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
