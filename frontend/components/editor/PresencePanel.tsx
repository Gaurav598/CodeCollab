import React from "react";
import { Users, Save, Loader2, Download, PanelRight } from "lucide-react";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { UserAwareness } from "../../hooks/useAwareness";
import { TabData } from "@/store/workspaceStore";

interface PresencePanelProps {
  users: UserAwareness[];
  activeFile?: TabData;
  onLanguageChange?: (language: string) => void;
  onSave?: (showSavedCodes: boolean) => void;
  isSaving?: boolean;
  syncStatus?: "connecting" | "syncing" | "live" | "offline";
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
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
  onLanguageChange,
  onSave,
  isSaving,
  syncStatus = "offline",
  isRightPanelOpen,
  onToggleRightPanel,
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
            onClick={() => onSave?.(false)}
            disabled={isSaving}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={12} className="animate-spin text-primary" /> : <Save size={12} className="text-primary" />}
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("collabcode:download-active-file"))}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            title="Download file"
          >
            <Download size={12} />
            <span className="hidden md:inline">Export</span>
          </button>
        </div>
      )}

      <div className="mx-1 h-4 w-px bg-border" />

      <div className="flex items-center gap-2">
        <div className="flex -space-x-1.5">
          {users.slice(0, 4).map((user) => (
            <div
              key={user.id}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-background text-[10px] font-semibold text-white"
              style={{ backgroundColor: user.color }}
              title={user.name}
            >
              {user.name.substring(0, 2).toUpperCase()}
            </div>
          ))}
        </div>
        <span className="hidden items-center gap-1 text-[11px] font-medium tabular-nums text-muted-foreground lg:inline-flex">
          <Users size={12} />
          {users.length}
        </span>
      </div>

      <button
        type="button"
        onClick={onToggleRightPanel}
        aria-label={isRightPanelOpen ? "Hide right panel" : "Show right panel"}
        title={isRightPanelOpen ? "Hide Chat & Video panel" : "Show Chat & Video panel"}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
          isRightPanelOpen
            ? "bg-muted text-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <PanelRight size={15} />
      </button>
    </div>
  );
}
