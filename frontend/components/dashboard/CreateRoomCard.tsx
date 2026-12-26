"use client";

import { Plus, Loader2 } from "lucide-react";

interface CreateRoomCardProps {
  onCreate: () => void;
  isCreating: boolean;
}

export function CreateRoomCard({ onCreate, isCreating }: CreateRoomCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
        <Plus size={20} />
      </div>
      <h2 className="text-base font-semibold tracking-tight text-card-foreground">
        New Workspace
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Create a fresh multi-file room with real-time CRDT editing, chat, video, and code execution.
      </p>

      <button
        type="button"
        onClick={onCreate}
        disabled={isCreating}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-subtle transition hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
