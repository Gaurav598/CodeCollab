"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles, Send, Loader2, GitCompare, Bug, Wand2, BookOpen, CheckCircle2, AlertCircle } from "lucide-react";
import { AiFeature, AiMessage, runAiFeature } from "@/services/aiService";
import { TabData } from "@/store/workspaceStore";
import { AiDiffProposal } from "./AiDiffModal";

interface AiAssistantPanelProps {
  roomId: string;
  userRole?: string;
  activeFile: TabData | undefined;
  openFiles: TabData[];
  getCode: () => string;
  getSelection: () => string;
  onOpenDiffPreview: (proposal: AiDiffProposal) => void;
}

interface PanelEntry {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  provider?: string;
  proposedCode?: string;
  feature?: AiFeature;
}

function extractProposedCode(previewCode?: string, content?: string): string {
  if (previewCode && previewCode.trim()) return previewCode;
  if (!content) return "";
  const match = content.match(/```(?:\w+)?\n([\s\S]*?)```/);
  return match ? match[1].trimEnd() : "";
}

const QUICK_ACTIONS: Array<{ feature: AiFeature; label: string; prompt: string; icon: React.ReactNode }> = [
  { feature: "refactor", label: "Fix & Refactor", prompt: "Fix any bugs and improve clarity of this code.", icon: <Wand2 size={12} /> },
  { feature: "detect-bugs", label: "Find Bugs", prompt: "Find bugs or edge cases in this file.", icon: <Bug size={12} /> },
  { feature: "explain", label: "Explain", prompt: "Explain how this code works concisely.", icon: <BookOpen size={12} /> },
  { feature: "generate-tests", label: "Tests", prompt: "Generate unit tests for this code.", icon: <CheckCircle2 size={12} /> },
];

