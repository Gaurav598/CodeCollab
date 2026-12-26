"use client";

import { motion } from "framer-motion";
import { Room } from "@/services/workspaceService";
import { ArrowUpRight, Copy, Check, FolderCode } from "lucide-react";
import { useState } from "react";

interface RoomCardProps {
  room: Room;
  onEnter: (roomCode: string) => void;
  index: number;
}

export function RoomCard({ room, onEnter, index }: RoomCardProps) {
  const [copied, setCopied] = useState(false);
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  const role = room.role || "editor";
  const roleBadge =
    role === "owner"
      ? "border-primary/40 bg-primary/15 text-primary"
      : role === "editor"
      ? "border-accent/40 bg-accent/15 text-accent"
      : role === "pending"
      ? "border-warning/40 bg-warning/15 text-warning"
      : "border-border bg-muted text-muted-foreground";

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.34, delay: Math.min(index * 0.05, 0.32), ease: [0.16, 1, 0.3, 1] }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onEnter(room.roomCode)}
        onMouseMove={handleMove}
        onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onEnter(room.roomCode);
          }
        }}
        className="cc-glass-card group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 transition-colors duration-300 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Cursor-tracking spotlight glow */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: spot.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, hsl(var(--primary) / 0.14), hsl(var(--accent) / 0.06) 45%, transparent 72%)`,
          }}
        />
        {/* Top gradient accent hairline on hover */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--plasma)), hsl(var(--accent)))" }}
        />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-gradient-to-br from-primary/20 to-accent/10 text-primary transition-transform duration-300 group-hover:scale-105">
              <FolderCode size={20} />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-bold tracking-tight text-card-foreground">
                {room.name || room.roomCode}
              </h3>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy invite code"
                className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-surface/80 px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
              >
                <span>{room.roomCode}</span>
                {copied ? <Check size={11} className="text-success" /> : <Copy size={11} />}
              </button>
            </div>
          </div>

          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${roleBadge}`}>
            {role}
          </span>
        </div>

        <div className="relative z-10 mt-7 flex items-center justify-between border-t border-border/70 pt-4 text-xs">
          <span className="tabular-nums text-muted-foreground">
            {new Date(room.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-foreground transition group-hover:text-primary">
            Open workspace
            <ArrowUpRight size={15} className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </motion.div>
  );
}
