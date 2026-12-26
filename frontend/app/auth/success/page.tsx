"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Code2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

export default function AuthSuccessPage() {
  const { user, isLoading } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      router.replace(user ? "/dashboard" : "/login");
    }
  }, [user, isLoading, router]);

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="pointer-events-none fixed inset-0 cc-dot-surface opacity-40" />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-border bg-card p-8 text-center shadow-elevated">
        <span className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
          <Code2 size={20} />
        </span>
        <h1 className="text-lg font-semibold tracking-tight">CodeCollab</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Completing sign-in…</p>
        <div className="auth-spinner" aria-label="Loading" />
      </div>
    </main>
  );
}
