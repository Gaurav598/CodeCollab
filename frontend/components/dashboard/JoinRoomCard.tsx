"use client";

import { ArrowRight, Link2, Loader2 } from "lucide-react";

interface JoinRoomCardProps {
  joinCode: string;
  setJoinCode: (code: string) => void;
  onJoin: (e: React.FormEvent) => void;
  isJoining?: boolean;
}

export function JoinRoomCard({ joinCode, setJoinCode, onJoin, isJoining }: JoinRoomCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
          <Link2 size={16} />
        </span>
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-card-foreground">
            Join with code
          </h2>
          <p className="text-xs text-muted-foreground">
            Enter an 8-character invite code.
          </p>
        </div>
      </div>

      <form onSubmit={onJoin} className="mt-4 flex gap-2">
        <input
          type="text"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value)}
          placeholder="e.g. BMSfB2rU"
          aria-label="Room invite code"
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-foreground outline-none transition placeholder:font-sans placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-ring/20"
        />
        <button
          type="submit"
          disabled={!joinCode.trim() || isJoining}
          aria-label="Join room"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-secondary-foreground transition hover:bg-primary hover:border-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isJoining ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
        </button>
      </form>
    </div>
  );
}
