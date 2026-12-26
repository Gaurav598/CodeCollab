"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Terminal, Code2, Shield, Cpu, CheckCircle2 } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const LANGUAGES = [
  { name: "Python",     ext: ".py",   dot: "#3b82f6", cmd: "python3 main.py" },
  { name: "TypeScript", ext: ".ts",   dot: "#60a5fa", cmd: "node --experimental-strip-types main.ts" },
  { name: "JavaScript", ext: ".js",   dot: "#eab308", cmd: "node main.js" },
  { name: "Java",       ext: ".java", dot: "#94a3b8", cmd: "javac Main.java && java Main" },
  { name: "C++",        ext: ".cpp",  dot: "#818cf8", cmd: "g++ -std=c++20 -O2 main.cpp && ./main" },
  { name: "C",          ext: ".c",    dot: "#9ca3af", cmd: "gcc -O2 main.c && ./main" },
  { name: "Go",         ext: ".go",   dot: "#37ae62", cmd: "go build main.go && ./main" },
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
  { label: "Docker PTY", Icon: Cpu },
  { label: "Live Output", Icon: CheckCircle2 },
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
      className="relative z-10 py-16 sm:py-20"
      aria-labelledby="execution-heading"
    >
      <div className="cc-divider mx-auto mb-14 max-w-6xl" />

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
            Interactive PTY terminal inside Docker works out of the box on any device — swap to an isolated remote sandbox in production via one env var.
          </p>
        </div>

        <div className="cc-section-hidden relative mb-10 hidden items-center justify-between gap-2 sm:flex" data-reveal-delay="2">
          <div className="pointer-events-none absolute left-10 right-10 top-1/2 h-px -translate-y-1/2 overflow-hidden bg-border">
            <span
              className="cc-packet absolute top-1/2 h-[2px] w-16 -translate-y-1/2 rounded-full"
              style={{ background: "linear-gradient(90deg, transparent, hsl(var(--primary)), transparent)" }}
            />
          </div>
          {PIPELINE.map(({ label, Icon }) => (
            <div
              key={label}
              className="cc-glass-card relative z-10 flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-foreground"
            >
              <Icon size={14} className="text-primary" />
              {label}
            </div>
          ))}
        </div>

        <div className="cc-section-hidden mb-7 flex flex-wrap items-center justify-center gap-1.5" data-reveal-delay="2">
          {LANGUAGES.map((l, i) => {
            const active = i === langIdx;
            return (
              <button
                key={l.name}
                type="button"
                onClick={() => setLangIdx(i)}
                className={`relative inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors sm:text-[13px] ${
                  active
                    ? "border-transparent text-foreground"
                    : "border-border bg-card/55 text-muted-foreground hover:text-foreground"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeLangPill"
                    transition={{ type: "spring", stiffness: 360, damping: 32 }}
                    className="absolute inset-0 -z-0 rounded-lg border border-primary/40 bg-primary/12"
                  />
                )}
                <span className="relative z-10 h-2 w-2 rounded-full" style={{ background: l.dot }} />
                <span className="relative z-10">{l.name}</span>
              </button>
            );
          })}
        </div>

        <div className="cc-section-hidden cc-beam-frame shadow-[0_26px_70px_-20px_rgba(0,0,0,0.7)]" data-reveal-delay="3">
          <div className="cc-beam-inner overflow-hidden bg-[#0f1012]">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#14161a] px-5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#d8dbe2]">
                <Terminal size={13} className="text-[#3b82f6]" />
                <span className="font-mono">execution-service</span>
                <span className="text-[#4b505a]">/</span>
                <span className="font-mono" style={{ color: lang.dot }}>
                  main{lang.ext}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-[#44a675]/30 bg-[#44a675]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#6ec295]">
                <Check size={10} />
                Exit 0
              </span>
            </div>

            <div className="h-[196px] overflow-hidden p-6 font-mono text-[13px] leading-7">
              <div className="flex items-center gap-2.5 overflow-x-auto whitespace-nowrap text-[#d8dbe2]">
                <span className="shrink-0 font-semibold text-[#3b82f6]">$</span>
                <span>{lang.cmd}</span>
              </div>
              <div className="mt-3 h-[108px] space-y-1 overflow-hidden">
                {lines.slice(0, visibleLines).map((line, idx) => (
                  <div
                    key={`${lang.name}-${idx}`}
                    style={{ animation: "terminal-line-in 0.2s ease both" }}
                    className={`truncate ${line.startsWith("Completed") ? "pt-1.5 text-[#6ec295]" : "text-[#e2e4e9]"}`}
                  >
                    {line}
                  </div>
                ))}
                {visibleLines < lines.length && (
                  <span className="cc-cursor-blink inline-block h-4 w-1.5 bg-[#3b82f6] align-middle" />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
