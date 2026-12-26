export function DashboardBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none" aria-hidden="true">
      <div className="cc-grid-pan absolute inset-0 cc-grid-surface opacity-55 [mask-image:radial-gradient(ellipse_92%_62%_at_50%_0%,#000_42%,transparent_100%)]" />
      <div
        className="cc-aurora-a absolute -top-40 left-[8%] h-[500px] w-[700px] rounded-full blur-[130px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--primary) / 0.24) 0%, hsl(var(--plasma) / 0.1) 50%, transparent 74%)",
        }}
      />
      <div
        className="cc-aurora-b absolute top-[12%] -right-24 h-[480px] w-[560px] rounded-full blur-[130px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--accent) / 0.22) 0%, hsl(var(--plasma) / 0.08) 52%, transparent 74%)",
        }}
      />
      <div
        className="cc-aurora-c absolute -bottom-32 left-[30%] h-[420px] w-[660px] rounded-full blur-[135px]"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--plasma) / 0.14) 0%, hsl(var(--accent) / 0.08) 52%, transparent 76%)",
        }}
      />
    </div>
  );
}
