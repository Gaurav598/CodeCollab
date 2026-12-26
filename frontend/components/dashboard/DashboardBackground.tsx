export function DashboardBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none" aria-hidden="true">
      <div className="absolute inset-0 cc-grid-surface opacity-35 [mask-image:radial-gradient(ellipse_90%_55%_at_50%_0%,#000_50%,transparent_100%)]" />
      <div
        className="absolute -top-32 left-1/2 h-[420px] w-[860px] -translate-x-1/2 rounded-full blur-[120px]"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--primary) / 0.12) 0%, hsl(var(--accent) / 0.05) 55%, transparent 75%)",
        }}
      />
    </div>
  );
}
