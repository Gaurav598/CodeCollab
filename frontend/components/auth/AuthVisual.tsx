"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

const CODE_SNIPPETS = [
  {
    lang: "TypeScript",
    accent: "text-sky-400",
    dot: "#38b2ff",
    code: `const doc = new Y.Doc();
const provider = new WebsocketProvider(
  syncUrl,
  \`sync?roomId=\${roomId}&fileId=\${fileId}\`,
  doc
);`,
  },
  {
    lang: "Python",
    accent: "text-emerald-400",
    dot: "#0aebc9",
    code: `def fibonacci(n: int) -> int:
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a`,
  },
];

export function AuthVisual() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="h-full w-full border-r border-border bg-surface" />;
  }

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden border-r border-border/80 bg-surface p-10 xl:p-12">
      <div className="cc-grid-pan pointer-events-none absolute inset-0 cc-grid-surface opacity-65 [mask-image:radial-gradient(ellipse_85%_85%_at_35%_35%,#000_40%,transparent_100%)]" />
      <div
        className="cc-aurora-a pointer-events-none absolute -top-28 -left-24 h-[460px] w-[460px] rounded-full blur-[115px]"
        style={{ background: "hsl(var(--primary) / 0.28)" }}
      />
      <div
        className="cc-aurora-b pointer-events-none absolute -bottom-24 -right-24 h-[460px] w-[460px] rounded-full blur-[120px]"
        style={{ background: "hsl(var(--accent) / 0.28)" }}
      />

      <div className="relative z-10">
        <Link href="/" className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BrandLogo size="md" subtitle="Collaborative IDE" />
        </Link>
      </div>

      <div className="relative z-10 my-auto space-y-5">
        {CODE_SNIPPETS.map((snippet, i) => (
          <motion.div
            key={snippet.lang}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ duration: 0.55, delay: i * 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`cc-glass-card max-w-md rounded-2xl p-5 ${
              i === 1 ? "ml-10 cc-float-pill-alt" : "cc-float-pill"
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
              </div>
              <span className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider ${snippet.accent}`}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: snippet.dot }} />
                {snippet.lang}
              </span>
            </div>
            <pre className="m-0 overflow-x-auto font-mono text-[12.5px] leading-relaxed text-card-foreground/95">
              <code>{snippet.code}</code>
            </pre>
          </motion.div>
        ))}
      </div>

      <div className="relative z-10 max-w-md">
        <p className="text-base font-semibold leading-relaxed text-foreground">
          “Real-time CRDT editing, voice/video calls, and 7-language execution in one focused room.”
        </p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
          Yjs · Monaco · Spring Boot · WebRTC
        </p>
      </div>
    </div>
  );
}