export function AiAssistantPanel({
  roomId,
  userRole,
  activeFile,
  openFiles,
  getCode,
  getSelection,
  onOpenDiffPreview,
}: AiAssistantPanelProps) {
  const [entries, setEntries] = useState<PanelEntry[]>([]);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const readOnly = userRole === "viewer";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries, loading]);

  const executeAi = useCallback(
    async (feature: AiFeature, instruction: string, autoOpenDiff: boolean) => {
      if (!activeFile) {
        setEntries((prev) => [
          ...prev,
          { id: `${Date.now()}-err`, role: "error", content: "Open a file first so AI has code context." },
        ]);
        return;
      }
      if (loading) return;

      const currentCode = getCode();
      const selection = getSelection();
      const conversation: AiMessage[] = entries
        .filter((e): e is PanelEntry & { role: "user" | "assistant" } => e.role === "user" || e.role === "assistant")
        .slice(-6)
        .map((e) => ({ role: e.role, content: e.content }));

      setEntries((prev) => [
        ...prev,
        { id: `${Date.now()}-u`, role: "user", content: instruction, feature },
      ]);
      setLoading(true);

      try {
        const res = await runAiFeature(feature, {
          roomId,
          fileId: activeFile.id,
          language: activeFile.language,
          path: activeFile.path,
          code: currentCode,
          selection: selection || undefined,
          instruction,
          contextFileIds: openFiles.filter((f) => f.id !== activeFile.id).map((f) => f.id).slice(0, 4),
          conversation,
        });

        const proposedCode = extractProposedCode(res.previewCode, res.content);
        const summary = res.content?.trim() || "AI proposed an update.";

        setEntries((prev) => [
          ...prev,
          {
            id: `${Date.now()}-a`,
            role: "assistant",
            content: summary,
            provider: res.provider,
            proposedCode: proposedCode || undefined,
            feature,
          },
        ]);

        if (autoOpenDiff && proposedCode && proposedCode !== currentCode) {
          onOpenDiffPreview({
            title: feature === "refactor" ? "AI Inline Diff Preview" : `AI ${feature} Preview`,
            summary: summary.replace(/```[\s\S]*?```/g, "").trim().slice(0, 220),
            provider: res.provider,
            originalCode: currentCode,
            proposedCode,
            language: activeFile.language,
            filePath: activeFile.path,
          });
        }
      } catch (err: any) {
        setEntries((prev) => [
          ...prev,
          {
            id: `${Date.now()}-e`,
            role: "error",
            content: err?.message || "AI provider unavailable. Configure an API key in backend env to enable AI.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [activeFile, entries, getCode, getSelection, loading, onOpenDiffPreview, openFiles, roomId]
  );

  // Listen for `@ai <prompt>` triggered from Room Chat
  useEffect(() => {
    const onChatAiTrigger = (e: Event) => {
      const instruction = (e as CustomEvent<string>).detail;
      if (instruction && instruction.trim()) {
        const feature: AiFeature = readOnly ? "explain" : "refactor";
        void executeAi(feature, instruction.trim(), !readOnly);
      }
    };
    window.addEventListener("collabcode:ai-request", onChatAiTrigger);
    return () => window.removeEventListener("collabcode:ai-request", onChatAiTrigger);
  }, [executeAi, readOnly]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;
    setPrompt("");
    const wantsEdit = !readOnly && /\b(fix|refactor|rewrite|add|change|update|optimize|convert|implement)\b/i.test(trimmed);
    void executeAi(wantsEdit ? "refactor" : "chat", trimmed, wantsEdit);
  };

  return (
    <div className="flex h-full w-full flex-col bg-surface text-foreground">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/70 px-3.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          <Sparkles size={12} className="text-primary" />
          AI Assistant
        </span>
        {activeFile && (
          <span className="max-w-[130px] truncate font-mono text-[10px] text-muted-foreground">
            {activeFile.path}
          </span>
        )}
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-1.5 border-b border-border/60 bg-background/40 px-3 py-2">
        {QUICK_ACTIONS.map((action) => {
          const disabled = loading || !activeFile || (readOnly && action.feature === "refactor");
          return (
            <button
              key={action.feature}
              type="button"
              disabled={disabled}
              onClick={() => void executeAi(action.feature, action.prompt, action.feature === "refactor")}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-45"
            >
              {action.icon}
              {action.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3 scrollbar-thin">
        {entries.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center px-3 text-center text-muted-foreground">
            <Sparkles size={24} className="mb-2 text-primary/40" />
            <p className="text-xs font-semibold text-foreground">Live AI Diff Assistant</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Ask to fix, refactor, or explain your active file — or type{" "}
              <span className="font-mono text-primary">@ai fix this</span> in Room Chat for an inline Monaco diff preview.
            </p>
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className={`flex flex-col ${entry.role === "user" ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[95%] rounded-xl px-3 py-2 text-[12px] leading-relaxed ${
                  entry.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : entry.role === "error"
                    ? "border border-destructive/30 bg-destructive/10 text-destructive"
                    : "border border-border bg-card text-foreground"
                }`}
              >
                {entry.role === "error" && (
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold">
                    <AlertCircle size={12} />
                    AI Request Failed
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words">{entry.content}</div>
                {entry.proposedCode && activeFile && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDiffPreview({
                        title: "AI Inline Diff Preview",
                        summary: entry.content.replace(/```[\s\S]*?```/g, "").trim().slice(0, 220),
                        provider: entry.provider,
                        originalCode: getCode(),
                        proposedCode: entry.proposedCode!,
                        language: activeFile.language,
                        filePath: activeFile.path,
                      })
                    }
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition hover:opacity-90"
                  >
                    <GitCompare size={12} />
                    Review Diff in Monaco
                  </button>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <Loader2 size={13} className="animate-spin text-primary" />
            Generating response…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-border bg-surface p-2.5">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder={readOnly ? "Ask AI to explain this file…" : "Ask AI to fix, refactor, or explain…"}
          rows={1}
          className="min-h-[36px] max-h-[110px] flex-1 resize-none rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary/70 scrollbar-thin"
        />
        <button
          type="submit"
          disabled={!prompt.trim() || loading}
          aria-label="Send AI prompt"
          className="inline-flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground transition hover:border-primary/50 hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}
