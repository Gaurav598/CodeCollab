"use client";

import { useState } from "react";
import Link from "next/link";
import { Code2, LogOut, KeyRound } from "lucide-react";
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
      <nav className="sticky top-0 z-40 w-full border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <Code2 size={15} strokeWidth={2.4} />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-foreground">
              CodeCollab
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="mr-1 hidden rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground sm:inline-flex">
              {username}
            </span>
            <NotificationBell />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title="Change password"
            >
              <KeyRound size={13} />
              <span className="hidden md:inline">Password</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              title="Log out"
            >
              <LogOut size={13} />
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
