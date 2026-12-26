"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

/**
 * OAuth success landing page.
 * Backend redirected here after setting the httpOnly refreshToken cookie.
 * SessionBootstrap restores /auth/me globally; once resolved we redirect.
 */
export default function AuthSuccessPage() {
  const { user, isLoading } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      router.replace(user ? "/dashboard" : "/login");
    }
  }, [user, isLoading, router]);

  return (
    <main className="auth-page">
      <div className="auth-card" style={{ textAlign: "center" }}>
        <div className="auth-logo">
          <span className="auth-logo-text">CodeCollab</span>
        </div>
        <p style={{ marginTop: "1.5rem", color: "var(--muted-foreground)" }}>
          Signing you in…
        </p>
        <div className="auth-spinner" aria-label="Loading" />
      </div>
    </main>
  );
}
