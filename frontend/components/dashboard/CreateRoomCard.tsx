"use client";

import { Plus, Loader2, Sparkles } from "lucide-react";

interface CreateRoomCardProps {
  onCreate: () => void;
  isCreating: boolean;
}

export function CreateRoomCard({ onCreate, isCreating }: CreateRoomCardProps) {
  return (
    <div className="cc-beam-frame shadow-[0_24px_55px_-20px_rgba(0,0,0,0.65)]">
      <div className="cc-beam-inner bg-card/95 p-6 backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/35 bg-gradient-to-br from-primary/25 to-accent/15 text-primary shadow-[0_0_24px_-6px_hsl(var(--primary)/0.45)]">
            <Plus size={22} />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
            <Sparkles size={10} />
            Instant
          </span>
        </div>
        <h2 className="text-lg font-bold tracking-tight text-card-foreground">
          New Workspace
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Spin up a multi-file room with live CRDT sync, WebRTC calls, chat, and 7 local compilers.
        </p>

        <button
          type="button"
          onClick={onCreate}
          disabled={isCreating}
          className="cc-btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isCreating ? (
            <>
              <Loader2 className="animate-spin" size={16} />
              Creating…
            </>
          ) : (
            <>
              <Plus size={16} />
              Create Room
            </>
          )}
        </button>
      </div>
    </div>
  );
}
