import React, { useRef, useState, useEffect } from "react";
import { Users, ChevronDown, Save, Loader2, Download, PanelRight } from "lucide-react";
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
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowLanguageDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
    <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">
      {activeFile && (
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setShowLanguageDropdown((v) => !v)}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition hover:bg-muted"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span>{currentLanguage.name}</span>
            <ChevronDown
              size={12}
              className={`text-muted-foreground transition-transform ${showLanguageDropdown ? "rotate-180" : ""}`}
            />
          </button>

          {showLanguageDropdown && (
            <div className="absolute left-0 top-full z-50 mt-1.5 w-40 overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-elevated">
              {LANGUAGES.map((lang) => {
                const active = activeFile.language?.toLowerCase() === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-popover-foreground/80 hover:bg-muted hover:text-foreground"
                    }`}
                    onClick={() => {
                      onLanguageChange?.(lang.id);
                      setShowLanguageDropdown(false);
                    }}
                  >
                    {lang.name}
                    {active && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div
        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border/70 bg-card/60 px-2 text-[11px] font-medium text-muted-foreground"
        title="Realtime document synchronization status"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${syncDot}`} />
        <span className="hidden sm:inline">{syncLabel}</span>
      </div>

      <div className="flex-1" />

      {activeFile && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSave?.(false)}
            disabled={isSaving}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("collabcode:download-active-file"))}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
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
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-surface text-[10px] font-bold text-white"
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
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition ${
          isRightPanelOpen
            ? "border-primary/30 bg-primary/10 text-primary"
            : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <PanelRight size={15} />
      </button>
    </div>
  );
}
