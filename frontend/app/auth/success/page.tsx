"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-6 text-foreground">
      <div className="pointer-events-none fixed inset-0 cc-grid-surface opacity-45" />
      <div className="cc-aurora-a pointer-events-none fixed -top-24 left-1/3 h-[420px] w-[420px] rounded-full bg-primary/20 blur-[120px]" />
      <div className="cc-aurora-b pointer-events-none fixed bottom-0 right-1/3 h-[420px] w-[420px] rounded-full bg-accent/20 blur-[120px]" />
      <div className="cc-glass-card relative z-10 w-full max-w-sm rounded-3xl p-9 text-center">
        <div className="mb-4 flex justify-center">
          <BrandLogo size="md" />
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">Completing sign-in…</p>
        <div className="auth-spinner" aria-label="Loading" />
      </div>
    </main>
  );
}
