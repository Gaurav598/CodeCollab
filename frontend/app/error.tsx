"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, RotateCcw, ArrowLeft } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="pointer-events-none fixed inset-0 cc-dot-surface opacity-40" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-elevated">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-destructive/25 bg-destructive/10 text-destructive">
          <AlertTriangle size={22} />
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          Something went wrong
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {error.message || "An unexpected error occurred while rendering this view."}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            <RotateCcw size={15} />
            Try again
          </button>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
          >
            <ArrowLeft size={15} />
            Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
