"use client";

import { useState } from "react";
import Link from "next/link";
import { LogOut, KeyRound } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { NotificationBell } from "@/components/communication/NotificationBell";

interface DashboardNavProps {
  username: string;
  onLogout: () => void;
}

export function DashboardNav({ username, onLogout }: DashboardNavProps) {
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  return (
    <>
      <nav className="sticky top-0 z-40 w-full border-b border-border/75 bg-background/70 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            title="Go to Home"
            className="inline-flex items-center rounded-xl px-2 py-1 transition-colors duration-200 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo size="sm" />
          </Link>

          <div className="flex items-center gap-2">
            <span className="mr-1 hidden items-center gap-2 rounded-full border border-primary/25 bg-card/70 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur-md sm:inline-flex">
              <span className="cc-live-dot h-1.5 w-1.5 rounded-full bg-success" />
              {username}
            </span>
            <NotificationBell />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card/70 px-3 text-xs font-medium text-muted-foreground backdrop-blur-md transition hover:border-primary/40 hover:bg-muted hover:text-foreground"
              title="Change password"
            >
              <KeyRound size={14} />
              <span className="hidden md:inline">Password</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card/70 px-3 text-xs font-medium text-muted-foreground backdrop-blur-md transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              title="Log out"
            >
              <LogOut size={14} />
              <span className="hidden md:inline">Log out</span>
            </button>
          </div>
        </div>
      </nav>
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </>
  );
}
