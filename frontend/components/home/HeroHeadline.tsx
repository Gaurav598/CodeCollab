"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { motion, AnimatePresence } from "framer-motion";

const CYCLE_WORDS = ["code", "debug", "review", "ship"] as const;

export function HeroHeadline() {
  const { isAuthenticated } = useAuthStore();
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setWordIdx((prev) => (prev + 1) % CYCLE_WORDS.length);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative z-10">
      <div className="cc-hero-enter cc-hero-enter-d1 mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 backdrop-blur-sm">
        <span className="cc-live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
        <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
          CRDT sync · 7 runtimes · WebRTC video
        </span>
      </div>

      <h1
        className="cc-hero-enter cc-hero-enter-d2 font-semibold text-foreground"
        style={{
          fontSize: "clamp(2.5rem, 4.6vw, 4.5rem)",
          lineHeight: 1.05,
          letterSpacing: "-0.035em",
        }}
      >
        <span className="block">Where engineers</span>
        <span className="relative flex items-baseline" style={{ minHeight: "1.1em" }}>
          <AnimatePresence mode="wait">
            <motion.span
              key={wordIdx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="inline-block text-primary"
            >
              {CYCLE_WORDS[wordIdx]}
            </motion.span>
          </AnimatePresence>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {CYCLE_WORDS[wordIdx]}
          </span>
        </span>
        <span className="block">together.</span>
      </h1>

      <p className="cc-hero-enter cc-hero-enter-d3 mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-base">
        A high-precision collaborative IDE with conflict-free Yjs editing, durable MongoDB snapshots,
        isolated code execution in 7 languages, AI autocomplete, and live voice/video rooms.
      </p>

      <div className="cc-hero-enter cc-hero-enter-d4 mt-8 flex flex-wrap items-center gap-3">
        <Link
          id="hero-cta-create"
          href={isAuthenticated ? "/dashboard" : "/register"}
          className="group inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isAuthenticated ? "Open Workspace" : "Create a Room"}
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </Link>

        <Link
          id="hero-cta-dashboard"
          href={isAuthenticated ? "/dashboard" : "/login"}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isAuthenticated ? "View Rooms" : "Sign in"}
        </Link>
      </div>

      <div className="cc-hero-enter cc-hero-enter-d5 mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-5">
        <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground/70">
          Built on
        </span>
        {["Monaco Editor", "Yjs CRDT", "Spring Boot", "WebRTC"].map((tech) => (
          <span key={tech} className="text-xs font-medium text-muted-foreground">
            {tech}
          </span>
        ))}
      </div>
    </div>
  );
}
