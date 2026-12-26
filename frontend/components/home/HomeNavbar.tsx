"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuthStore } from "@/store/authStore";

export function HomeNavbar() {
  const { isAuthenticated } = useAuthStore();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="cc-navbar fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <nav
        aria-label="Main navigation"
        className={`mx-auto flex max-w-7xl items-center justify-between rounded-2xl px-4 transition-all duration-300 sm:px-6 ${
          scrolled
            ? "h-14 border border-border/80 bg-background/75 shadow-[0_12px_40px_-14px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
            : "h-16 border border-transparent bg-transparent"
        }`}
      >
        <Link
          href="/"
          aria-label="CollabCode — home"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogo size="sm" />
        </Link>

        <div className="hidden items-center gap-1 rounded-full border border-border/60 bg-card/45 px-1.5 py-1 backdrop-blur-xl md:flex">
          <a
            href="#features"
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/80 hover:text-foreground"
          >
            Features
          </a>
          <a
            href="#workflow"
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/80 hover:text-foreground"
          >
            Workflow
          </a>
          <a
            href="#execution"
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/80 hover:text-foreground"
          >
            7 Runtimes
          </a>
          <a
            href="#cta"
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/80 hover:text-foreground"
          >
            Start Free
          </a>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="cc-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold sm:text-[13px]"
            >
              Dashboard
              <ArrowRight size={14} />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center justify-center rounded-xl border border-border bg-card/70 px-4 text-xs font-semibold text-foreground backdrop-blur-md transition hover:border-primary/40 hover:bg-muted sm:text-[13px]"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="cc-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold sm:text-[13px]"
              >
                Get Started
                <ArrowRight size={14} />
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
