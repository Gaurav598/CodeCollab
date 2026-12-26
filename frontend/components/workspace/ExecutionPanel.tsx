"use client";

import { useCallback, useEffect, useState } from "react";
import { Play, Loader2, Terminal, ChevronDown, ChevronUp, Trash2, Copy, Check, Lock } from "lucide-react";
import { runCode, ExecutionResult } from "@/services/executionService";

interface ExecutionPanelProps {
  fileId: string;
  language: string;
  getCode: () => string;
  disabled?: boolean;
  readOnly?: boolean;
}

export function ExecutionPanel({ fileId, language, getCode, disabled, readOnly }: ExecutionPanelProps) {
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [stdin, setStdin] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRun = useCallback(async () => {
    if (disabled || readOnly || running) return;
    setCollapsed(false);
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const response = await runCode({
        fileId,
        code: getCode(),
        language,
        stdin,
      });
      setResult(response);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Execution failed");
    } finally {
      setRunning(false);
    }
  }, [disabled, readOnly, fileId, getCode, language, running, stdin]);

  useEffect(() => {
    function runFromPalette() {
      void handleRun();
    }
    window.addEventListener("collabcode:run-active-file", runFromPalette);
    return () => window.removeEventListener("collabcode:run-active-file", runFromPalette);
  }, [handleRun]);

  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void handleRun();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [handleRun]);

  const handleCopyOutput = async () => {
    const text = [result?.stdout, result?.stderr, error].filter(Boolean).join("\n");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className={`flex flex-col border-t border-border bg-surface transition-all ${collapsed ? "h-10" : "h-56 min-h-[180px]"}`}>
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border/70 px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition hover:text-primary"
            aria-expanded={!collapsed}
          >
            <Terminal size={13} className="text-primary" />
            <span>Console</span>
            {collapsed ? <ChevronUp size={13} className="text-muted-foreground" /> : <ChevronDown size={13} className="text-muted-foreground" />}
          </button>
          <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
            {language || "text"}
          </span>
          {result && (
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
                result.exitCode === 0
                  ? "border-success/30 bg-success/10 text-success"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              Exit {result.exitCode} · {result.executionTimeMs}ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!collapsed && (result?.stdout || result?.stderr || error) && (
            <button
              type="button"
              onClick={() => void handleCopyOutput()}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title="Copy output"
            >
              {copied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => { setResult(null); setError(null); setStdin(""); }}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            title="Clear console"
          >
            <Trash2 size={11} />
            <span className="hidden sm:inline">Clear</span>
          </button>
          {readOnly ? (
            <span className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-muted px-2.5 text-[11px] font-medium text-muted-foreground">
              <Lock size={11} />
              View only
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void handleRun()}
              disabled={disabled || running}
              title="Run active file (Ctrl+Enter)"
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-success px-3 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {running ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  Running
                </>
              ) : (
                <>
                  <Play size={11} fill="currentColor" />
                  Run
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 bg-background p-2 sm:grid-cols-2">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
            <div className="border-b border-border/70 bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Stdin
            </div>
            <textarea
              className="flex-1 resize-none bg-transparent p-2.5 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/50"
              placeholder="Optional program input…"
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
            />
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
            <div className="border-b border-border/70 bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Output
            </div>
            <div className="flex-1 overflow-auto p-2.5 font-mono text-xs leading-relaxed">
              {error && <pre className="whitespace-pre-wrap text-destructive">{error}</pre>}
              {result?.stderr && <pre className="mb-1.5 whitespace-pre-wrap text-destructive">{result.stderr}</pre>}
              {result?.stdout && <pre className="whitespace-pre-wrap text-foreground">{result.stdout}</pre>}
              {!error && !result && !running && (
                <p className="text-muted-foreground/70">
                  Press <kbd className="rounded border border-border bg-surface px-1 py-0.5 text-[10px]">Ctrl+Enter</kbd> or click Run to execute.
                </p>
              )}
              {running && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 size={12} className="animate-spin text-primary" />
                  Executing in sandbox…
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
