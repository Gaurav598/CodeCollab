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

  const role = room.role || "editor";
  const roleBadge =
    role === "owner"
      ? "border-primary/30 bg-primary/10 text-primary"
      : role === "editor"
      ? "border-border bg-muted text-foreground"
      : role === "pending"
      ? "border-warning/30 bg-warning/10 text-warning"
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.24), ease: [0.16, 1, 0.3, 1] }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onEnter(room.roomCode)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onEnter(room.roomCode);
          }
        }}
        className="group flex h-full cursor-pointer flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors duration-200 hover:border-primary/50 hover:bg-surface/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-primary transition-colors group-hover:border-primary/30">
              <FolderCode size={18} />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold tracking-tight text-card-foreground">
                {room.name || room.roomCode}
              </h3>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy invite code"
                className="mt-1 inline-flex items-center gap-1.5 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground transition hover:text-foreground"
              >
                <span>{room.roomCode}</span>
                {copied ? <Check size={11} className="text-success" /> : <Copy size={11} />}
              </button>
            </div>
          </div>

          <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${roleBadge}`}>
            {role}
          </span>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-border/70 pt-3.5 text-xs">
          <span className="tabular-nums text-muted-foreground">
            {new Date(room.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-muted-foreground transition group-hover:text-primary">
            Open workspace
            <ArrowUpRight size={14} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </motion.div>
  );
}
