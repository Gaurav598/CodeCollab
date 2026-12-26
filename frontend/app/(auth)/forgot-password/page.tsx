"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Code2 } from "lucide-react";
import { requestPasswordReset } from "@/services/authService";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { AuthVisual } from "@/components/auth/AuthVisual";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/login");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage(null);
    try {
      const res = await requestPasswordReset(email);
      setStatus("success");
      setMessage(res.message);
    } catch (err: unknown) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Request failed");
    }
  }

  return (
    <main className="flex min-h-screen w-full bg-background text-foreground">
      <div className="hidden lg:block lg:w-1/2">
        <AuthVisual />
      </div>

      <div className="flex w-full items-center justify-center p-6 sm:p-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 inline-flex items-center gap-2 lg:hidden">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <Code2 size={14} />
            </span>
            <span className="text-sm font-semibold">CodeCollab</span>
          </Link>

          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Forgot password</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Enter your email address and we will send a password reset link if an account exists.
          </p>

          {status === "success" ? (
            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <span>{message}</span>
            </div>
          ) : (
            <form id="forgot-password-form" onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {status === "error" && (
                <div
                  id="forgot-error"
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
                >
                  {message}
                </div>
              )}

              <AuthInput
                id="email"
                label="Email address"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
              />

              <AuthButton id="btn-forgot-submit" type="submit" loading={status === "loading"}>
                Send Reset Link
              </AuthButton>
            </form>
          )}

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
