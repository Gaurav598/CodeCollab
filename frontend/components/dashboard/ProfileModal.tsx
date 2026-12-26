"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  User as UserIcon,
  KeyRound,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Check,
  Mail,
} from "lucide-react";
import type { AuthUser } from "@/types/auth";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { changePassword, deleteAccount, updateProfile } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

type ProfileTab = "profile" | "password" | "account";

interface ProfileModalProps {
  isOpen: boolean;
  user: AuthUser;
  onClose: () => void;
  onAccountDeleted: () => void;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

function getInitials(name: string): string {
  const clean = (name || "?").trim();
  return clean.slice(0, 2).toUpperCase();
}

export function ProfileModal({
  isOpen,
  user,
  onClose,
  onAccountDeleted,
}: ProfileModalProps) {
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("profile");

  // Profile tab state
  const [username, setUsername] = useState(user.username);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Password tab state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Delete account tab state
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isLocal = user.provider === "local";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setTab("profile");
    setUsername(user.username);
    setProfileError(null);
    setProfileSuccess(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError(null);
    setPasswordSuccess(false);
    setDeletePassword("");
    setDeleteConfirmText("");
    setDeleteError(null);
    // Reset only when modal opens so saving a new username preserves the success banner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const trimmedUsername = username.trim();
  const usernameChanged = trimmedUsername !== user.username;
  const usernameValidationError =
    trimmedUsername.length === 0
      ? "Username is required."
      : trimmedUsername.length < 3 || trimmedUsername.length > 30
      ? "Username must be 3–30 characters."
      : !USERNAME_PATTERN.test(trimmedUsername)
      ? "Use only letters, numbers, and underscores."
      : null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (usernameValidationError) {
      setProfileError(usernameValidationError);
      return;
    }
    if (!usernameChanged) return;

    setProfileLoading(true);
    try {
      const res = await updateProfile(trimmedUsername);
      useAuthStore.getState().setAuth(res.user, res.accessToken);
      setUsername(res.user.username);
      setProfileSuccess("Username updated successfully.");
    } catch (err: any) {
      setProfileError(err?.message || "Failed to update username.");
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setPasswordError(err?.message || "Failed to update password.");
    } finally {
      setPasswordLoading(false);
    }
  };

  const canDelete = isLocal
    ? deletePassword.length > 0
    : deleteConfirmText.trim() === "DELETE";

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (!canDelete || deleteLoading) return;

    setDeleteLoading(true);
    try {
      await deleteAccount(
        isLocal
          ? { currentPassword: deletePassword }
          : { confirmation: deleteConfirmText.trim() }
      );
      onClose();
      onAccountDeleted();
    } catch (err: any) {
      setDeleteError(err?.message || "Failed to delete account.");
      setDeleteLoading(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Profile settings"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-elevated"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border bg-surface px-6 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-sm font-bold text-primary">
                  {getInitials(user.username)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-semibold tracking-tight text-foreground">
                      {user.username}
                    </h2>
                    <span className="shrink-0 rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-muted-foreground">
                      {user.provider}
                    </span>
                  </div>
                  <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                    <Mail size={11} className="shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile settings"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X size={17} />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-3 border-b border-border bg-background/60 p-1">
              <button
                type="button"
                onClick={() => setTab("profile")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                  tab === "profile"
                    ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <UserIcon size={13} />
                Profile
              </button>
              <button
                type="button"
                onClick={() => setTab("password")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                  tab === "password"
                    ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <KeyRound size={13} />
                Password
              </button>
              <button
                type="button"
                onClick={() => setTab("account")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                  tab === "account"
                    ? "bg-destructive/10 text-destructive ring-1 ring-destructive/25"
                    : "text-muted-foreground hover:text-destructive"
                }`}
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              {tab === "profile" && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label
                      htmlFor="profile-username"
                      className="mb-1.5 block text-xs font-medium text-foreground"
                    >
                      Display Name / Username
                    </label>
                    <input
                      id="profile-username"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setProfileError(null);
                        setProfileSuccess(null);
                      }}
                      minLength={3}
                      maxLength={30}
                      autoComplete="username"
                      className="h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-ring/25"
                    />
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      3–30 characters using letters, numbers, or underscores. Shown across your rooms and dashboard.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={user.email}
                      readOnly
                      disabled
                      className="h-10 w-full cursor-not-allowed rounded-xl border border-border/70 bg-muted/40 px-3.5 text-sm text-muted-foreground"
                    />
                  </div>

                  {profileError && (
                    <div className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive">
                      {profileError}
                    </div>
                  )}

                  {profileSuccess && (
                    <div className="flex items-center gap-2 rounded-lg border border-success/25 bg-success/10 px-3 py-2.5 text-xs font-medium text-success">
                      <Check size={14} />
                      {profileSuccess}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-9 rounded-lg border border-border bg-background px-4 text-xs font-medium text-foreground transition hover:bg-muted"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={profileLoading || !usernameChanged || Boolean(usernameValidationError)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {profileLoading && <Loader2 size={13} className="animate-spin" />}
                      Save Name
                    </button>
                  </div>
                </form>
              )}

              {tab === "password" &&
                (isLocal ? (
                  <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
                    <PasswordInput
                      id="profile-current-password"
                      label="Current Password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      showStrength={false}
                    />
                    <PasswordInput
                      id="profile-new-password"
                      label="New Password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      showStrength={true}
                    />
                    <PasswordInput
                      id="profile-confirm-password"
                      label="Confirm New Password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      showStrength={false}
                    />

                    {passwordError && (
                      <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-center text-xs font-medium text-destructive">
                        {passwordError}
                      </div>
                    )}

                    {passwordSuccess && (
                      <div className="flex items-center justify-center gap-2 rounded-lg border border-success/25 bg-success/10 p-3 text-center text-xs font-medium text-success">
                        <ShieldCheck size={16} />
                        Password updated successfully!
                      </div>
                    )}

                    <div className="pt-1">
                      <AuthButton type="submit" loading={passwordLoading} success={passwordSuccess}>
                        Update Password
                      </AuthButton>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col items-center py-6 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                      <KeyRound size={22} />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Managed by {user.provider === "github" ? "GitHub" : "Google"}
                    </h3>
                    <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
                      You signed in with {user.provider === "github" ? "GitHub" : "Google"} OAuth, so your account does not use a CollabCode password.
                    </p>
                  </div>
                ))}

              {tab === "account" && (
                <form onSubmit={handleDeleteAccount} className="space-y-4">
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-destructive" />
                      <div className="text-xs leading-relaxed text-foreground">
                        <p className="font-semibold text-destructive">Permanent Account Deletion</p>
                        <p className="mt-1 text-muted-foreground">
                          This action cannot be undone. Your account, all rooms you own (including their files and snapshots), room memberships, and saved codes will be permanently deleted.
                        </p>
                      </div>
                    </div>
                  </div>

                  {isLocal ? (
                    <PasswordInput
                      id="delete-account-password"
                      label="Enter your current password to confirm"
                      value={deletePassword}
                      onChange={(e) => {
                        setDeletePassword(e.target.value);
                        setDeleteError(null);
                      }}
                      required
                      showStrength={false}
                    />
                  ) : (
                    <div>
                      <label
                        htmlFor="delete-confirm-text"
                        className="mb-1.5 block text-xs font-medium text-foreground"
                      >
                        Type <span className="font-mono font-semibold text-destructive">DELETE</span> to confirm
                      </label>
                      <input
                        id="delete-confirm-text"
                        type="text"
                        value={deleteConfirmText}
                        onChange={(e) => {
                          setDeleteConfirmText(e.target.value);
                          setDeleteError(null);
                        }}
                        placeholder="DELETE"
                        autoComplete="off"
                        className="h-10 w-full rounded-xl border border-border bg-background px-3.5 font-mono text-sm text-foreground outline-none transition placeholder:text-muted-foreground/50 focus:border-destructive focus:ring-2 focus:ring-destructive/20"
                      />
                    </div>
                  )}

                  {deleteError && (
                    <div className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive">
                      {deleteError}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-9 rounded-lg border border-border bg-background px-4 text-xs font-medium text-foreground transition hover:bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!canDelete || deleteLoading}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-destructive px-4 text-xs font-semibold text-destructive-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {deleteLoading ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Trash2 size={13} />
                      )}
                      Delete Account
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
