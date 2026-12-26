"use client";

import { useEffect, useState } from "react";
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
  },
  {
    number: "02",
    title: "Invite Your Team",
    description: "Share the link — approve collaborators from the waiting room as editors or read-only viewers.",
    Icon: Users,
    detail: "Approval queue · Live presence",
  },
  {
    number: "03",
    title: "Collaborate Live",
    description: "Edit simultaneously with Yjs CRDT sync, live cursors, room chat, screen share, and video calls.",
    Icon: Zap,
    detail: "Yjs CRDT · Optimistic MongoDB snapshots",
  },
  {
    number: "04",
    title: "Run Your Code",
    description: "Compile and execute C, C++, Java, Python, JavaScript, TypeScript, and Go in isolated containers.",
    Icon: Play,
    detail: "7 languages · Timeout & resource limits",
  },
  {
    number: "05",
    title: "Save & Iterate",
    description: "Bookmark personal code snapshots, download files, or run AI reviews without leaving the editor.",
    Icon: CheckCircle2,
    detail: "Saved snapshots · AI gateway",
  },
] as const;

export function FeatureWorkflow() {
  const ref = useScrollReveal(0.06);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveStep((s) => (s + 1) % STEPS.length);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  const current = STEPS[activeStep];
  const ActiveIcon = current.Icon;

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      className="relative z-10 border-t border-border/60 py-20 sm:py-28"
      aria-labelledby="workflow-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="cc-section-hidden mb-16 grid items-center gap-12 lg:grid-cols-2 lg:gap-10" data-reveal-delay="1">
          <div className="max-w-xl">
            <div className="cc-eyebrow mb-4 w-fit">How it works</div>
            <h2
              id="workflow-heading"
              className="font-semibold tracking-tight text-foreground"
              style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.75rem)", lineHeight: 1.1, letterSpacing: "-0.03em" }}
            >
              One workspace for the entire pairing session.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Shared Monaco editor, live cursors, room chat, WebRTC calls, screen sharing, and multi-language execution
              — synchronized inside a single room with zero context switching.
            </p>
          </div>
          <div className="relative overflow-hidden">
            <WorkspaceVisual />
          </div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px] xl:gap-14">
          <div className="cc-section-hidden divide-y divide-border/60 rounded-xl border border-border bg-card" data-reveal-delay="2">
            {STEPS.map((step, i) => {
              const isActive = activeStep === i;
              const StepIcon = step.Icon;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStep(i)}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex w-full items-start gap-4 p-4 text-left transition-colors ${
                    isActive ? "bg-surface" : "hover:bg-surface/50"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      isActive
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    <StepIcon size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-[10px] font-semibold ${isActive ? "text-primary" : "text-muted-foreground/70"}`}>
                        {step.number}
                      </span>
                      <span className={`text-sm font-semibold ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                        {step.title}
                      </span>
                    </div>
                    {isActive && (
                      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="cc-section-hidden sticky top-24 overflow-hidden rounded-xl border border-border bg-card shadow-elevated" data-reveal-delay="3">
            <div className="flex items-center gap-3 border-b border-border bg-surface px-5 py-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                <ActiveIcon size={16} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                  Step {current.number}
                </p>
                <p className="truncate text-sm font-semibold text-foreground">{current.title}</p>
              </div>
              <span className="cc-live-dot ml-auto h-2 w-2 rounded-full bg-success" />
            </div>

            <div className="p-5">
              <p className="text-sm leading-relaxed text-muted-foreground">{current.description}</p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-[11px] text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                {current.detail}
              </div>

              <div className="mt-5 h-1 overflow-hidden rounded-full bg-muted">
                <div
                  key={activeStep}
                  className="h-full rounded-full bg-primary"
                  style={{ animation: "progress-fill 3s linear both" }}
                />
              </div>

              <div className="mt-4 flex items-center justify-center gap-1.5">
                {STEPS.map((s, i) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => setActiveStep(i)}
                    aria-label={`Go to step ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      activeStep === i ? "w-6 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground/50"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
