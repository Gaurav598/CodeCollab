import React from "react";
import { Users, Save, Loader2, Download, PanelRightClose, PanelRightOpen, History, Radio } from "lucide-react";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { UserAwareness } from "../../hooks/useAwareness";
import { TabData } from "@/store/workspaceStore";

interface PresencePanelProps {
  users: UserAwareness[];
  activeFile?: TabData;
  userRole?: string;
  onLanguageChange?: (language: string) => void;
  onSave?: (showSavedCodes: boolean) => void;
  onOpenHistory?: () => void;
  isSaving?: boolean;
  syncStatus?: "connecting" | "syncing" | "live" | "offline";
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  isPresenting?: boolean;
  onTogglePresenting?: () => void;
  presenterId?: string | null;
  followingUserId?: string | null;
  onToggleFollowUser?: (userId: string) => void;
}

const LANGUAGES = [
  { id: "java", name: "Java" },
  { id: "c", name: "C" },
  { id: "cpp", name: "C++" },
  { id: "python", name: "Python" },
  { id: "javascript", name: "JavaScript" },
  { id: "typescript", name: "TypeScript" },
  { id: "go", name: "Go" },
];

export function PresencePanel({
  users,
  activeFile,
  userRole,
  onLanguageChange,
  onSave,
  onOpenHistory,
  isSaving,
  syncStatus = "offline",
  isRightPanelOpen,
  onToggleRightPanel,
  isPresenting = false,
  onTogglePresenting,
  presenterId,
  followingUserId,
  onToggleFollowUser,
}: PresencePanelProps) {
  const currentLanguage =
    LANGUAGES.find((l) => l.id === activeFile?.language?.toLowerCase()) || {
      id: activeFile?.language || "plaintext",
      name: activeFile?.language || "Plain Text",
    };

  const syncDot =
    syncStatus === "live"
      ? "bg-success"
      : syncStatus === "offline"
      ? "bg-destructive"
      : "bg-warning animate-pulse";

  const syncLabel =
    syncStatus === "live"
      ? "Synced"
      : syncStatus === "syncing"
      ? "Syncing…"
      : syncStatus === "connecting"
      ? "Connecting…"
      : "Offline";

  return (
    <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-background px-3">
      {activeFile && (
        <SelectMenu
          value={currentLanguage.id}
          onChange={(lang) => onLanguageChange?.(lang)}
          ariaLabel="Select language"
          menuWidth={156}
          leadingDotColor="hsl(var(--primary))"
          options={LANGUAGES.map((l) => ({ value: l.id, label: l.name }))}
        />
      )}

      <div
        className="inline-flex h-7 items-center gap-1.5 px-2 text-[11px] font-medium text-muted-foreground"
        title="Realtime document synchronization status"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${syncDot}`} />
        <span className="hidden sm:inline">{syncLabel}</span>
      </div>

      <div className="flex-1" />

      {activeFile && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenHistory}
            title="Code history & diff restore"
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <History size={13} />
            <span className="hidden lg:inline">History</span>
          </button>

          <button
            type="button"
            onClick={() => onSave?.(false)}
            disabled={isSaving}
            title="Save personal checkpoint"
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={12} className="animate-spin text-primary" /> : <Save size={12} className="text-primary" />}
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("collabcode:download-active-file"))}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            title="Download file"
          >
            <Download size={12} />
            <span className="hidden xl:inline">Export</span>
          </button>
        </div>
      )}

      <div className="mx-1 h-4 w-px bg-border" />

      {userRole !== "viewer" && onTogglePresenting && (
        <button
          type="button"
          onClick={onTogglePresenting}
          title={isPresenting ? "Stop Spotlight mode" : "Start Spotlight (Follow-me) mode"}
          className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition ${
            isPresenting
              ? "border border-primary/40 bg-primary/15 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Radio size={13} className={isPresenting ? "animate-pulse" : ""} />
          <span className="hidden xl:inline">{isPresenting ? "Presenting" : "Spotlight"}</span>
        </button>
      )}

      <div className="flex items-center gap-2">
        <div className="flex -space-x-1.5">
          {users.slice(0, 4).map((user) => {
            const isUserPresenting = presenterId === user.id;
            const isFollowing = followingUserId === user.id;
            return (
              <button
                key={user.id}
                type="button"
                onClick={() => isUserPresenting && onToggleFollowUser?.(user.id)}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-semibold text-white transition ${
                  isFollowing
                    ? "border-primary ring-2 ring-primary/40"
                    : isUserPresenting
                    ? "cursor-pointer border-primary/70 ring-1 ring-primary/40"
                    : "cursor-default border-background"
                }`}
                style={{ backgroundColor: user.color }}
                title={
                  isFollowing
                    ? `Following ${user.name} (click to stop)`
                    : isUserPresenting
                    ? `${user.name} is presenting (click to follow)`
                    : user.name
                }
              >
                {user.name.substring(0, 2).toUpperCase()}
              </button>
            );
          })}
        </div>
        <span className="hidden items-center gap-1 text-[11px] font-medium tabular-nums text-muted-foreground lg:inline-flex">
          <Users size={12} />
          {users.length}
        </span>
      </div>

      <button
        type="button"
        onClick={onToggleRightPanel}
        aria-label={isRightPanelOpen ? "Hide AI, Chat & Video panel" : "Show AI, Chat & Video panel"}
        aria-pressed={Boolean(isRightPanelOpen)}
        title={isRightPanelOpen ? "Hide AI, Chat & Video panel" : "Show AI, Chat & Video panel"}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-all duration-200 active:scale-95 ${
          isRightPanelOpen
            ? "border-primary/35 bg-primary/15 text-primary shadow-[0_0_12px_-4px_hsl(var(--primary)/0.65)] hover:bg-primary/20"
            : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        {isRightPanelOpen ? (
          <PanelRightClose size={15} className="transition-transform duration-200" />
        ) : (
          <PanelRightOpen size={15} className="transition-transform duration-200" />
        )}
      </button>
    </div>
  );
}
