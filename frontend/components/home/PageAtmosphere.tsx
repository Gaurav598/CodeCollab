const PARTICLES = [
  { left: "10%", top: "20%", size: 2.5, delay: "0s", dur: "6.4s", color: "hsl(var(--primary) / 0.55)" },
  { left: "26%", top: "70%", size: 2, delay: "1.4s", dur: "7.2s", color: "hsl(var(--plasma) / 0.5)" },
  { left: "44%", top: "24%", size: 2, delay: "0.7s", dur: "6.8s", color: "hsl(var(--accent) / 0.45)" },
  { left: "62%", top: "76%", size: 2.5, delay: "2.1s", dur: "7.4s", color: "hsl(var(--primary) / 0.45)" },
  { left: "78%", top: "28%", size: 2, delay: "1.1s", dur: "6.2s", color: "hsl(var(--plasma) / 0.45)" },
  { left: "89%", top: "62%", size: 2.5, delay: "0.4s", dur: "7.8s", color: "hsl(var(--accent) / 0.4)" },
] as const;

export function PageAtmosphere() {
  return (
    <div className="cc-page-atmosphere" aria-hidden="true" role="presentation">
      <div className="cc-grid-pan absolute inset-0 cc-grid-surface opacity-70 [mask-image:radial-gradient(ellipse_88%_68%_at_50%_10%,#000_40%,transparent_100%)]" />

      {/* Subtle warm copper-amber light pool */}
      <div
        className="cc-aurora-a absolute -top-48 left-[14%] h-[560px] w-[720px] rounded-full blur-[140px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--primary) / 0.16) 0%, hsl(var(--plasma) / 0.07) 48%, transparent 74%)",
        }}
      />

      {/* Quiet cool slate balance pool */}
      <div
        className="cc-aurora-b absolute top-[12%] -right-32 h-[540px] w-[620px] rounded-full blur-[145px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--accent) / 0.12) 0%, transparent 68%)",
        }}
      />

      <div
        className="cc-aurora-c absolute bottom-[-18%] left-[30%] h-[480px] w-[780px] rounded-full blur-[150px]"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--plasma) / 0.08) 0%, hsl(var(--primary) / 0.05) 52%, transparent 75%)",
        }}
      />

      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="cc-particle absolute rounded-full"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            background: p.color,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        />
      ))}
    </div>
  );
}
