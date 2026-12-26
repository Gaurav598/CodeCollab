"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Rocket, Users, Zap, Play, CheckCircle2 } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { WorkspaceVisual } from "./FeatureWorkspace";

const STEPS = [
  {
    number: "01",
    title: "Create a Room",
    description: "Spin up a multi-file workspace with an invite code and owner/editor/viewer access controls.",
    Icon: Rocket,
    detail: "room/Xk7mQ2pP · Private · RBAC",
    tint: "from-primary/15 to-transparent text-primary border-primary/35",
  },
  {
    number: "02",
    title: "Invite Your Team",
    description: "Share the link — approve collaborators from the waiting room as editors or read-only viewers.",
    Icon: Users,
    detail: "Approval queue · Live presence",
    tint: "from-accent/15 to-transparent text-accent border-accent/35",
  },
  {
    number: "03",
    title: "Collaborate Live",
    description: "Edit simultaneously with Yjs CRDT sync, live cursors, room chat, screen share, and video calls.",
    Icon: Zap,
    detail: "Yjs CRDT · Durable MongoDB snapshots",
    tint: "from-plasma/15 to-transparent text-plasma border-plasma/35",
  },
  {
    number: "04",
    title: "Run Your Code",
    description: "Compile and execute C, C++, Java, Python, JavaScript, TypeScript, and Go right inside Docker.",
    Icon: Play,
    detail: "7 languages · Timeout & resource caps",
    tint: "from-success/15 to-transparent text-success border-success/35",
  },
  {
    number: "05",
    title: "Save & Iterate",
    description: "Bookmark personal code checkpoints, download files, or run AI reviews without leaving the editor.",
    Icon: CheckCircle2,
    detail: "Saved snapshots · AI gateway",
    tint: "from-warning/15 to-transparent text-warning border-warning/35",
  },
] as const;

export function FeatureWorkflow() {
  const ref = useScrollReveal(0.06);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveStep((s) => (s + 1) % STEPS.length);
    }, 3400);
    return () => clearInterval(id);
  }, []);

  const current = STEPS[activeStep];
  const ActiveIcon = current.Icon;

  return (
    <section
      id="workflow"
      ref={ref as React.RefObject<HTMLElement>}
      className="relative z-10 py-16 sm:py-20"
      aria-labelledby="workflow-heading"
    >
      <div className="cc-divider mx-auto mb-14 max-w-6xl" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="cc-section-hidden mb-14 grid items-center gap-12 lg:grid-cols-[0.95fr_1.15fr] lg:gap-12" data-reveal-delay="1">
          <div className="max-w-xl">
            <div className="cc-eyebrow mb-5 w-fit">How it works</div>
            <h2
              id="workflow-heading"
              className="font-bold tracking-tight text-foreground"
              style={{ fontSize: "clamp(2.2rem, 4vw, 3.4rem)", lineHeight: 1.07, letterSpacing: "-0.035em" }}
            >
              One room for the{" "}
              <span className="cc-gradient-text-static">entire session.</span>
            </h2>
            <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
              Shared Monaco editor, live cursors, room chat, WebRTC video, screen sharing, and 7-language execution
              — synchronized seamlessly with zero tab switching.
            </p>
          </div>
          <motion.div
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 240, damping: 24 }}
            className="relative"
          >
            <WorkspaceVisual />
          </motion.div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[1fr_410px] xl:gap-14">
          <div className="cc-section-hidden flex flex-col gap-2.5 h-[560px] sm:h-[520px] lg:h-[504px] overflow-hidden" data-reveal-delay="2">
            {STEPS.map((step, i) => {
              const isActive = activeStep === i;
              const StepIcon = step.Icon;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStep(i)}
                  aria-current={isActive ? "step" : undefined}
                  className={`group relative flex w-full shrink-0 items-start gap-4 overflow-hidden rounded-2xl border p-5 text-left transition-[height,background-color,border-color,box-shadow] duration-300 ease-out ${
                    isActive
                      ? "cc-glass-card h-[142px] sm:h-[126px] lg:h-[124px] border-primary/45 shadow-[0_14px_40px_-14px_hsl(var(--primary)/0.3)]"
                      : "h-[84px] border-border/60 bg-card/35 hover:border-border hover:bg-card/65"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeStepGlow"
                      transition={{ type: "spring", stiffness: 320, damping: 28 }}
                      className="pointer-events-none absolute inset-y-3 left-0 w-1 rounded-full"
                      style={{ background: "linear-gradient(180deg, hsl(var(--primary)), hsl(var(--accent)))" }}
                    />
                  )}
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br transition-transform duration-300 ${
                      isActive ? `${step.tint} scale-105` : "border-border bg-surface text-muted-foreground group-hover:scale-105"
                    }`}
                  >
                    <StepIcon size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className={`font-mono text-xs font-bold ${isActive ? "text-primary" : "text-muted-foreground/70"}`}>
                        {step.number}
                      </span>
                      <span className={`truncate text-base font-semibold ${isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}>
                        {step.title}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 line-clamp-3 sm:line-clamp-2 text-sm leading-relaxed text-muted-foreground transition-opacity duration-200 ${
                        isActive ? "opacity-100 delay-75" : "pointer-events-none opacity-0"
                      }`}
                    >
                      {step.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="cc-section-hidden sticky top-24" data-reveal-delay="3">
            <div className="cc-beam-frame shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
              <div className="cc-beam-inner overflow-hidden bg-card/95 backdrop-blur-xl">
                <div className="flex items-center gap-3.5 border-b border-border/80 bg-surface/80 px-6 py-4">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl border bg-gradient-to-br ${current.tint}`}>
                    <ActiveIcon size={19} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-primary">
                      Step {current.number} / 05
                    </p>
                    <p className="truncate text-base font-bold text-foreground">{current.title}</p>
                  </div>
                  <span className="cc-live-dot ml-auto h-2.5 w-2.5 rounded-full bg-success" />
                </div>

                <div className="p-6">
                  <div className="h-[148px] sm:h-[132px] overflow-hidden">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={current.number}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <p className="text-[15px] leading-relaxed text-muted-foreground">{current.description}</p>
                        <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 font-mono text-xs font-medium text-foreground">
                          <span className="h-2 w-2 rounded-full bg-primary" />
                          {current.detail}
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  <div className="mt-7 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      key={activeStep}
                      className="h-full rounded-full"
                      style={{
                        background: "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--plasma)))",
                        animation: "progress-fill 3.4s linear both",
                      }}
                    />
                  </div>

                  <div className="mt-5 flex items-center justify-center gap-2">
                    {STEPS.map((s, i) => (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => setActiveStep(i)}
                        aria-label={`Go to step ${i + 1}`}
                        className={`h-2 rounded-full transition-all duration-300 ${
                          activeStep === i
                            ? "w-8 bg-primary"
                            : "w-2 bg-border hover:bg-muted-foreground/60"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
