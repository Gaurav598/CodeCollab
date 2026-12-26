export function DashboardBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none" aria-hidden="true">
      <div className="cc-grid-pan absolute inset-0 cc-grid-surface opacity-55 [mask-image:radial-gradient(ellipse_90%_58%_at_50%_0%,#000_42%,transparent_100%)]" />
      <div
        className="cc-aurora-a absolute -top-44 left-[10%] h-[460px] w-[660px] rounded-full blur-[140px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--primary) / 0.13) 0%, hsl(var(--plasma) / 0.05) 50%, transparent 74%)",
        }}
      />
      <div
        className="cc-aurora-b absolute top-[18%] -right-24 h-[420px] w-[500px] rounded-full blur-[145px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--accent) / 0.1) 0%, transparent 68%)",
        }}
      />
    </div>
  );
}
