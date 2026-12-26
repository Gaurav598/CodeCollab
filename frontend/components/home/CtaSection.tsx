"use client";

import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export function CtaSection() {
  const ref = useScrollReveal(0.06);

  return (
    <section
      id="cta"
      ref={ref as React.RefObject<HTMLElement>}
      className="relative z-10 overflow-hidden py-16 sm:py-24"
      aria-labelledby="cta-heading"
    >
      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-6 rounded-[40px] blur-[60px]"
          style={{
            background:
              "radial-gradient(ellipse at center, hsl(var(--primary) / 0.24) 0%, hsl(var(--accent) / 0.22) 55%, transparent 80%)",
          }}
        />

        <div className="cc-section-hidden cc-beam-frame shadow-[0_36px_90px_-20px_rgba(0,0,0,0.75)]" data-reveal-delay="1">
          <div className="cc-beam-inner relative overflow-hidden bg-card/90 px-6 py-16 text-center backdrop-blur-2xl sm:px-12 sm:py-24">
            <div className="pointer-events-none absolute inset-0 cc-dot-surface opacity-45 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_50%,#000_30%,transparent_100%)]" />

            <div className="relative z-10">
              <div className="cc-eyebrow mx-auto mb-7 w-fit">
                <Sparkles size={12} />
                Self-hostable · Open stack
              </div>

              <h2
                id="cta-heading"
                className="font-bold tracking-tight text-foreground"
                style={{ fontSize: "clamp(2.4rem, 5.2vw, 4.4rem)", lineHeight: 1.04, letterSpacing: "-0.04em" }}
              >
                Build faster,{" "}
                <span className="cc-gradient-text">in one room.</span>
              </h2>

              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Spin up a collaborative workspace in seconds, share the invite code, and edit, call, review, and run code together effortlessly.
              </p>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                <Link
                  id="cta-create-room"
                  href="/register"
                  className="cc-btn-primary group inline-flex items-center gap-2.5 rounded-xl px-8 py-4 text-[15px] font-bold"
                >
                  Create a Room
                  <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  id="cta-sign-in"
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface/80 px-8 py-4 text-[15px] font-semibold text-foreground backdrop-blur-md transition hover:-translate-y-0.5 hover:border-primary/45 hover:bg-muted"
                >
                  Sign in
                </Link>
              </div>

              <div className="mt-12 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-muted-foreground">
                {["7 execution runtimes", "Spotlight & Code History", "AI inline diff preview", "Folders & GitHub sync", "1-time WS tickets"].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-surface/65 px-3.5 py-1.5"
                  >
                    <Check size={13} className="text-primary" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
