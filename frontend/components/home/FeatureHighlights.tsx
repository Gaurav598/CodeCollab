import { Radio, History, Sparkles, GitBranch, ShieldCheck, Bell } from "lucide-react";

const FEATURES = [
  {
    Icon: Radio,
    title: "Spotlight Follow-me",
    description:
      "Broadcast your active file and cursor line over STOMP so teammates can follow along live with one click.",
  },
  {
    Icon: History,
    title: "Code History & Diff",
    description:
      "Automatic and labeled file snapshots with visual Split/Inline Monaco diffs and one-click CRDT restore.",
  },
  {
    Icon: Sparkles,
    title: "AI Inline Diff Preview",
    description:
      "Open the AI tab or type @ai in chat to inspect proposed edits side-by-side and Accept or Reject cleanly.",
  },
  {
    Icon: GitBranch,
    title: "Folders & GitHub Sync",
    description:
      "Organize nested folders with full context menus, import repos (≤25 code files), or push with a one-time PAT.",
  },
  {
    Icon: ShieldCheck,
    title: "Single-Use WS Tickets",
    description:
      "Yjs upgrades use 30-second Redis-backed tickets — no access JWTs in URLs, email-free tokens, scoped cookies.",
  },
  {
    Icon: Bell,
    title: "3-Way Resizable IDE & UX",
    description:
      "Unified top bar, resizable Explorer, AI/Chat/Video & Console panels, folder quick-actions, rounded tooltips, and click-to-read notifications.",
  },
] as const;

export function FeatureHighlights() {
  return (
    <section
      id="features"
      className="relative z-10 py-14 sm:py-16"
      aria-labelledby="features-heading"
    >
      <div className="cc-divider mx-auto mb-14 max-w-6xl" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <div className="cc-eyebrow mx-auto mb-4 w-fit">Platform Highlights</div>
          <h2
            id="features-heading"
            className="font-bold tracking-tight text-foreground"
            style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.8rem)", lineHeight: 1.1, letterSpacing: "-0.03em" }}
          >
            Built for real teams,{" "}
            <span className="cc-gradient-text-static">not just demos.</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Every workflow stays inside one keyboard-friendly room — backed by automated JUnit, Vitest, sync, and Playwright checks.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-card/75 p-5 transition-colors hover:border-primary/35 hover:bg-card"
            >
              <span className="mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                <Icon size={17} />
              </span>
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
