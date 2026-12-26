"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Cpu, Radio, CheckCircle2 } from "lucide-react";

const LINE_H = 24;
const TOP_PAD = 14;

type Token = { text: string; color: string; typing?: true };

const CODE: Token[][] = [
  [
    { text: "def ", color: "#e08b5a" },
    { text: "fibonacci", color: "#e2e4e9" },
    { text: "(", color: "#9ba1ae" },
    { text: "n", color: "#deb05e" },
    { text: ": ", color: "#9ba1ae" },
    { text: "int", color: "#8faad4" },
    { text: ") -> ", color: "#9ba1ae" },
    { text: "int", color: "#8faad4" },
    { text: ":", color: "#9ba1ae" },
  ],
  [
    { text: "    ", color: "#d8dbe2" },
    { text: "if ", color: "#e08b5a" },
    { text: "n <= ", color: "#d8dbe2" },
    { text: "1", color: "#deb05e" },
    { text: ":", color: "#9ba1ae" },
  ],
  [
    { text: "        ", color: "#d8dbe2" },
    { text: "return ", color: "#e08b5a" },
    { text: "n", color: "#e2e4e9" },
  ],
  [
    { text: "    ", color: "#d8dbe2" },
    { text: "a", color: "#e2e4e9" },
    { text: ", ", color: "#9ba1ae" },
    { text: "b", color: "#e2e4e9" },
    { text: " = ", color: "#9ba1ae" },
    { text: "0", color: "#deb05e" },
    { text: ", ", color: "#9ba1ae" },
    { text: "1", color: "#deb05e" },
  ],
  [
    { text: "    ", color: "#d8dbe2" },
    { text: "for ", color: "#e08b5a" },
    { text: "_ ", color: "#9ba1ae" },
    { text: "in ", color: "#e08b5a" },
    { text: "range", color: "#8faad4" },
    { text: "(", color: "#9ba1ae" },
    { text: "2", color: "#deb05e" },
    { text: ", n + ", color: "#d8dbe2" },
    { text: "1", color: "#deb05e" },
    { text: "):", color: "#9ba1ae" },
  ],
  [
    { text: "        ", color: "#d8dbe2" },
    { text: "a", color: "#e2e4e9" },
    { text: ", ", color: "#9ba1ae" },
    { text: "b", color: "#e2e4e9" },
    { text: " = ", color: "#9ba1ae" },
    { text: "b", color: "#e2e4e9" },
    { text: ", ", color: "#9ba1ae" },
    { text: "a", color: "#e2e4e9" },
    { text: " + ", color: "#9ba1ae" },
    { text: "b", color: "#e2e4e9" },
  ],
  [
    { text: "    ", color: "#d8dbe2" },
    { text: "return ", color: "#e08b5a" },
    { text: "b", color: "#e2e4e9" },
  ],
  [{ text: "", color: "" }],
  [
    { text: "print", color: "#8faad4" },
    { text: "(", color: "#9ba1ae" },
    { text: "", color: "#9bc4a0", typing: true },
  ],
];

const CURSOR_SEQ = [
  { you: 3, alex: 8 },
  { you: 5, alex: 8 },
  { you: 2, alex: 8 },
  { you: 4, alex: 8 },
  { you: 6, alex: 8 },
];

const PRESENCE = [
  { initials: "YO", color: "#d8733d", label: "You" },
  { initials: "AL", color: "#6882b3", label: "Alex" },
  { initials: "SR", color: "#4e9d74", label: "Sara" },
];

const TYPING_TEXT = 'f"fib(10) = {fibonacci(10)}")';

function CursorBar({
  line,
  color,
  bg,
  label,
  blinkDelay = "0s",
}: {
  line: number;
  color: string;
  bg: string;
  label: string;
  blinkDelay?: string;
}) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0"
      style={{
        top: `${TOP_PAD + line * LINE_H}px`,
        height: `${LINE_H}px`,
        background: bg,
        transition: "top 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
        willChange: "top",
      }}
    >
      <div
        className="cc-cursor-blink absolute top-0 bottom-0 w-[1.5px]"
        style={{ left: "2.65rem", background: color, animationDelay: blinkDelay }}
      />
      <div
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-[#111214]"
        style={{ background: color }}
      >
        {label}
      </div>
    </div>
  );
}

