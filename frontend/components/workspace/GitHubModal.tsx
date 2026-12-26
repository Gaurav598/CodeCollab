"use client";

import { useEffect, useState } from "react";
import { GitBranch, Download, Upload, X, Loader2, CheckCircle2, AlertCircle, Lock } from "lucide-react";
import { importGitHubRepo, pushGitHubRepo } from "@/services/workspaceService";

interface GitHubModalProps {
  isOpen: boolean;
  roomCode: string;
  onClose: () => void;
  onImported: () => void;
}

type Tab = "import" | "push";

export function GitHubModal({ isOpen, roomCode, onClose, onImported }: GitHubModalProps) {
  const [tab, setTab] = useState<Tab>("import");
  const [repoUrl, setRepoUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [subpath, setSubpath] = useState("");
  const [commitMessage, setCommitMessage] = useState("Sync workspace from CollabCode");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim() || loading) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await importGitHubRepo(roomCode, {
        repoUrl: repoUrl.trim(),
        branch: branch.trim() || undefined,
        subpath: subpath.trim() || undefined,
        token: token.trim() || undefined,
      });
      setSuccess(
        `Imported ${res.importedCount} file${res.importedCount === 1 ? "" : "s"} from ${res.repository}@${res.branch}` +
          (res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : "")
      );
      onImported();
    } catch (err: any) {
      setError(err?.message || "Failed to import repository");
    } finally {
      setLoading(false);
    }
  };

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim() || !token.trim() || loading) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await pushGitHubRepo(roomCode, {
        repoUrl: repoUrl.trim(),
        branch: branch.trim() || "main",
        commitMessage: commitMessage.trim() || "Sync workspace from CollabCode",
        token: token.trim(),
      });
      setSuccess(
        `Pushed ${res.pushedCount} file${res.pushedCount === 1 ? "" : "s"} to ${res.repository}@${res.branch}` +
          (res.failedCount > 0 ? ` (${res.failedCount} failed)` : "")
      );
      setToken("");
    } catch (err: any) {
      setError(err?.message || "Failed to push files to GitHub");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="GitHub repository sync"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-12 items-center justify-between border-b border-border bg-surface px-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <GitBranch size={15} />
            </span>
            <h2 className="text-sm font-semibold text-foreground">GitHub Sync</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-border bg-background p-1">
          <button
            type="button"
            onClick={() => { setTab("import"); setError(""); setSuccess(""); }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              tab === "import" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Download size={13} />
            Import Repo
          </button>
          <button
            type="button"
            onClick={() => { setTab("push"); setError(""); setSuccess(""); }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              tab === "push" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Upload size={13} />
            Push Workspace
          </button>
        </div>

        <form onSubmit={tab === "import" ? handleImport : handlePush} className="space-y-3.5 p-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              Repository URL or <span className="font-mono text-muted-foreground">owner/repo</span>
            </label>
            <input
              type="text"
              required
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/70"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Branch <span className="text-muted-foreground">(optional)</span>
              </label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder={tab === "import" ? "Default branch" : "main"}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/70"
              />
            </div>

            {tab === "import" ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Folder filter <span className="text-muted-foreground">(optional)</span>
                </label>
                <input
                  type="text"
                  value={subpath}
                  onChange={(e) => setSubpath(e.target.value)}
                  placeholder="e.g. src"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/70"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Commit message</label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  placeholder="Sync workspace from CollabCode"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/70"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Lock size={11} className="text-muted-foreground" />
              GitHub Personal Access Token{" "}
              <span className="text-muted-foreground">
                {tab === "import" ? "(optional — only for private repos)" : "(required · Contents: Write)"}
              </span>
            </label>
            <input
              type="password"
              required={tab === "push"}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="github_pat_…"
              autoComplete="off"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary/70"
            />
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              Used once for this request only — never logged or saved on the server.
              {tab === "import" && " Imports up to 25 text/code files (≤100 KB each) with folder structure."}
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading || !repoUrl.trim() || (tab === "push" && !token.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : tab === "import" ? <Download size={13} /> : <Upload size={13} />}
              {tab === "import" ? "Import Files" : "Push to GitHub"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
