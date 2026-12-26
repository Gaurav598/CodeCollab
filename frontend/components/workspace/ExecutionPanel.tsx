"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  Loader2,
  Terminal,
  ChevronDown,
  ChevronUp,
  Trash2,
  Copy,
  Check,
  Lock,
  CornerDownLeft,
} from "lucide-react";
import {
  runCode,
  startInteractiveSession,
  streamSessionEvents,
  sendSessionInput,
  killExecutionSession,
  ExecutionResult,
} from "@/services/executionService";

interface ExecutionPanelProps {
  fileId: string;
  language: string;
  getCode: () => string;
  disabled?: boolean;
  readOnly?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onEnsureExpanded?: () => void;
}

type ConsoleMode = "interactive" | "batch";

export function ExecutionPanel({
  fileId,
  language,
  getCode,
  disabled,
  readOnly,
  collapsed: controlledCollapsed,
  onToggleCollapse,
  onEnsureExpanded,
}: ExecutionPanelProps) {
  const [mode, setMode] = useState<ConsoleMode>("interactive");
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const collapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;
  const toggleCollapsed = useCallback(() => {
    if (onToggleCollapse) onToggleCollapse();
    else setInternalCollapsed((v) => !v);
  }, [onToggleCollapse]);
  const expandPanel = useCallback(() => {
    if (onEnsureExpanded) onEnsureExpanded();
    else if (controlledCollapsed && onToggleCollapse) onToggleCollapse();
    else setInternalCollapsed(false);
  }, [onEnsureExpanded, controlledCollapsed, onToggleCollapse]);
  const [copied, setCopied] = useState(false);

  // Batch mode state
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [stdin, setStdin] = useState("");
  const [batchRunning, setBatchRunning] = useState(false);

  // Interactive PTY mode state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [interactiveOutput, setInteractiveOutput] = useState("");
  const [interactiveError, setInteractiveError] = useState<string | null>(null);
  const [interactiveMeta, setInteractiveMeta] = useState<{ exitCode: number; executionTimeMs: number } | null>(null);
  const [inputDraft, setInputDraft] = useState("");
  const [sendingInput, setSendingInput] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const activeSessionRef = useRef<string | null>(null);
  const terminalScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isRunning = batchRunning || starting || sessionId !== null;

  useEffect(() => {
    activeSessionRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    if (terminalScrollRef.current) {
      terminalScrollRef.current.scrollTop = terminalScrollRef.current.scrollHeight;
    }
  }, [interactiveOutput, interactiveError, interactiveMeta, sessionId]);

  useEffect(() => {
    if (sessionId && !collapsed) {
      inputRef.current?.focus();
    }
  }, [sessionId, collapsed]);

  // Clean up running session on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (activeSessionRef.current) {
        void killExecutionSession(activeSessionRef.current);
      }
    };
  }, []);

  const handleStop = useCallback(async () => {
    abortRef.current?.abort();
    const sid = activeSessionRef.current;
    activeSessionRef.current = null;
    setSessionId(null);
    setStarting(false);
    if (sid) {
      await killExecutionSession(sid);
      setInteractiveOutput((prev) => prev + (prev && !prev.endsWith("\n") ? "\n" : "") + "[Stopped by user]\n");
    }
  }, []);

  const handleRunInteractive = useCallback(async () => {
    abortRef.current?.abort();
    if (activeSessionRef.current) {
      void killExecutionSession(activeSessionRef.current);
      activeSessionRef.current = null;
    }

    expandPanel();
    setStarting(true);
    setSessionId(null);
    setInteractiveOutput("");
    setInteractiveError(null);
    setInteractiveMeta(null);
    setInputDraft("");

    try {
      const startRes = await startInteractiveSession({
        fileId,
        code: getCode(),
        language,
      });

      if (startRes.compileError || !startRes.sessionId) {
        setStarting(false);
        setInteractiveOutput(startRes.stdout || "");
        setInteractiveError(startRes.stderr || startRes.error || "Compilation failed");
        setInteractiveMeta({ exitCode: startRes.exitCode, executionTimeMs: startRes.executionTimeMs });
        return;
      }

      const sid = startRes.sessionId;
      activeSessionRef.current = sid;
      setSessionId(sid);
      setStarting(false);

      const controller = new AbortController();
      abortRef.current = controller;

      await streamSessionEvents(sid, controller.signal, (evt) => {
        if (evt.type === "output") {
          setInteractiveOutput((prev) => prev + evt.data);
        } else if (evt.type === "exit") {
          setInteractiveMeta({ exitCode: evt.exitCode, executionTimeMs: evt.executionTimeMs });
          activeSessionRef.current = null;
          setSessionId(null);
        }
      });

      if (activeSessionRef.current === sid) {
        activeSessionRef.current = null;
        setSessionId(null);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setStarting(false);
      activeSessionRef.current = null;
      setSessionId(null);
      setInteractiveError(err instanceof Error ? err.message : "Interactive execution failed");
    }
  }, [fileId, getCode, language, expandPanel]);

  const handleRunBatch = useCallback(async () => {
    expandPanel();
    setBatchRunning(true);
    setBatchError(null);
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
      setBatchError(err instanceof Error ? err.message : "Execution failed");
    } finally {
      setBatchRunning(false);
    }
  }, [fileId, getCode, language, stdin, expandPanel]);

  const handleRun = useCallback(async () => {
    if (disabled || readOnly) return;
    if (mode === "interactive") {
      if (starting || sessionId) return;
      await handleRunInteractive();
    } else {
      if (batchRunning) return;
      await handleRunBatch();
    }
  }, [disabled, readOnly, mode, starting, sessionId, batchRunning, handleRunInteractive, handleRunBatch]);

  const handleSendInput = async (e: React.FormEvent) => {
    e.preventDefault();
    const sid = activeSessionRef.current;
    if (!sid || sendingInput) return;
    const payload = inputDraft + "\n";
    setInputDraft("");
    setSendingInput(true);
    try {
      await sendSessionInput(sid, payload);
    } catch {
      // Session may have just exited; stream handles exit state.
    } finally {
      setSendingInput(false);
      inputRef.current?.focus();
    }
  };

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

  const handleClear = () => {
    if (mode === "interactive") {
      setInteractiveOutput("");
      setInteractiveError(null);
      setInteractiveMeta(null);
    } else {
      setResult(null);
      setBatchError(null);
      setStdin("");
    }
  };

  const activeMeta = mode === "interactive" ? interactiveMeta : result;
  const hasCopyable =
    mode === "interactive"
      ? Boolean(interactiveOutput || interactiveError)
      : Boolean(result?.stdout || result?.stderr || batchError);

  const handleCopyOutput = async () => {
    const text =
      mode === "interactive"
        ? [interactiveOutput, interactiveError].filter(Boolean).join("\n")
        : [result?.stdout, result?.stderr, batchError].filter(Boolean).join("\n");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  // Split interactive output so the active prompt line can appear right next to the live cursor input.
  const lines = interactiveOutput.split("\n");
  const hasTrailingPrompt = Boolean(sessionId && interactiveOutput.length > 0 && !interactiveOutput.endsWith("\n"));
  const completedOutput = hasTrailingPrompt ? lines.slice(0, -1).join("\n") : interactiveOutput;
  const activePrompt = hasTrailingPrompt ? lines[lines.length - 1] : "";

  return (
    <div className="flex h-full w-full flex-col bg-surface">
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        <div className="flex h-full min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold transition-all duration-200 active:scale-95 ${
              !collapsed
                ? "border-primary/35 bg-primary/12 text-primary hover:bg-primary/20"
                : "border-transparent text-foreground hover:bg-muted hover:text-primary"
            }`}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand console (or drag top border)" : "Collapse console (or drag top border)"}
          >
            <Terminal size={13} />
            <span>Console</span>
            {collapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          <div className="h-3.5 w-px bg-border" />

          <div className="flex h-full items-center gap-3">
            <button
              type="button"
              onClick={() => setMode("interactive")}
              className={`relative inline-flex h-full items-center text-[11.5px] font-medium transition ${
                mode === "interactive" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Interactive
              {mode === "interactive" && <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-primary" />}
            </button>
            <button
              type="button"
              onClick={() => setMode("batch")}
              className={`relative inline-flex h-full items-center text-[11.5px] font-medium transition ${
                mode === "batch" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Batch Stdin
              {mode === "batch" && <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-primary" />}
            </button>
          </div>

          <span className="hidden rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground md:inline">
            {language || "text"}
          </span>

          {sessionId && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              Live
            </span>
          )}

          {activeMeta && !sessionId && (
            <span
              className={`font-mono text-[10.5px] font-medium tabular-nums ${
                activeMeta.exitCode === 0 ? "text-success" : "text-destructive"
              }`}
            >
              Exit {activeMeta.exitCode} · {activeMeta.executionTimeMs}ms
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!collapsed && hasCopyable && (
            <button
              type="button"
              onClick={() => void handleCopyOutput()}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title="Copy output"
            >
              {copied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
            </button>
          )}
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            title="Clear console"
          >
            <Trash2 size={11} />
            <span className="hidden sm:inline">Clear</span>
          </button>
          {readOnly ? (
            <span className="inline-flex h-6 items-center gap-1 rounded bg-muted px-2 text-[11px] font-medium text-muted-foreground">
              <Lock size={11} />
              View only
            </span>
          ) : sessionId ? (
            <button
              type="button"
              onClick={() => void handleStop()}
              title="Stop running program"
              className="inline-flex h-6 items-center gap-1.5 rounded bg-destructive px-2.5 text-[11.5px] font-semibold text-white transition hover:opacity-90"
            >
              <Square size={9} fill="currentColor" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleRun()}
              disabled={disabled || isRunning}
              title="Run active file (Ctrl+Enter)"
              className="inline-flex h-6 items-center gap-1.5 rounded bg-success px-2.5 text-[11.5px] font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {starting || batchRunning ? (
                <>
                  <Loader2 size={11} className="animate-spin" />
                  Running
                </>
              ) : (
                <>
                  <Play size={10} fill="currentColor" />
                  Run
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {!collapsed && mode === "interactive" && (
        <div
          ref={terminalScrollRef}
          onClick={() => inputRef.current?.focus()}
          className="flex-1 cursor-text overflow-auto bg-background px-4 py-3 font-mono text-[12.5px] leading-relaxed"
        >
          {!interactiveOutput && !interactiveError && !starting && !sessionId && (
            <p className="text-muted-foreground/75">
              Press <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px]">Ctrl+Enter</kbd> or click{" "}
              <span className="font-semibold text-success">Run</span> to start an interactive terminal session.
              Prompts like <code className="text-primary">cin</code> / <code className="text-primary">input()</code> /{" "}
              <code className="text-primary">Scanner</code> will pause live for your input.
            </p>
          )}

          {starting && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Loader2 size={12} className="animate-spin text-primary" />
              Compiling &amp; starting interactive terminal…
            </p>
          )}

          {completedOutput && (
            <pre className="whitespace-pre-wrap break-words text-foreground">{completedOutput}</pre>
          )}

          {interactiveError && (
            <pre className="mt-1 whitespace-pre-wrap break-words text-destructive">{interactiveError}</pre>
          )}

          {sessionId && (
            <form onSubmit={handleSendInput} className="flex items-center gap-1.5 pt-0.5">
              {activePrompt ? (
                <span className="shrink-0 whitespace-pre text-foreground">{activePrompt}</span>
              ) : (
                <span className="shrink-0 font-bold text-primary">&gt;</span>
              )}
              <input
                ref={inputRef}
                type="text"
                value={inputDraft}
                onChange={(e) => setInputDraft(e.target.value)}
                placeholder={activePrompt ? "Type value and press Enter…" : "Type input and press Enter…"}
                aria-label="Interactive terminal input"
                autoComplete="off"
                spellCheck={false}
                className="min-w-[120px] flex-1 bg-transparent font-mono text-xs text-primary caret-primary outline-none placeholder:text-muted-foreground/45"
              />
              <button
                type="submit"
                disabled={sendingInput}
                title="Send line (Enter)"
                className="inline-flex h-5 items-center gap-1 rounded border border-primary/30 bg-primary/10 px-1.5 text-[10px] font-semibold text-primary transition hover:bg-primary/20"
              >
                <CornerDownLeft size={10} />
                Enter
              </button>
            </form>
          )}
        </div>
      )}

      {!collapsed && mode === "batch" && (
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border bg-background sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="flex min-h-0 flex-col">
            <div className="flex h-7 shrink-0 items-center border-b border-border/60 bg-surface/60 px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Stdin
            </div>
            <textarea
              className="flex-1 resize-none bg-transparent px-3.5 py-2.5 font-mono text-[12.5px] text-foreground outline-none placeholder:text-muted-foreground/45"
              placeholder="Paste all input lines before clicking Run…"
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
            />
          </div>

          <div className="flex min-h-0 flex-col">
            <div className="flex h-7 shrink-0 items-center border-b border-border/60 bg-surface/60 px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Output
            </div>
            <div className="flex-1 overflow-auto px-3.5 py-2.5 font-mono text-[12.5px] leading-relaxed">
              {batchError && <pre className="whitespace-pre-wrap text-destructive">{batchError}</pre>}
              {result?.stderr && <pre className="mb-1.5 whitespace-pre-wrap text-destructive">{result.stderr}</pre>}
              {result?.stdout && <pre className="whitespace-pre-wrap text-foreground">{result.stdout}</pre>}
              {!batchError && !result && !batchRunning && (
                <p className="text-muted-foreground/65">
                  Pre-supply input on the left and press <kbd className="rounded border border-border bg-surface px-1 py-0.5 text-[10px]">Ctrl+Enter</kbd> to run.
                </p>
              )}
              {batchRunning && (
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
