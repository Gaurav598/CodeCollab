"use client";

import { useWorkspaceStore } from "@/store/workspaceStore";
import { X } from "lucide-react";
import { FileIcon } from "./FileIcon";

export function Tabs() {
  const { openTabs, activeTabId, setActiveTab, closeTab } = useWorkspaceStore();

  if (openTabs.length === 0) {
    return (
      <div className="flex h-full min-w-0 flex-1 items-center px-3 text-xs text-muted-foreground">
        No open files
      </div>
    );
  }

  return (
    <div className="flex h-full min-w-0 flex-1 overflow-x-auto scrollbar-hide">
      {openTabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        const filename = tab.path.split("/").pop();

        return (
          <div
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`group relative flex h-full min-w-[120px] max-w-[200px] shrink-0 cursor-pointer items-center justify-between border-r border-border px-3 transition-colors ${
              isActive
                ? "bg-background text-foreground font-medium"
                : "bg-surface/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }`}
          >
            {isActive && (
              <div className="absolute inset-x-0 top-0 h-[2px] bg-primary" />
            )}
            <div className="mr-2 flex min-w-0 items-center gap-2">
              <FileIcon name={filename || ""} size={13} className="shrink-0" />
              <span className="truncate font-mono text-xs">{filename}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(tab.id);
              }}
              aria-label={`Close ${filename}`}
              className={`rounded p-0.5 transition hover:bg-muted hover:text-foreground ${
                isActive ? "opacity-70 hover:opacity-100" : "opacity-0 group-hover:opacity-70"
              }`}
            >
              <X size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
