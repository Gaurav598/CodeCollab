"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { resetPassword } from "@/services/authService";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { AuthVisual } from "@/components/auth/AuthVisual";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid or missing reset token.");
    }
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (newPassword !== confirmPassword) {
      setStatus("error");
      setMessage("Passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setStatus("error");
      setMessage("Password must be at least 8 characters.");
      return;
    }
    setStatus("loading");
    setMessage(null);
    try {
      const res = await resetPassword(token, newPassword);
      setStatus("success");
      setMessage(res.message);
    } catch (err: unknown) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Reset failed");
    }
  }

  if (status === "success") {
    return (
      <div className="mt-6 space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{message}</span>
        </div>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Return to Sign In
        </Link>
      </div>
    );
  }

  return (
    <form id="reset-password-form" onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
      {status === "error" && (
        <div
          id="reset-error"
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          {message}
        </div>
      )}

      <PasswordInput
        id="newPassword"
        label="New Password"
        autoComplete="new-password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        required
        minLength={8}
        placeholder="Minimum 8 characters"
        showStrength={true}
        disabled={!token}
      />

      <PasswordInput
        id="confirmPassword"
        label="Confirm Password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        required
        minLength={8}
        placeholder="Repeat password"
        showStrength={false}
        disabled={!token}
      />

      <AuthButton id="btn-reset-submit" type="submit" loading={status === "loading"} disabled={!token}>
        Reset Password
      </AuthButton>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen w-full bg-background text-foreground">
      <div className="hidden lg:block lg:w-1/2">
        <AuthVisual />
      </div>

      <div className="relative flex w-full items-center justify-center overflow-hidden p-6 sm:p-12 lg:w-1/2">
        <div className="cc-glass-card w-full max-w-md rounded-3xl p-7 sm:p-9">
          <Link href="/" className="mb-6 inline-flex lg:hidden">
            <BrandLogo size="sm" />
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-foreground">Reset password</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Choose a strong new password for your CollabCode account.
          </p>

          <Suspense fallback={<div className="auth-spinner" />}>
            <ResetPasswordForm />
          </Suspense>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              <ArrowLeft size={14} />
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
