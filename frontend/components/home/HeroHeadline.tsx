"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Terminal, Radio, ShieldCheck } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { motion, AnimatePresence } from "framer-motion";

const CYCLE_WORDS = ["code", "debug", "review", "ship"] as const;

const HIGHLIGHTS = [
  { label: "Yjs + 1-Time Tickets", Icon: Radio },
  { label: "AI Diff & History", Icon: Sparkles },
  { label: "7 Local Compilers", Icon: Terminal },
  { label: "RBAC + WebRTC", Icon: ShieldCheck },
] as const;

export function HeroHeadline() {
  const { isAuthenticated } = useAuthStore();
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setWordIdx((prev) => (prev + 1) % CYCLE_WORDS.length);
    }, 2600);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative z-10">
      <div className="cc-hero-enter cc-hero-enter-d1 mb-7 inline-flex w-fit items-center gap-2.5 rounded-full border border-primary/35 bg-card/65 px-4 py-1.5 shadow-[0_0_28px_-8px_hsl(var(--primary)/0.45)] backdrop-blur-xl">
        <span className="cc-live-dot h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
        <Sparkles size={12} className="text-primary" />
        <span className="text-xs font-semibold tracking-wide text-foreground/90">
          Next-gen collaborative IDE · Docker ready
        </span>
      </div>

      <h1
        className="cc-hero-enter cc-hero-enter-d2 font-bold text-foreground"
        style={{
          fontSize: "clamp(2.85rem, 5.4vw, 5.1rem)",
          lineHeight: 1.03,
          letterSpacing: "-0.04em",
        }}
      >
        <span className="block">Where engineers</span>
        <span className="relative flex items-baseline gap-3" style={{ minHeight: "1.12em" }}>
          <AnimatePresence mode="wait">
            <motion.span
              key={wordIdx}
              initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="cc-gradient-text inline-block pb-1"
            >
              {CYCLE_WORDS[wordIdx]}
            </motion.span>
          </AnimatePresence>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {CYCLE_WORDS[wordIdx]}
          </span>
        </span>
        <span className="block">together, live.</span>
      </h1>

      <p className="cc-hero-enter cc-hero-enter-d3 mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
        Real-time Yjs collaboration with Spotlight follow-me, GitHub import/push, time-travel diffs, AI inline previews, local execution in
        <span className="font-semibold text-foreground"> 7 languages</span>, and WebRTC calls — all in one room.
      </p>

      <div className="cc-hero-enter cc-hero-enter-d4 mt-9 flex flex-wrap items-center gap-3.5">
        <Link
          id="hero-cta-create"
          href={isAuthenticated ? "/dashboard" : "/register"}
          className="cc-btn-primary group inline-flex items-center gap-2.5 rounded-xl px-7 py-3.5 text-[15px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isAuthenticated ? "Open Workspace" : "Launch a Room"}
          <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
        </Link>

        <Link
          id="hero-cta-dashboard"
          href={isAuthenticated ? "/dashboard" : "/login"}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/65 px-7 py-3.5 text-[15px] font-semibold text-foreground backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-primary/45 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isAuthenticated ? "View Rooms" : "Sign in"}
        </Link>
      </div>

      <div className="cc-hero-enter cc-hero-enter-d5 mt-10 flex flex-wrap items-center gap-3">
        {HIGHLIGHTS.map(({ label, Icon }) => (
          <div
            key={label}
            className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/55 px-3.5 py-2 text-xs font-medium text-foreground/90 backdrop-blur-md transition hover:border-primary/40 hover:bg-card/80"
          >
            <Icon size={14} className="text-primary" />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}
