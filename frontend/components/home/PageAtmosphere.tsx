const PARTICLES = [
  { left: "8%", top: "18%", size: 3, delay: "0s", dur: "5.2s", color: "hsl(var(--primary))" },
  { left: "22%", top: "68%", size: 2.5, delay: "1.4s", dur: "6.4s", color: "hsl(var(--accent))" },
  { left: "38%", top: "28%", size: 2, delay: "0.7s", dur: "5.8s", color: "hsl(var(--plasma))" },
  { left: "54%", top: "74%", size: 3, delay: "2.1s", dur: "6.8s", color: "hsl(var(--primary))" },
  { left: "67%", top: "22%", size: 2.5, delay: "1.1s", dur: "5.4s", color: "hsl(var(--accent))" },
  { left: "81%", top: "56%", size: 3, delay: "0.4s", dur: "7.2s", color: "hsl(var(--plasma))" },
  { left: "92%", top: "26%", size: 2, delay: "2.6s", dur: "6.0s", color: "hsl(var(--primary))" },
  { left: "14%", top: "84%", size: 2, delay: "1.9s", dur: "6.2s", color: "hsl(var(--plasma))" },
  { left: "74%", top: "82%", size: 2.5, delay: "0.9s", dur: "5.9s", color: "hsl(var(--accent))" },
  { left: "47%", top: "12%", size: 2, delay: "2.3s", dur: "6.6s", color: "hsl(var(--primary))" },
] as const;

export function PageAtmosphere() {
  return (
    <div className="cc-page-atmosphere" aria-hidden="true" role="presentation">
      {/* Animated panning grid with radial vignette */}
      <div className="cc-grid-pan absolute inset-0 cc-grid-surface opacity-70 [mask-image:radial-gradient(ellipse_90%_72%_at_50%_12%,#000_42%,transparent_100%)]" />

      {/* Top electric cyan aurora orb */}
      <div
        className="cc-aurora-a absolute -top-44 left-[12%] h-[600px] w-[760px] rounded-full blur-[125px] opacity-90 dark:opacity-100"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--primary) / 0.32) 0%, hsl(var(--plasma) / 0.14) 48%, transparent 74%)",
        }}
      />

      {/* Right vivid violet aurora orb */}
      <div
        className="cc-aurora-b absolute top-[6%] -right-32 h-[640px] w-[680px] rounded-full blur-[135px]"
        style={{
          background:
            "radial-gradient(circle at center, hsl(var(--accent) / 0.3) 0%, hsl(var(--plasma) / 0.1) 50%, transparent 74%)",
        }}
      />

      {/* Lower ambient blend orb */}
      <div
        className="cc-aurora-c absolute bottom-[-16%] left-[28%] h-[580px] w-[860px] rounded-full blur-[140px]"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--plasma) / 0.22) 0%, hsl(var(--accent) / 0.14) 48%, transparent 75%)",
        }}
      />

      {/* Top diagonal spotlight beam */}
      <div
        className="absolute -top-24 left-1/2 h-[480px] w-[1100px] -translate-x-1/2 opacity-60"
        style={{
          background:
            "conic-gradient(from 180deg at 50% 0%, transparent 142deg, hsl(var(--primary) / 0.16) 168deg, hsl(var(--plasma) / 0.12) 180deg, hsl(var(--accent) / 0.15) 194deg, transparent 220deg)",
          filter: "blur(42px)",
        }}
      />

      {/* Subtle floating energy particles */}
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
            boxShadow: `0 0 12px 2px ${p.color}`,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        />
      ))}
    </div>
  );
}
