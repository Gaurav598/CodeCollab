"use client";

import { Folder, FolderOpen, FileCode2, Sparkles, MessageSquare, Video, Radio, History, Terminal, Play, Search, GitBranch, FolderPlus, FilePlus, ChevronDown } from "lucide-react";

/* ── Accurate visual preview of the real CollabCode IDE ────────────── */
export function WorkspaceVisual() {
  return (
    <div className="relative w-full" style={{ maxWidth: 780, margin: "0 auto" }}>
      {/* Subtle blue ambient glow */}
      <div
        className="pointer-events-none absolute -inset-10 rounded-3xl"
        style={{
          background:
            "radial-gradient(ellipse 65% 65% at 50% 45%, hsl(217 91% 60% / 0.1) 0%, transparent 72%)",
          filter: "blur(24px)",
        }}
      />

      {/* Main IDE frame */}
      <div
        className="relative overflow-hidden rounded-2xl"
        style={{
          background: "#0d0e10",
          border: "1px solid rgba(255,255,255,0.09)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.45), 0 24px 60px rgba(0,0,0,0.55)",
        }}
      >
        {/* ── Unified top header bar ────────────────────────── */}
        <div
          className="grid items-center gap-2 border-b px-3 py-2"
          style={{
            gridTemplateColumns: "1fr auto 1fr",
            background: "#14161a",
            borderColor: "rgba(255,255,255,0.07)",
          }}
        >
          {/* Left: brand + room pill + dashboard */}
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#1f232b] ring-1 ring-white/10">
              <span className="h-2 w-2 rotate-45 rounded-[2px] bg-[#3b82f6]" />
            </span>
            <span className="text-[11px] font-semibold tracking-tight text-white">
              Collab<span className="text-[#3b82f6]">Code</span>
            </span>
            <span className="hidden h-3 w-px bg-white/10 sm:inline-block" />
            <span className="hidden items-center gap-1.5 rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[8.5px] text-white/75 sm:inline-flex">
              <span className="cc-live-dot h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
              QTBJ6yQq
              <span className="rounded bg-[#3b82f6]/20 px-1 text-[7.5px] font-semibold text-[#60a5fa]">OWNER</span>
            </span>
          </div>

          {/* Center: command palette */}
          <div className="hidden items-center justify-between gap-4 rounded-md border border-white/10 bg-[#0d0e10] px-2.5 py-1 text-[9px] text-white/40 md:flex">
            <span className="inline-flex items-center gap-1.5">
              <Search size={9} />
              Search files or commands…
            </span>
            <span className="rounded border border-white/10 bg-white/5 px-1 font-mono text-[8px] text-white/50">⌘K</span>
          </div>

          {/* Right presence */}
          <div className="flex items-center justify-end gap-1.5">
            {[
              { name: "YO", color: "#3b82f6" },
              { name: "AL", color: "#64748b" },
              { name: "SR", color: "#37ae62" },
            ].map((p) => (
              <div
                key={p.name}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-bold text-white ring-1 ring-[#14161a]"
                style={{ background: p.color, marginLeft: p.name === "YO" ? 0 : -5 }}
              >
                {p.name}
              </div>
            ))}
            <span className="ml-0.5 text-[9px] text-white/40">3 live</span>
          </div>
        </div>

        {/* ── Main 3-way resizable workspace ────────────────── */}
        <div className="grid" style={{ gridTemplateColumns: "148px 1fr 196px", height: 344 }}>
          {/* Left Explorer / Members sidebar */}
          <div
            className="flex flex-col overflow-hidden border-r"
            style={{ borderColor: "rgba(255,255,255,0.06)", background: "#111215" }}
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] px-2.5 py-1.5 text-[8.5px] font-semibold uppercase tracking-wider text-white/40">
              <span>Files</span>
              <span className="flex items-center gap-1 text-white/35">
                <GitBranch size={9} />
                <FolderPlus size={9} />
                <FilePlus size={9} />
              </span>
            </div>
            <div className="flex flex-col gap-0.5 p-1.5 font-mono text-[9.5px]">
              <div className="flex items-center gap-1 rounded-md bg-[#3b82f6]/12 px-1.5 py-1 text-white/90 ring-1 ring-inset ring-[#3b82f6]/25">
                <ChevronDown size={9} className="text-white/50" />
                <FolderOpen size={10} className="text-[#3b82f6]" />
                <span className="flex-1 truncate">src</span>
                <FilePlus size={8} className="text-white/40" />
              </div>
              <div className="flex items-center gap-1 rounded-md bg-white/[0.07] py-1 pl-5 pr-1.5 text-white">
                <FileCode2 size={10} className="text-[#60a5fa]" />
                <span className="truncate">solution.cpp</span>
              </div>
              <div className="flex items-center gap-1 rounded-md py-1 pl-5 pr-1.5 text-white/45">
                <Folder size={10} className="text-[#3b82f6]/80" />
                <span className="truncate">utils</span>
              </div>
              <div className="flex items-center gap-1 rounded-md py-1 pl-8 pr-1.5 text-white/40">
                <FileCode2 size={10} className="text-[#94a3b8]" />
                <span className="truncate">math.hpp</span>
              </div>
              <div className="flex items-center gap-1 rounded-md px-1.5 py-1 text-white/40">
                <FileCode2 size={10} className="text-[#eab308]" />
                <span className="truncate">README.md</span>
              </div>
            </div>
          </div>

          {/* Center editor + sub-toolbar + bottom resizable console */}
          <div className="flex min-w-0 flex-col overflow-hidden bg-[#0d0e10]">
            {/* Sub-toolbar */}
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#111215] px-2.5 py-1.5 text-[8.5px]">
              <div className="flex items-center gap-2">
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-medium text-white/85">C++</span>
                <span className="inline-flex items-center gap-1 text-[#6ec295]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                  Synced
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-white/55">
                <span className="inline-flex items-center gap-1 rounded border border-white/10 px-1.5 py-0.5">
                  <History size={8} />
                  History
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-[#3b82f6]/35 bg-[#3b82f6]/15 px-1.5 py-0.5 text-[#60a5fa]">
                  <Radio size={8} />
                  Spotlight
                </span>
              </div>
            </div>

            {/* Code area */}
            <div
              className="relative flex-1 overflow-hidden px-3 py-2"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "10px", lineHeight: "17px", color: "#d4d4d4" }}
            >
              <div
                className="pointer-events-none absolute inset-x-0"
                style={{ top: "calc(0.5rem + 3 * 17px)", height: "17px", background: "hsl(217 91% 60% / 0.1)" }}
              />
              {[
                { n: 1, txt: "#include <iostream>", c: "#79b8ff" },
                { n: 2, txt: "using namespace std;", c: "#d4d4d4" },
                { n: 3, txt: "", c: "" },
                { n: 4, txt: "int main() {", c: "#dcdcaa" },
                { n: 5, txt: "  int a, b;", c: "#d4d4d4" },
                { n: 6, txt: '  cout << "Enter first: ";', c: "#85e89d" },
                { n: 7, txt: "  cin >> a;", c: "#d4d4d4" },
                { n: 8, txt: '  cout << "Enter second: ";', c: "#85e89d" },
                { n: 9, txt: "  cin >> b;", c: "#d4d4d4" },
                { n: 10, txt: '  cout << "Sum: " << a + b;', c: "#85e89d" },
                { n: 11, txt: "  return 0;", c: "#79b8ff" },
                { n: 12, txt: "}", c: "#dcdcaa" },
              ].map((line) => (
                <div key={line.n} className="flex">
                  <span className="w-5 shrink-0 select-none pr-2 text-right text-[8.5px] text-white/20">{line.n}</span>
                  <span className="truncate" style={{ color: line.c }}>{line.txt}</span>
                </div>
              ))}
            </div>

            {/* Resizable drag handle + Interactive PTY Console */}
            <div className="h-[2px] w-full bg-[#3b82f6]/40" />
            <div className="shrink-0 bg-[#111215]">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-2.5 py-1 text-[8.5px]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded border border-[#3b82f6]/35 bg-[#3b82f6]/12 px-1.5 py-0.5 font-semibold text-[#60a5fa]">
                    <Terminal size={8} />
                    Console
                  </span>
                  <span className="border-b border-[#3b82f6] pb-0.5 font-medium text-white/85">Interactive</span>
                  <span className="text-white/35">Batch Stdin</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded bg-[#22c55e] px-1.5 py-0.5 font-semibold text-[#0b140d]">
                  <Play size={7} fill="currentColor" />
                  Run
                </span>
              </div>
              <div className="px-3 py-1.5 font-mono text-[9px] leading-4 text-white/80">
                <div>Enter first: <span className="text-[#60a5fa]">5</span></div>
                <div>Enter second: <span className="text-[#60a5fa]">6</span></div>
                <div className="text-[#6ec295]">Sum: 11 · Exit 0</div>
              </div>
            </div>
          </div>

          {/* Right resizable panel: AI | Chat | Video */}
          <div
            className="flex flex-col overflow-hidden border-l"
            style={{ borderColor: "rgba(255,255,255,0.06)", background: "#111215" }}
          >
            {/* Tab order: AI | Chat | Video */}
            <div className="grid grid-cols-3 border-b border-white/[0.06] bg-[#0d0e10] text-[8.5px] font-medium">
              <div className="relative flex items-center justify-center gap-1 py-2 text-white">
                <Sparkles size={9} className="text-[#3b82f6]" />
                AI
                <span className="absolute inset-x-2 bottom-0 h-[1.5px] bg-[#3b82f6]" />
              </div>
              <div className="flex items-center justify-center gap-1 py-2 text-white/40">
                <MessageSquare size={9} />
                Chat
              </div>
              <div className="flex items-center justify-center gap-1 py-2 text-white/40">
                <Video size={9} />
                Video
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-2 overflow-hidden p-2.5">
              <div className="self-end rounded-lg bg-[#3b82f6] px-2 py-1 text-[8.5px] text-white">
                @ai add input validation
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#181a1f] p-2">
                <div className="mb-1 flex items-center gap-1 text-[8.5px] font-semibold text-[#60a5fa]">
                  <Sparkles size={8} />
                  Inline Diff Ready
                </div>
                <div className="space-y-0.5 rounded bg-[#0d0e10] p-1.5 font-mono text-[8px]">
                  <div className="text-[#e06c65]">- cin &gt;&gt; a;</div>
                  <div className="text-[#6ec295]">+ if (!(cin &gt;&gt; a)) return 1;</div>
                </div>
                <div className="mt-1.5 flex gap-1">
                  <span className="rounded bg-[#3b82f6] px-1.5 py-0.5 text-[7.5px] font-semibold text-white">Accept</span>
                  <span className="rounded border border-white/10 px-1.5 py-0.5 text-[7.5px] text-white/55">Reject</span>
                </div>
              </div>

              <div className="mt-auto rounded-lg border border-white/[0.07] bg-[#0d0e10] p-2">
                <div className="mb-1 flex items-center justify-between text-[8px] font-semibold uppercase tracking-wider text-white/35">
                  <span>WebRTC Ready</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {["AL", "SR"].map((init, i) => (
                    <div
                      key={init}
                      className="flex h-8 items-center justify-center rounded bg-black/40 ring-1 ring-white/[0.06]"
                    >
                      <span
                        className="flex h-4 w-4 items-center justify-center rounded-full text-[7px] font-bold text-white"
                        style={{ background: i === 0 ? "#64748b" : "#37ae62" }}
                      >
                        {init}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Status bar ────────────────────────────────────── */}
        <div
          className="flex items-center justify-between border-t border-white/[0.06] px-3 py-1 text-[8.5px] font-medium"
          style={{ background: "#14161a", color: "#8c919d" }}
        >
          <span className="flex items-center gap-2">
            <span className="text-[#60a5fa]">● 1-Time WS Ticket</span>
            <span className="opacity-40">·</span>
            <span>3-Way Resizable Panels</span>
          </span>
          <span className="opacity-70">Yjs CRDT · MongoDB 8</span>
        </div>
      </div>
    </div>
  );
}
