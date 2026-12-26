"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Cpu, Radio, CheckCircle2 } from "lucide-react";

const LINE_H = 24;
const TOP_PAD = 14;

type Token = { text: string; color: string; typing?: true };

const CODE: Token[][] = [
  [
    { text: "def ", color: "#7cc4ff" },
    { text: "fibonacci", color: "#ffe08a" },
    { text: "(", color: "#d7e0f5" },
    { text: "n", color: "#9ee7ff" },
    { text: ": ", color: "#d7e0f5" },
    { text: "int", color: "#4ef0d0" },
    { text: ") -> ", color: "#d7e0f5" },
    { text: "int", color: "#4ef0d0" },
    { text: ":", color: "#d7e0f5" },
  ],
  [
    { text: "    ", color: "#d7e0f5" },
    { text: "if ", color: "#c49bff" },
    { text: "n <= ", color: "#d7e0f5" },
    { text: "1", color: "#ffb86c" },
    { text: ":", color: "#d7e0f5" },
  ],
  [
    { text: "        ", color: "#d7e0f5" },
    { text: "return ", color: "#c49bff" },
    { text: "n", color: "#9ee7ff" },
  ],
  [
    { text: "    ", color: "#d7e0f5" },
    { text: "a", color: "#9ee7ff" },
    { text: ", ", color: "#d7e0f5" },
    { text: "b", color: "#9ee7ff" },
    { text: " = ", color: "#d7e0f5" },
    { text: "0", color: "#ffb86c" },
    { text: ", ", color: "#d7e0f5" },
    { text: "1", color: "#ffb86c" },
  ],
  [
    { text: "    ", color: "#d7e0f5" },
    { text: "for ", color: "#c49bff" },
    { text: "_ ", color: "#d7e0f5" },
    { text: "in ", color: "#c49bff" },
    { text: "range", color: "#ffe08a" },
    { text: "(", color: "#d7e0f5" },
    { text: "2", color: "#ffb86c" },
    { text: ", n + ", color: "#d7e0f5" },
    { text: "1", color: "#ffb86c" },
    { text: "):", color: "#d7e0f5" },
  ],
  [
    { text: "        ", color: "#d7e0f5" },
    { text: "a", color: "#9ee7ff" },
    { text: ", ", color: "#d7e0f5" },
    { text: "b", color: "#9ee7ff" },
    { text: " = ", color: "#d7e0f5" },
    { text: "b", color: "#9ee7ff" },
    { text: ", ", color: "#d7e0f5" },
    { text: "a", color: "#9ee7ff" },
    { text: " + ", color: "#d7e0f5" },
    { text: "b", color: "#9ee7ff" },
  ],
  [
    { text: "    ", color: "#d7e0f5" },
    { text: "return ", color: "#c49bff" },
    { text: "b", color: "#9ee7ff" },
  ],
  [{ text: "", color: "" }],
  [
    { text: "print", color: "#ffe08a" },
    { text: "(", color: "#d7e0f5" },
    { text: "", color: "#5efce8", typing: true },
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
  { initials: "YO", color: "linear-gradient(135deg,#0aebc9,#38b2ff)", label: "You" },
  { initials: "AL", color: "linear-gradient(135deg,#8b5cff,#c084fc)", label: "Alex" },
  { initials: "SR", color: "linear-gradient(135deg,#f59e0b,#fb7185)", label: "Sara" },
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
        className="cc-cursor-blink absolute top-0 bottom-0 w-[2px]"
        style={{ left: "2.65rem", background: color, animationDelay: blinkDelay }}
      />
      <div
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-0.5 text-[9.5px] font-bold leading-none text-[#050814] shadow-md"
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
      whileHover={{ scale: 1.015 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
    >
      {/* Rich electric aura under the IDE card */}
      <div
        className="pointer-events-none absolute -inset-8 rounded-[36px] blur-[46px]"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 32% 38%, hsl(var(--primary) / 0.34) 0%, hsl(var(--plasma) / 0.18) 40%, hsl(var(--accent) / 0.28) 70%, transparent 90%)",
        }}
      />

      {/* Rotating conic beam frame */}
      <div className="cc-beam-frame relative shadow-[0_32px_90px_-16px_rgba(0,0,0,0.8)]">
        <div className="cc-beam-inner overflow-hidden bg-[#080c18]">
          {/* Title bar */}
          <div className="flex items-center gap-3 border-b border-white/[0.07] bg-[#0d1324] px-4 py-3">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
              <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
              <span className="h-3 w-3 rounded-full bg-[#28c840]" />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 font-mono text-[11.5px] font-medium text-slate-200">
              <span className="h-2 w-2 rounded-full bg-[#0aebc9]" />
              solution.py
            </div>

            <div className="ml-auto flex items-center">
              {PRESENCE.map((p, i) => (
                <div
                  key={p.initials}
                  className="relative flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-[#050814] ring-2 ring-[#0d1324]"
                  style={{ background: p.color, marginLeft: i === 0 ? 0 : "-6px", zIndex: 3 - i }}
                >
                  {p.initials}
                </div>
              ))}
              <span className="ml-2.5 flex items-center gap-1.5 text-[10.5px] font-medium text-emerald-300">
                <span className="cc-live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
                3 live
              </span>
            </div>
          </div>

          {/* Code area */}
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
              color="#0aebc9"
              bg="rgba(10, 235, 201, 0.1)"
              label="You"
              blinkDelay="0s"
            />
            <CursorBar
              line={alexLine}
              color="#a78bfa"
              bg="rgba(139, 92, 255, 0.12)"
              label="Alex"
              blinkDelay="0.5s"
            />

            {CODE.map((tokens, li) => (
              <div key={li} className="relative flex">
                <span className="w-[2.65rem] shrink-0 select-none pr-3 text-right text-[11px] text-slate-600">
                  {li + 1}
                </span>
                <div className="min-w-0 flex-1 pr-3">
                  {tokens.map((tok, ti) =>
                    tok.typing ? (
                      <span key={ti} style={{ color: tok.color }}>
                        {typedText}
                        <span className="cc-cursor-blink ml-0.5 inline-block h-[14px] w-[2px] bg-[#a78bfa] align-text-bottom" />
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

          {/* Mini console output */}
          <div className="border-t border-white/[0.07] bg-[#060912] px-4 py-2.5 font-mono text-[11.5px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>$ python3 solution.py</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <CheckCircle2 size={10} />
                Exit 0
              </span>
            </div>
            <div className="mt-1 text-emerald-300">fib(10) = 55</div>
          </div>

          {/* Status bar */}
          <div
            className="flex items-center justify-between px-4 py-1.5 text-[10.5px] font-semibold text-[#050814]"
            style={{ background: "linear-gradient(90deg, #0aebc9 0%, #38b2ff 55%, #a78bfa 100%)" }}
          >
            <span className="flex items-center gap-1.5">
              <Radio size={11} />
              CRDT · Synced
            </span>
            <span>Python 3 · UTF-8</span>
          </div>
        </div>
      </div>

      {/* Floating glass pill — top right */}
      <div className="cc-float-pill absolute -right-2 top-0 hidden items-center gap-2 rounded-full border border-primary/35 bg-card/85 px-3.5 py-2 text-xs font-semibold text-foreground shadow-[0_14px_34px_-10px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:flex">
        <span className="cc-live-dot h-2 w-2 rounded-full bg-success" />
        Yjs CRDT · Live Sync
      </div>

      {/* Floating glass pill — bottom left */}
      <div className="cc-float-pill-alt absolute bottom-1 left-2 hidden items-center gap-2 rounded-full border border-accent/40 bg-card/85 px-3.5 py-2 text-xs font-semibold text-foreground shadow-[0_14px_34px_-10px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:flex">
        <Cpu size={13} className="text-accent" />
        7 Local Compilers Ready
      </div>
    </motion.div>
  );
}
