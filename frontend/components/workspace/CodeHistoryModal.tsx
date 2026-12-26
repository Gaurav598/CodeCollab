"use client";

import { useEffect, useState, useCallback } from "react";
import { DiffEditor } from "@monaco-editor/react";
import { History, Plus, RotateCcw, X, Loader2, Columns2, AlignJustify, Clock, User } from "lucide-react";
import {
  FileSnapshotSummary,
  FileSnapshotDetail,
  listFileSnapshots,
  createFileSnapshot,
  getFileSnapshot,
} from "@/services/workspaceService";
import { useThemeStore } from "@/store/themeStore";

interface CodeHistoryModalProps {
  isOpen: boolean;
  fileId: string;
  filePath: string;
  language: string;
  currentCode: string;
  readOnly: boolean;
  onClose: () => void;
  onRestore: (code: string, label: string) => void;
}

function normalizeLanguage(lang?: string): string {
  const lower = (lang || "plaintext").toLowerCase();
  return lower === "c++" ? "cpp" : lower;
}

export function CodeHistoryModal({
  isOpen,
  fileId,
  filePath,
  language,
  currentCode,
  readOnly,
  onClose,
  onRestore,
}: CodeHistoryModalProps) {
  const theme = useThemeStore((s) => s.theme);
  const [snapshots, setSnapshots] = useState<FileSnapshotSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<FileSnapshotDetail | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [sideBySide, setSideBySide] = useState(true);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    setError("");
    try {
      const list = await listFileSnapshots(fileId);
      setSnapshots(list);
      if (list.length > 0) {
        setSelectedId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0].id));
      } else {
        setSelectedId(null);
        setSelectedDetail(null);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load history");
    } finally {
      setLoadingList(false);
    }
  }, [fileId]);

  useEffect(() => {
    if (!isOpen) return;
    void loadList();
  }, [isOpen, loadList]);

  useEffect(() => {
    if (!isOpen || !selectedId) return;
    let cancelled = false;
    setLoadingDetail(true);
    getFileSnapshot(fileId, selectedId)
      .then((detail) => {
        if (!cancelled) setSelectedDetail(detail);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || "Failed to load snapshot");
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, fileId, selectedId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (readOnly || creating) return;
    setCreating(true);
    setError("");
    try {
      const created = await createFileSnapshot(fileId, label.trim() || "Manual checkpoint", currentCode);
      setLabel("");
      setSnapshots((prev) => [created, ...prev.filter((s) => s.id !== created.id)].slice(0, 30));
      setSelectedId(created.id);
      setSelectedDetail(created);
    } catch (err: any) {
      setError(err?.message || "Failed to create snapshot");
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Code history"
      onClick={onClose}
    >
      <div
        className="flex h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <History size={15} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-foreground">
                Code History · <span className="font-mono text-xs text-muted-foreground">{filePath}</span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setSideBySide(true)}
                title="Side-by-side diff"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  sideBySide ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Columns2 size={12} />
                Split
              </button>
              <button
                type="button"
                onClick={() => setSideBySide(false)}
                title="Inline diff"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  !sideBySide ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <AlignJustify size={12} />
                Inline
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1">
          {/* Left timeline rail */}
          <div className="flex w-72 shrink-0 flex-col border-r border-border bg-surface/60">
            {!readOnly && (
              <form onSubmit={handleCreate} className="border-b border-border p-3">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Checkpoint label…"
                    maxLength={80}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/70"
                  />
                  <button
                    type="submit"
                    disabled={creating}
                    title="Save snapshot of current file"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                  >
                    {creating ? <Loader2 size={12} className="animate-spin" /> : <Plus size={13} />}
                    Snap
                  </button>
                </div>
              </form>
            )}

            <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
              {loadingList ? (
                <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
                  <Loader2 size={15} className="mr-2 animate-spin text-primary" />
                  Loading timeline…
                </div>
              ) : snapshots.length === 0 ? (
                <div className="px-3 py-10 text-center">
                  <History size={24} className="mx-auto mb-2 text-muted-foreground/30" />
                  <p className="text-xs font-medium text-foreground">No snapshots yet</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    Create a checkpoint above or keep editing — auto-snapshots are captured every few minutes.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {snapshots.map((snap) => {
                    const active = snap.id === selectedId;
                    return (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() => setSelectedId(snap.id)}
                        className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-transparent bg-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-foreground">
                            {snap.label}
                          </span>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {snap.lineCount}L
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1 truncate">
                            <User size={10} />
                            {snap.authorName}
                          </span>
                          <span>·</span>
                          <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                            <Clock size={10} />
                            {new Date(snap.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right visual diff pane */}
          <div className="flex min-w-0 flex-1 flex-col bg-background">
            {error && (
              <div className="border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive">
                {error}
              </div>
            )}

            <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/70 bg-surface/40 px-4 text-[11px] text-muted-foreground">
              <span>
                {selectedDetail
                  ? `Snapshot (${new Date(selectedDetail.createdAt).toLocaleString()}) → Current live file`
                  : "Select a snapshot to compare with your current file"}
              </span>
              {selectedDetail && !readOnly && (
                <button
                  type="button"
                  onClick={() => onRestore(selectedDetail.content, selectedDetail.label)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition hover:opacity-90"
                >
                  <RotateCcw size={12} />
                  Restore This Version
                </button>
              )}
            </div>

            <div className="relative min-h-0 flex-1">
              {loadingDetail ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  <Loader2 size={16} className="mr-2 animate-spin text-primary" />
                  Loading diff…
                </div>
              ) : selectedDetail ? (
                <DiffEditor
                  original={selectedDetail.content}
                  modified={currentCode}
                  language={normalizeLanguage(language)}
                  theme={theme === "dark" ? "collabcode-dark" : "collabcode-light"}
                  options={{
                    readOnly: true,
                    renderSideBySide: sideBySide,
                    minimap: { enabled: false },
                    fontSize: 13,
                    lineHeight: 20,
                    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  {snapshots.length === 0
                    ? "Take your first snapshot to view time-travel diffs."
                    : "Choose a snapshot from the left timeline."}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