export function HeroEditorMockup() {
  const [cursorStep, setCursorStep] = useState(0);
  const [typedText, setTypedText] = useState("");
  const cancelRef = useRef(false);

  const { you: youLine, alex: alexLine } = CURSOR_SEQ[cursorStep % CURSOR_SEQ.length];

  useEffect(() => {
    const id = setInterval(() => setCursorStep((s) => s + 1), 2400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    cancelRef.current = false;
    let timeout: ReturnType<typeof setTimeout>;
    function typeChar(idx: number) {
      if (cancelRef.current) return;
      setTypedText(TYPING_TEXT.slice(0, idx));
      if (idx < TYPING_TEXT.length) {
        timeout = setTimeout(() => typeChar(idx + 1), 62);
      } else {
        timeout = setTimeout(() => erase(TYPING_TEXT.length), 2400);
      }
    }
    function erase(idx: number) {
      if (cancelRef.current) return;
      setTypedText(TYPING_TEXT.slice(0, idx));
      if (idx > 0) {
        timeout = setTimeout(() => erase(idx - 1), 32);
      } else {
        timeout = setTimeout(() => typeChar(0), 650);
      }
    }
    timeout = setTimeout(() => typeChar(0), 900);
    return () => {
      cancelRef.current = true;
      clearTimeout(timeout);
    };
  }, []);

  return (
    <motion.div
      className="relative w-full select-none pt-6 pb-8"
      aria-hidden="true"
      whileHover={{ scale: 1.012 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      <div
        className="pointer-events-none absolute -inset-6 rounded-[28px] blur-[50px]"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 38% 42%, hsl(var(--primary) / 0.18) 0%, hsl(var(--accent) / 0.12) 60%, transparent 88%)",
        }}
      />

      <div className="cc-beam-frame relative shadow-[0_28px_72px_-18px_rgba(0,0,0,0.72)]">
        <div className="cc-beam-inner overflow-hidden bg-[#0f1012]">
          <div className="flex items-center gap-3 border-b border-white/[0.07] bg-[#14161a] px-4 py-2.5">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#e06c65]/85" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#deb05e]/85" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#5ea87d]/85" />
            </div>

            <div className="flex items-center gap-2 rounded border border-white/[0.07] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#d8dbe2]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e07b42]" />
              solution.py
            </div>

            <div className="ml-auto flex items-center">
              {PRESENCE.map((p, i) => (
                <div
                  key={p.initials}
                  className="relative flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-[#111214] ring-2 ring-[#14161a]"
                  style={{ background: p.color, marginLeft: i === 0 ? 0 : "-6px", zIndex: 3 - i }}
                >
                  {p.initials}
                </div>
              ))}
              <span className="ml-2.5 flex items-center gap-1.5 text-[10.5px] font-medium text-[#7fb996]">
                <span className="cc-live-dot h-1.5 w-1.5 rounded-full bg-[#4ea875]" />
                3 live
              </span>
            </div>
          </div>

          <div
            className="relative py-3.5"
            style={{
              fontFamily: "var(--font-mono), 'JetBrains Mono', monospace",
              fontSize: "13px",
              lineHeight: `${LINE_H}px`,
            }}
          >
            <CursorBar
              line={youLine}
              color="#e07b42"
              bg="rgba(224, 123, 66, 0.09)"
              label="You"
              blinkDelay="0s"
            />
            <CursorBar
              line={alexLine}
              color="#7c94c0"
              bg="rgba(124, 148, 192, 0.1)"
              label="Alex"
              blinkDelay="0.5s"
            />

            {CODE.map((tokens, li) => (
              <div key={li} className="relative flex">
                <span className="w-[2.65rem] shrink-0 select-none pr-3 text-right text-[11px] text-[#4b505a]">
                  {li + 1}
                </span>
                <div className="min-w-0 flex-1 pr-3">
                  {tokens.map((tok, ti) =>
                    tok.typing ? (
                      <span key={ti} style={{ color: tok.color }}>
                        {typedText}
                        <span className="cc-cursor-blink ml-0.5 inline-block h-[14px] w-[1.5px] bg-[#7c94c0] align-text-bottom" />
                      </span>
                    ) : (
                      <span key={ti} style={{ color: tok.color }}>
                        {tok.text}
                      </span>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-white/[0.07] bg-[#0b0c0e] px-4 py-2.5 font-mono text-[11.5px]">
            <div className="flex items-center justify-between text-[#8c919d]">
              <span>$ python3 solution.py</span>
              <span className="inline-flex items-center gap-1 rounded border border-[#44a675]/30 bg-[#44a675]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#6ec295]">
                <CheckCircle2 size={10} />
                Exit 0
              </span>
            </div>
            <div className="mt-1 text-[#9bc4a0]">fib(10) = 55</div>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] bg-[#16181d] px-4 py-1.5 text-[10.5px] font-medium text-[#9ba1ae]">
            <span className="flex items-center gap-1.5">
              <Radio size={11} className="text-[#e07b42]" />
              CRDT · Synced
            </span>
            <span>Python 3 · UTF-8</span>
          </div>
        </div>
      </div>

      <div className="cc-float-pill absolute -right-2 top-0 hidden items-center gap-2 rounded-full border border-border bg-card/90 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-elevated backdrop-blur-xl sm:flex">
        <span className="cc-live-dot h-2 w-2 rounded-full bg-success" />
        Yjs CRDT · Live Sync
      </div>

      <div className="cc-float-pill-alt absolute bottom-1 left-2 hidden items-center gap-2 rounded-full border border-border bg-card/90 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-elevated backdrop-blur-xl sm:flex">
        <Cpu size={13} className="text-primary" />
        7 Local Compilers Ready
      </div>
    </motion.div>
  );
}
