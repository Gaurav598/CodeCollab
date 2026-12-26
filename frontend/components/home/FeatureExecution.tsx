"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Terminal, Code2, Shield, Cpu, CheckCircle2 } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const LANGUAGES = [
  { name: "Python",     ext: ".py",   dot: "#38b2ff", cmd: "python3 main.py" },
  { name: "TypeScript", ext: ".ts",   dot: "#60a5fa", cmd: "node --experimental-strip-types main.ts" },
  { name: "JavaScript", ext: ".js",   dot: "#facc15", cmd: "node main.js" },
  { name: "Java",       ext: ".java", dot: "#fb923c", cmd: "javac Main.java && java Main" },
  { name: "C++",        ext: ".cpp",  dot: "#a78bfa", cmd: "g++ -std=c++20 -O2 main.cpp && ./main" },
  { name: "C",          ext: ".c",    dot: "#22d3ee", cmd: "gcc -O2 main.c && ./main" },
  { name: "Go",         ext: ".go",   dot: "#2dd4bf", cmd: "go build main.go && ./main" },
] as const;

const OUTPUTS: Record<(typeof LANGUAGES)[number]["name"], string[]> = {
  Python:     ["fibonacci(10) = 55", "fibonacci(20) = 6765", "Completed · Exit 0"],
  TypeScript: ["Typed payload validated: ok", "Sum: 5050", "Completed · Exit 0"],
  JavaScript: ["Promise.all resolved: [55, 6765]", "Completed · Exit 0"],
  Java:       ["Result: [1, 1, 2, 3, 5, 8, 13]", "Completed · Exit 0"],
  "C++":      ["Vector sum: 10000", "Sorted in memory", "Completed · Exit 0"],
  C:          ["Allocated 1024 bytes", "Checksum: 0x9f2a", "Completed · Exit 0"],
  Go:         ["Workers finished: 4/4", "Completed · Exit 0"],
};

const PIPELINE = [
  { label: "Editor", Icon: Code2 },
  { label: "RBAC + Quotas", Icon: Shield },
  { label: "Docker Runner", Icon: Cpu },
  { label: "Stream Output", Icon: CheckCircle2 },
] as const;

export function FeatureExecution() {
  const ref = useScrollReveal(0.06);
  const [langIdx, setLangIdx] = useState(0);
  const [visibleLines, setVisibleLines] = useState(0);

  const lang = LANGUAGES[langIdx];
  const lines = OUTPUTS[lang.name];

  useEffect(() => {
    setVisibleLines(0);
    const timers: ReturnType<typeof setTimeout>[] = [];
    lines.forEach((_, i) => {
      timers.push(setTimeout(() => setVisibleLines(i + 1), 220 + i * 260));
    });
    timers.push(setTimeout(() => setLangIdx((i) => (i + 1) % LANGUAGES.length), 3400));
    return () => timers.forEach(clearTimeout);
  }, [langIdx, lines]);

  return (
    <section
      id="execution"
      ref={ref as React.RefObject<HTMLElement>}
      className="relative z-10 py-24 sm:py-32"
      aria-labelledby="execution-heading"
    >
      <div className="cc-divider mx-auto mb-20 max-w-6xl" />

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="cc-section-hidden mx-auto mb-12 max-w-2xl text-center" data-reveal-delay="1">
          <div className="cc-eyebrow mx-auto mb-5 w-fit">Execution Engine</div>
          <h2
            id="execution-heading"
            className="font-bold tracking-tight text-foreground"
            style={{ fontSize: "clamp(2.2rem, 4vw, 3.4rem)", lineHeight: 1.07, letterSpacing: "-0.035em" }}
          >
            Compile &amp; run in{" "}
            <span className="cc-gradient-text-static">7 languages.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Bundled local Docker runner works out of the box on any machine — swap to an isolated remote sandbox in production with one env var.
          </p>
        </div>

        {/* Animated execution pipeline */}
        <div className="cc-section-hidden relative mb-10 hidden items-center justify-between gap-2 sm:flex" data-reveal-delay="2">
          <div className="pointer-events-none absolute left-10 right-10 top-1/2 h-[2px] -translate-y-1/2 overflow-hidden rounded-full bg-border/80">
            <span
              className="cc-packet absolute top-1/2 h-2 w-16 -translate-y-1/2 rounded-full blur-[2px]"
              style={{ background: "linear-gradient(90deg, transparent, hsl(var(--primary)), hsl(var(--accent)), transparent)" }}
            />
          </div>
          {PIPELINE.map(({ label, Icon }) => (
            <div
              key={label}
              className="cc-glass-card relative z-10 flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-foreground"
            >
              <Icon size={15} className="text-primary" />
              {label}
            </div>
          ))}
        </div>

        {/* Sliding spring language selector */}
        <div className="cc-section-hidden mb-7 flex flex-wrap items-center justify-center gap-2" data-reveal-delay="2">
          {LANGUAGES.map((l, i) => {
            const active = i === langIdx;
            return (
              <button
                key={l.name}
                type="button"
                onClick={() => setLangIdx(i)}
                className={`relative inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                  active
                    ? "border-transparent text-foreground"
                    : "border-border/80 bg-card/55 text-muted-foreground hover:border-border hover:text-foreground"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeLangPill"
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    className="absolute inset-0 -z-0 rounded-xl border border-primary/45 bg-gradient-to-r from-primary/20 via-plasma/15 to-accent/20 shadow-[0_0_24px_-6px_hsl(var(--primary)/0.45)]"
                  />
                )}
                <span className="relative z-10 h-2 w-2 rounded-full" style={{ background: l.dot, boxShadow: `0 0 8px ${l.dot}` }} />
                <span className="relative z-10">{l.name}</span>
              </button>
            );
          })}
        </div>

        {/* Beam-bordered console */}
        <div className="cc-section-hidden cc-beam-frame shadow-[0_30px_80px_-20px_rgba(0,0,0,0.75)]" data-reveal-delay="3">
          <div className="cc-beam-inner overflow-hidden bg-[#070a14]">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0c1222] px-5 py-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-slate-200">
                <Terminal size={14} className="text-primary" />
                <span className="font-mono">execution-service</span>
                <span className="text-slate-600">/</span>
                <span className="font-mono" style={{ color: lang.dot }}>
                  main{lang.ext}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-300">
                <Check size={11} />
                Exit 0
              </span>
            </div>

            <div className="min-h-[175px] p-6 font-mono text-[13.5px] leading-7">
              <div className="flex items-center gap-2.5 text-slate-200">
                <span className="font-bold text-primary">$</span>
                <span>{lang.cmd}</span>
              </div>
              <div className="mt-3 space-y-1">
                {lines.slice(0, visibleLines).map((line, idx) => (
                  <div
                    key={`${lang.name}-${idx}`}
                    style={{ animation: "terminal-line-in 0.2s ease both" }}
                    className={line.startsWith("Completed") ? "pt-1.5 font-semibold text-emerald-300" : "text-slate-100"}
                  >
                    {line}
                  </div>
                ))}
                {visibleLines < lines.length && (
                  <span className="cc-cursor-blink inline-block h-4 w-2 bg-primary align-middle" />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
