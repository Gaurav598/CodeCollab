"use client";

import { Plus, Loader2 } from "lucide-react";

interface CreateRoomCardProps {
  onCreate: () => void;
  isCreating: boolean;
}

export function CreateRoomCard({ onCreate, isCreating }: CreateRoomCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 transition-colors hover:border-border/90">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-primary">
        <Plus size={20} />
      </div>
      <h2 className="text-base font-semibold tracking-tight text-card-foreground">
        New Workspace
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
        Create a room with nested folders, GitHub sync, Spotlight mode, AI inline diffs, Code History, WebRTC calls, and 7 local compilers.
      </p>

      <button
        type="button"
        onClick={onCreate}
        disabled={isCreating}
        className="cc-btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
  );
}
