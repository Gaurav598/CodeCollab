"use client";

import { useEffect, useState } from "react";
import { DiffEditor } from "@monaco-editor/react";
import { Sparkles, Check, X, Columns2, AlignJustify } from "lucide-react";
import { useThemeStore } from "@/store/themeStore";

export interface AiDiffProposal {
  title: string;
  summary: string;
  provider?: string;
  originalCode: string;
  proposedCode: string;
  language: string;
  filePath: string;
}

interface AiDiffModalProps {
  proposal: AiDiffProposal | null;
  readOnly: boolean;
  onAccept: (proposedCode: string) => void;
  onReject: () => void;
}

function normalizeLanguage(lang?: string): string {
  const lower = (lang || "plaintext").toLowerCase();
  return lower === "c++" ? "cpp" : lower;
}

export function AiDiffModal({ proposal, readOnly, onAccept, onReject }: AiDiffModalProps) {
  const theme = useThemeStore((s) => s.theme);
  const [sideBySide, setSideBySide] = useState(true);

  useEffect(() => {
    if (!proposal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onReject();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [proposal, onReject]);

  if (!proposal) return null;

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="AI inline diff preview"
      onClick={onReject}
    >
      <div
        className="flex h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Sparkles size={15} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-foreground">
                {proposal.title} · <span className="font-mono text-xs text-muted-foreground">{proposal.filePath}</span>
              </h2>
            </div>
            {proposal.provider && (
              <span className="hidden rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground sm:inline">
                {proposal.provider}
              </span>
            )}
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
              onClick={onReject}
              aria-label="Close diff preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {proposal.summary && (
          <div className="border-b border-border/70 bg-surface/50 px-4 py-2.5 text-xs leading-relaxed text-muted-foreground">
            {proposal.summary}
          </div>
        )}

        <div className="relative min-h-0 flex-1 bg-background">
          <DiffEditor
            original={proposal.originalCode}
            modified={proposal.proposedCode}
            language={normalizeLanguage(proposal.language)}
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
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-border bg-surface px-4 py-3">
          <span className="text-[11px] text-muted-foreground">
            Left: current live code · Right: AI proposed change (synced to all collaborators on accept)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReject}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              <X size={13} />
              Reject
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onAccept(proposal.proposedCode)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground transition hover:opacity-90"
              >
                <Check size={13} />
                Accept &amp; Apply Diff
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
