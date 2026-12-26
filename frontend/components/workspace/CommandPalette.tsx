"use client";

import { useEffect, useMemo, useState } from "react";
import { Play, Search, MessageSquare, Video, PanelLeft, Code2, SunMoon, History, Sparkles, Radio, GitBranch } from "lucide-react";
import { FileEntry } from "@/services/workspaceService";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { useThemeStore } from "@/store/themeStore";
import { FileIcon } from "./FileIcon";

interface CommandPaletteProps {
  files: FileEntry[];
  roomCode: string;
  onRunCode: () => void;
  onToggleSidebar?: () => void;
}

export function CommandPalette({ files, roomCode, onRunCode, onToggleSidebar }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { openTab } = useWorkspaceStore();
  const { toggleTheme } = useThemeStore();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    function handleOpenEvent() {
      setOpen(true);
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("collabcode:open-command-palette", handleOpenEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("collabcode:open-command-palette", handleOpenEvent);
    };
  }, []);

  const items = useMemo(() => {
    const fileItems = files
      .filter((file) => !file.path.endsWith(".gitkeep"))
      .map((file) => ({
        id: `file-${file.id}`,
        label: file.path,
        detail: `File in ${roomCode}`,
        icon: <FileIcon name={file.path} size={15} />,
        run: () => openTab({ id: file.id, path: file.path, language: file.language }),
      }));

    const commandItems = [
      {
        id: "run",
        label: "Run active file",
        detail: "Ctrl+Enter · Sandbox execution",
        icon: <Play size={14} className="text-success" />,
        run: onRunCode,
      },
      {
        id: "history",
        label: "Open code history & diff",
        detail: "Time-travel snapshots & 1-click restore",
        icon: <History size={14} className="text-primary" />,
        run: () => window.dispatchEvent(new Event("collabcode:open-history")),
      },
      {
        id: "spotlight",
        label: "Toggle Spotlight (Follow-me) mode",
        detail: "Broadcast cursor & active file to room",
        icon: <Radio size={14} className="text-primary" />,
        run: () => window.dispatchEvent(new Event("collabcode:toggle-spotlight")),
      },
      {
        id: "ai",
        label: "Open AI diff assistant",
        detail: "Right panel · Inline diff preview",
        icon: <Sparkles size={14} className="text-primary" />,
        run: () => window.dispatchEvent(new CustomEvent("collabcode:right-panel-tab", { detail: "ai" })),
      },
      {
        id: "github",
        label: "GitHub import / push",
        detail: "Import public repo or push workspace files",
        icon: <GitBranch size={14} className="text-primary" />,
        run: () => window.dispatchEvent(new Event("collabcode:open-github-modal")),
      },
      {
        id: "saved",
        label: "Open saved codes",
        detail: "Restore personal checkpoints",
        icon: <Code2 size={14} className="text-primary" />,
        run: () => window.dispatchEvent(new Event("collabcode:open-saved-codes")),
      },
      {
        id: "chat",
        label: "Open room chat",
        detail: "Right panel",
        icon: <MessageSquare size={14} className="text-accent" />,
        run: () => window.dispatchEvent(new CustomEvent("collabcode:right-panel-tab", { detail: "chat" })),
      },
      {
        id: "video",
        label: "Open video call",
        detail: "Right panel · WebRTC",
        icon: <Video size={14} className="text-accent" />,
        run: () => window.dispatchEvent(new CustomEvent("collabcode:right-panel-tab", { detail: "video" })),
      },
      ...(onToggleSidebar
        ? [
            {
              id: "sidebar",
              label: "Toggle explorer sidebar",
              detail: "Workspace layout",
              icon: <PanelLeft size={14} className="text-muted-foreground" />,
              run: onToggleSidebar,
            },
          ]
        : []),
      {
        id: "theme",
        label: "Toggle dark / light theme",
        detail: "Appearance",
        icon: <SunMoon size={14} className="text-warning" />,
        run: toggleTheme,
      },
    ];

    return [...commandItems, ...fileItems];
  }, [files, roomCode, onRunCode, onToggleSidebar, openTab, toggleTheme]);

  const filtered = items
    .filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 14);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-4 pt-[14vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-popover shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3">
          <Search size={16} className="text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search files or run a command…"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>
        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                setOpen(false);
                setQuery("");
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-foreground">{item.label}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{item.detail}</span>
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No matches for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
