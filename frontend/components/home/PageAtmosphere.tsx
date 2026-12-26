export function PageAtmosphere() {
  return (
    <div className="cc-page-atmosphere" aria-hidden="true" role="presentation">
      <div className="absolute inset-0 cc-grid-surface opacity-45 [mask-image:radial-gradient(ellipse_85%_60%_at_50%_0%,#000_55%,transparent_100%)]" />
      <div
        className="absolute -top-40 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full blur-[120px]"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--primary) / 0.16) 0%, hsl(var(--accent) / 0.08) 45%, transparent 72%)",
        }}
      />
    </div>
  );
}
