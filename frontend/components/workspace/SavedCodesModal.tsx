"use client";

import React, { useEffect, useState, useMemo } from "react";
import { X, Search, Trash2, Code2, Clock } from "lucide-react";
import { getSavedCodes, deleteSavedCode, SavedCode } from "@/services/workspaceService";
import { useModalStore } from "@/store/modalStore";

interface SavedCodesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestore: (savedCode: SavedCode) => void;
}

export function SavedCodesModal({ isOpen, onClose, onRestore }: SavedCodesModalProps) {
  const [savedCodes, setSavedCodes] = useState<SavedCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    void loadSavedCodes();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const loadSavedCodes = async () => {
    try {
      setLoading(true);
      const data = await getSavedCodes();
      setSavedCodes(data);
    } catch (err) {
      console.error("Failed to load saved codes:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const confirmed = await useModalStore
      .getState()
      .showConfirm("Delete Saved Code", "Permanently delete this saved snapshot?");
    if (!confirmed) return;
    try {
      await deleteSavedCode(id);
      setSavedCodes((prev) => prev.filter((sc) => sc.id !== id));
    } catch (err) {
      console.error("Failed to delete saved code", err);
    }
  };

  const filteredCodes = useMemo(() => {
    if (!search) return savedCodes;
    const lower = search.toLowerCase();
    return savedCodes.filter(
      (sc) =>
        sc.fileName.toLowerCase().includes(lower) ||
        sc.language.toLowerCase().includes(lower) ||
        sc.roomCode.toLowerCase().includes(lower)
    );
  }, [search, savedCodes]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-elevated"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Saved codes"
      >
        <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Saved Codes</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>

        <div className="border-b border-border bg-background p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search files, languages, or room codes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface py-2 pl-8 pr-3 text-xs text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/20"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex items-center justify-center p-10 text-xs text-muted-foreground">
              Loading saved codes…
            </div>
          ) : filteredCodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
              <Code2 className="mb-2 h-8 w-8 opacity-25" />
              <p className="text-xs font-medium text-foreground">No saved codes yet</p>
              <p className="mt-1 text-[11px]">Click Save inside any room to bookmark a snapshot.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredCodes.map((sc) => {
                const lineCount = (sc.code || "").split("\n").length;
                return (
                  <div
                    key={sc.id}
                    className="group flex cursor-pointer items-center justify-between rounded-lg border border-border bg-surface/60 px-3.5 py-2.5 transition hover:border-primary/40 hover:bg-surface"
                    onClick={() => onRestore(sc)}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-mono text-xs font-semibold text-foreground">
                          {sc.fileName}
                        </span>
                        <span className="rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-primary">
                          {sc.language}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {lineCount} lines
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span className="font-mono">Room {sc.roomCode}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} />
                          {new Date(sc.updatedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="ml-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition hover:opacity-90"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRestore(sc);
                        }}
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={(e) => void handleDelete(e, sc.id)}
                        className="rounded-md p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
