import { apiFetch, getAccessToken } from "./authService";
import { serviceConfig } from "./config";

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTimeMs: number;
}

export interface StartSessionResponse {
  sessionId: string | null;
  compileError: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTimeMs: number;
  error?: string | null;
}

export type SessionEvent =
  | { type: "output"; data: string }
  | { type: "exit"; exitCode: number; executionTimeMs: number; timedOut?: boolean };

export async function runCode(params: {
  fileId: string;
  code: string;
  language: string;
  stdin?: string;
}): Promise<ExecutionResult> {
  return apiFetch<ExecutionResult>("/execution/run", {
    method: "POST",
    body: JSON.stringify({
      fileId: params.fileId,
      code: params.code,
      language: params.language,
      stdin: params.stdin ?? "",
    }),
  });
}

export async function startInteractiveSession(params: {
  fileId: string;
  code: string;
  language: string;
}): Promise<StartSessionResponse> {
  return apiFetch<StartSessionResponse>("/execution/sessions", {
    method: "POST",
    body: JSON.stringify({
      fileId: params.fileId,
      code: params.code,
      language: params.language,
    }),
  });
}

export async function sendSessionInput(sessionId: string, data: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/execution/sessions/${encodeURIComponent(sessionId)}/input`, {
    method: "POST",
    body: JSON.stringify({ data }),
  });
}

export async function killExecutionSession(sessionId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/execution/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  }).catch(() => undefined);
}

export async function streamSessionEvents(
  sessionId: string,
  signal: AbortSignal,
  onEvent: (event: SessionEvent) => void
): Promise<void> {
  const token = getAccessToken();
  const headers: Record<string, string> = { Accept: "text/event-stream" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(
    `${serviceConfig.apiBaseUrl}/execution/sessions/${encodeURIComponent(sessionId)}/events`,
    { headers, signal, credentials: "include" }
  );

  if (!response.ok || !response.body) {
    throw new Error(`Stream connection failed (HTTP ${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sepIndex = buffer.indexOf("\n\n");
      while (sepIndex !== -1) {
        const frame = buffer.slice(0, sepIndex);
        buffer = buffer.slice(sepIndex + 2);
        for (const rawLine of frame.split("\n")) {
          if (rawLine.startsWith("data:")) {
            const payload = rawLine.slice(5).trim();
            if (!payload) continue;
            try {
              onEvent(JSON.parse(payload) as SessionEvent);
            } catch {
              // ignore malformed keepalive chunk
            }
          }
        }
        sepIndex = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}
