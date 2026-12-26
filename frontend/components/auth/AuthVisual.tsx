"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Code2 } from "lucide-react";

const CODE_SNIPPETS = [
  {
    lang: "TypeScript",
    accent: "text-sky-400",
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
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden border-r border-border bg-surface p-10">
      <div className="pointer-events-none absolute inset-0 cc-grid-surface opacity-50 [mask-image:radial-gradient(ellipse_80%_80%_at_30%_30%,#000_40%,transparent_100%)]" />
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full blur-[110px]"
        style={{ background: "hsl(var(--primary) / 0.16)" }}
      />

      <div className="relative z-10 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
          <Code2 size={16} strokeWidth={2.4} />
        </span>
        <span className="text-base font-semibold tracking-tight text-foreground">CodeCollab</span>
      </div>

      <div className="relative z-10 my-auto space-y-4">
        {CODE_SNIPPETS.map((snippet, i) => (
          <motion.div
            key={snippet.lang}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }}
            className={`max-w-md rounded-xl border border-border bg-card p-4 shadow-elevated ${
              i === 1 ? "ml-12" : ""
            }`}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-border" />
                <span className="h-2 w-2 rounded-full bg-border" />
                <span className="h-2 w-2 rounded-full bg-border" />
              </div>
              <span className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${snippet.accent}`}>
                {snippet.lang}
              </span>
            </div>
            <pre className="m-0 overflow-x-auto font-mono text-[12px] leading-relaxed text-card-foreground/90">
              <code>{snippet.code}</code>
            </pre>
          </motion.div>
        ))}
      </div>

      <div className="relative z-10 max-w-md">
        <p className="text-sm font-medium leading-relaxed text-foreground">
          “Real-time CRDT editing, voice/video calls, and multi-language execution in one focused workspace.”
        </p>
        <p className="mt-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          Yjs · Monaco · Spring Boot · WebRTC
        </p>
      </div>
    </div>
  );
}
