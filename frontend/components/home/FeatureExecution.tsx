"use client";

import { useEffect, useState } from "react";
import { Check, Terminal } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const LANGUAGES = [
  { name: "Python",     ext: ".py",   cmd: "python3 main.py" },
  { name: "TypeScript", ext: ".ts",   cmd: "node --experimental-strip-types main.ts" },
  { name: "JavaScript", ext: ".js",   cmd: "node main.js" },
  { name: "Java",       ext: ".java", cmd: "javac Main.java && java Main" },
  { name: "C++",        ext: ".cpp",  cmd: "g++ -std=c++20 -O2 main.cpp && ./main" },
  { name: "C",          ext: ".c",    cmd: "gcc -O2 main.c && ./main" },
  { name: "Go",         ext: ".go",   cmd: "go build main.go && ./main" },
] as const;

const OUTPUTS: Record<(typeof LANGUAGES)[number]["name"], string[]> = {
  Python:     ["fibonacci(10) = 55", "fibonacci(20) = 6765", "Completed in 38ms · Exit 0"],
  TypeScript: ["Typed payload validated: ok", "Sum: 5050", "Completed in 62ms · Exit 0"],
  JavaScript: ["Promise.all resolved: [55, 6765]", "Completed in 29ms · Exit 0"],
  Java:       ["Result: [1, 1, 2, 3, 5, 8, 13]", "Completed in 240ms · Exit 0"],
  "C++":      ["Vector sum: 10000", "Sorted in 0.003ms", "Completed in 74ms · Exit 0"],
  C:          ["Allocated 1024 bytes", "Checksum: 0x9f2a", "Completed in 41ms · Exit 0"],
  Go:         ["Workers finished: 4/4", "Completed in 118ms · Exit 0"],
};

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
      timers.push(setTimeout(() => setVisibleLines(i + 1), 220 + i * 240));
    });
    timers.push(setTimeout(() => setLangIdx((i) => (i + 1) % LANGUAGES.length), 3200));
    return () => timers.forEach(clearTimeout);
  }, [langIdx, lines]);

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      className="relative z-10 border-t border-border/60 py-20 sm:py-28"
      aria-labelledby="execution-heading"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="cc-section-hidden mx-auto mb-10 max-w-2xl text-center" data-reveal-delay="1">
          <div className="cc-eyebrow mx-auto mb-4 w-fit">Execution Engine</div>
          <h2
            id="execution-heading"
            className="font-semibold tracking-tight text-foreground"
            style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.75rem)", lineHeight: 1.1, letterSpacing: "-0.03em" }}
          >
            Compile and run in 7 languages.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Bundled local Docker runner out of the box — swap to an isolated remote sandbox in production via one env variable.
          </p>
        </div>

        <div className="cc-section-hidden mb-6 flex flex-wrap items-center justify-center gap-1.5" data-reveal-delay="2">
          {LANGUAGES.map((l, i) => {
            const active = i === langIdx;
            return (
              <button
                key={l.name}
                type="button"
                onClick={() => setLangIdx(i)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                }`}
              >
                {l.name}
              </button>
            );
          })}
        </div>

        <div className="cc-section-hidden overflow-hidden rounded-xl border border-border bg-[#0c0d10] shadow-elevated" data-reveal-delay="3">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#121318] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
              <Terminal size={13} className="text-primary" />
              <span className="font-mono">execution-service</span>
              <span className="text-zinc-600">/</span>
              <span className="font-mono text-zinc-400">main{lang.ext}</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-400">
              <Check size={10} />
              Exit 0
            </span>
          </div>

          <div className="min-h-[150px] p-5 font-mono text-[12.5px] leading-6">
            <div className="flex items-center gap-2 text-zinc-300">
              <span className="text-primary">$</span>
              <span>{lang.cmd}</span>
            </div>
            <div className="mt-2 space-y-0.5">
              {lines.slice(0, visibleLines).map((line, idx) => (
                <div
                  key={`${lang.name}-${idx}`}
                  style={{ animation: "terminal-line-in 0.16s ease both" }}
                  className={line.startsWith("Completed") ? "pt-1 text-emerald-400" : "text-zinc-200"}
                >
                  {line}
                </div>
              ))}
              {visibleLines < lines.length && (
                <span className="cc-cursor-blink inline-block h-4 w-1.5 bg-primary align-middle" />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
