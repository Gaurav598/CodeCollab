"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export function CtaSection() {
  const ref = useScrollReveal(0.06);

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      className="relative z-10 overflow-hidden py-24 sm:py-32"
      aria-labelledby="cta-heading"
    >
      <div className="cc-divider mx-auto mb-20 max-w-4xl" />

      <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <div className="cc-section-hidden cc-eyebrow mx-auto mb-6 w-fit" data-reveal-delay="1">
          <span className="cc-live-dot h-1.5 w-1.5 rounded-full bg-success" />
          Self-hostable · Open stack
        </div>

        <h2
          id="cta-heading"
          className="cc-section-hidden font-semibold tracking-tight text-foreground"
          data-reveal-delay="2"
          style={{ fontSize: "clamp(2.25rem, 5vw, 4rem)", lineHeight: 1.06, letterSpacing: "-0.035em" }}
        >
          Build faster,{" "}
          <span className="text-primary">in one room.</span>
        </h2>

        <p className="cc-section-hidden mx-auto mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground" data-reveal-delay="3">
          Create a workspace in seconds, share the link, and edit, talk, review, and run code together without switching apps.
        </p>

        <div className="cc-section-hidden mt-8 flex flex-wrap items-center justify-center gap-3" data-reveal-delay="4">
          <Link
            id="cta-create-room"
            href="/register"
            className="group inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-92"
          >
            Create a Room
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            id="cta-sign-in"
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-6 py-3 text-sm font-medium text-foreground transition hover:bg-muted"
          >
            Sign in
          </Link>
        </div>

        <div className="cc-section-hidden mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground" data-reveal-delay="5">
          {["7 execution runtimes", "Durable Yjs sync", "WebRTC voice & video", "Local Docker ready"].map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5">
              <Check size={13} className="text-primary" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
