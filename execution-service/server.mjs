import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PTY_WRAPPER = path.join(__dirname, "pty_wrapper.py");
const UNBUFFER_OBJ = path.join(__dirname, "unbuffer.o");
const PORT = Number(process.env.PORT || 4000);
const API_KEY = (process.env.EXECUTION_ENGINE_API_KEY || "").trim();
const SANDBOX_ROOT = process.env.SANDBOX_ROOT || "/sandbox";
const MAX_BODY_BYTES = 128 * 1024;
const MAX_INPUT_BYTES = 4 * 1024;
const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_RUN_TIMEOUT_MS = Number(process.env.MAX_RUN_TIMEOUT_MS || 10000);
const DEFAULT_RUN_TIMEOUT_MS = Number(process.env.DEFAULT_RUN_TIMEOUT_MS || 5000);
const MAX_COMPILE_TIMEOUT_MS = 15000;
const MAX_CONCURRENT_JOBS = Number(process.env.MAX_CONCURRENT_JOBS || 6);
const MAX_SESSION_LIFETIME_MS = Number(process.env.MAX_SESSION_LIFETIME_MS || 60000);
const MAX_SESSION_IDLE_MS = Number(process.env.MAX_SESSION_IDLE_MS || 45000);

let activeJobs = 0;
const sessions = new Map();

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function isAuthorized(req) {
  if (!API_KEY) return true;
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return false;
  const provided = Buffer.from(header.slice(7), "utf8");
  const expected = Buffer.from(API_KEY, "utf8");
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request payload too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(Object.assign(new Error("Invalid JSON body"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function detectJavaClassName(source) {
  const match = source.match(/\bpublic\s+(?:final\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)\b/);
  if (match) return match[1];
  const anyClass = source.match(/\bclass\s+([A-Za-z_][A-Za-z0-9_]*)\b/);
  return anyClass ? anyClass[1] : "Main";
}

function normalizeRequest(body) {
  const rawLang = typeof body.language === "string" ? body.language.trim().toLowerCase() : "";
  const language = rawLang === "c++" ? "cpp" : rawLang === "js" ? "javascript" : rawLang === "ts" ? "typescript" : rawLang === "py" ? "python" : rawLang;

  let sourceCode = "";
  if (typeof body.sourceCode === "string") {
    sourceCode = body.sourceCode;
  } else if (Array.isArray(body.files) && body.files.length > 0 && typeof body.files[0]?.content === "string") {
    sourceCode = body.files[0].content;
  }

  const stdin = typeof body.stdin === "string" ? body.stdin : "";
  const requestedRunTimeout = Number(body.run_timeout ?? body.timeoutMs ?? DEFAULT_RUN_TIMEOUT_MS);
  const runTimeoutMs = Math.min(Math.max(Number.isFinite(requestedRunTimeout) ? requestedRunTimeout : DEFAULT_RUN_TIMEOUT_MS, 250), MAX_RUN_TIMEOUT_MS);
  const requestedCompileTimeout = Number(body.compile_timeout ?? Math.max(runTimeoutMs, 10000));
  const compileTimeoutMs = Math.min(Math.max(Number.isFinite(requestedCompileTimeout) ? requestedCompileTimeout : 10000, 3000), MAX_COMPILE_TIMEOUT_MS);

  return { language, sourceCode, stdin, runTimeoutMs, compileTimeoutMs };
}

function buildPlan(language, sourceCode, workDir, interactive = false) {
  switch (language) {
    case "python":
      return {
        filename: "main.py",
        compile: null,
        run: ["python3", ["-I", "-B", path.join(workDir, "main.py")]],
      };
    case "javascript":
      return {
        filename: "main.js",
        compile: null,
        run: ["node", ["--max-old-space-size=128", path.join(workDir, "main.js")]],
      };
    case "typescript":
      return {
        filename: "main.ts",
        compile: null,
        run: ["node", ["--experimental-strip-types", "--no-warnings", "--max-old-space-size=128", path.join(workDir, "main.ts")]],
      };
    case "c":
      return {
        filename: "main.c",
        compile: ["gcc", ["-O2", "-Wall", path.join(workDir, "main.c"), ...(interactive ? [UNBUFFER_OBJ] : []), "-o", path.join(workDir, "main")]],
        run: [path.join(workDir, "main"), []],
      };
    case "cpp":
      return {
        filename: "main.cpp",
        compile: ["g++", ["-std=c++20", "-O2", "-Wall", path.join(workDir, "main.cpp"), ...(interactive ? [UNBUFFER_OBJ] : []), "-o", path.join(workDir, "main")]],
        run: [path.join(workDir, "main"), []],
      };
    case "java": {
      const className = detectJavaClassName(sourceCode);
      return {
        filename: `${className}.java`,
        compile: ["javac", ["-J-Xmx192m", path.join(workDir, `${className}.java`)]],
        run: ["java", ["-Xmx192m", "-cp", workDir, className]],
      };
    }
    case "go":
      return {
        filename: "main.go",
        compile: ["go", ["build", "-o", path.join(workDir, "main"), path.join(workDir, "main.go")]],
        run: [path.join(workDir, "main"), []],
      };
    default:
      return null;
  }
}

function runCommand(cmd, args, { cwd, stdin, timeoutMs }) {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdoutLen = 0;
    let stderrLen = 0;
    let truncated = false;
    let timedOut = false;
    const stdoutChunks = [];
    const stderrChunks = [];

    const child = spawn(cmd, args, {
      cwd,
      detached: true,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
        HOME: cwd,
        TMPDIR: cwd,
        GOCACHE: "/tmp/go-cache",
        GOPATH: "/tmp/go-path",
        GOMODCACHE: "/tmp/go-mod-cache",
        GO111MODULE: "off",
        PYTHONDONTWRITEBYTECODE: "1",
      },
    });

    const killGroup = () => {
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {
        try {
          child.kill("SIGKILL");
        } catch {
          // already exited
        }
      }
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killGroup();
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      if (stdoutLen < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stdoutLen;
        stdoutChunks.push(chunk.subarray(0, remaining));
        stdoutLen += Math.min(chunk.length, remaining);
        if (chunk.length > remaining) truncated = true;
      } else {
        truncated = true;
      }
    });

    child.stderr.on("data", (chunk) => {
      if (stderrLen < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stderrLen;
        stderrChunks.push(chunk.subarray(0, remaining));
        stderrLen += Math.min(chunk.length, remaining);
        if (chunk.length > remaining) truncated = true;
      } else {
        truncated = true;
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        stdout: "",
        stderr: `Runtime error: ${err.message}`,
        exitCode: 1,
        executionTimeMs: Date.now() - start,
        timedOut: false,
      });
    });

    child.on("close", (code, signal) => {
      clearTimeout(timer);
      let stdout = Buffer.concat(stdoutChunks).toString("utf8");
      let stderr = Buffer.concat(stderrChunks).toString("utf8");
      if (truncated) {
        stderr += (stderr && !stderr.endsWith("\n") ? "\n" : "") + "[Output truncated at 64 KiB]";
      }
      if (timedOut) {
        stderr += (stderr && !stderr.endsWith("\n") ? "\n" : "") + `Execution timed out after ${timeoutMs}ms`;
      } else if (signal && code === null) {
        stderr += (stderr && !stderr.endsWith("\n") ? "\n" : "") + `Terminated by signal: ${signal}`;
      }
      resolve({
        stdout,
        stderr,
        exitCode: timedOut ? 124 : (code ?? 1),
        executionTimeMs: Date.now() - start,
        timedOut,
      });
    });

    child.stdin.on("error", () => {
      // Child exited before consuming stdin; ignore EPIPE.
    });
    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

async function handleExecute(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, {
      stdout: "",
      stderr: "Unauthorized execution engine request",
      exitCode: 1,
      executionTimeMs: 0,
      timedOut: false,
      error: "UNAUTHORIZED",
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.status || 400, {
      stdout: "",
      stderr: err.message,
      exitCode: 1,
      executionTimeMs: 0,
      timedOut: false,
      error: "INVALID_REQUEST",
    });
  }

  const { language, sourceCode, stdin, runTimeoutMs, compileTimeoutMs } = normalizeRequest(body);
  if (!language || !sourceCode.trim()) {
    return sendJson(res, 400, {
      stdout: "",
      stderr: "Language and source code are required",
      exitCode: 1,
      executionTimeMs: 0,
      timedOut: false,
      error: "INVALID_REQUEST",
    });
  }

  if (activeJobs >= MAX_CONCURRENT_JOBS) {
    return sendJson(res, 429, {
      stdout: "",
      stderr: "Execution runner is busy. Please retry in a moment.",
      exitCode: 1,
      executionTimeMs: 0,
      timedOut: false,
      error: "RUNNER_BUSY",
    });
  }

  await mkdir(SANDBOX_ROOT, { recursive: true });
  const workDir = await mkdtemp(path.join(SANDBOX_ROOT, "job-"));
  const plan = buildPlan(language, sourceCode, workDir);
  if (!plan) {
    await rm(workDir, { recursive: true, force: true });
    return sendJson(res, 400, {
      stdout: "",
      stderr: `Unsupported language: ${language}. Supported: c, cpp, java, python, javascript, typescript, go`,
      exitCode: 1,
      executionTimeMs: 0,
      timedOut: false,
      error: "UNSUPPORTED_LANGUAGE",
    });
  }

  activeJobs += 1;
  try {
    await writeFile(path.join(workDir, plan.filename), sourceCode, "utf8");

    if (plan.compile) {
      const [cmd, args] = plan.compile;
      const compiled = await runCommand(cmd, args, {
        cwd: workDir,
        stdin: "",
        timeoutMs: compileTimeoutMs,
      });
      if (compiled.exitCode !== 0) {
        return sendJson(res, 200, {
          stdout: compiled.stdout,
          stderr: compiled.stderr,
          exitCode: compiled.exitCode,
          executionTimeMs: compiled.executionTimeMs,
          timedOut: compiled.timedOut,
          error: compiled.timedOut ? "EXECUTION_TIMEOUT" : null,
        });
      }
    }

    const [runCmd, runArgs] = plan.run;
    const result = await runCommand(runCmd, runArgs, {
      cwd: workDir,
      stdin,
      timeoutMs: runTimeoutMs,
    });

    return sendJson(res, 200, {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: result.exitCode,
      executionTimeMs: result.executionTimeMs,
      timedOut: result.timedOut,
      error: result.timedOut ? "EXECUTION_TIMEOUT" : null,
    });
  } finally {
    activeJobs = Math.max(0, activeJobs - 1);
    await rm(workDir, { recursive: true, force: true });
  }
}

function writeSse(res, event) {
  try {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  } catch {
    // client disconnected
  }
}

function killSessionProcess(session) {
  if (!session.child || session.done) return;
  try {
    if (session.child.pid) process.kill(-session.child.pid, "SIGKILL");
  } catch {
    try {
      session.child.kill("SIGKILL");
    } catch {
      // already exited
    }
  }
}

function destroySession(session) {
  if (session.lifetimeTimer) clearTimeout(session.lifetimeTimer);
  if (session.idleTimer) clearTimeout(session.idleTimer);
  if (session.gcTimer) clearTimeout(session.gcTimer);
  sessions.delete(session.id);
  if (!session.cleaned) {
    session.cleaned = true;
    void rm(session.workDir, { recursive: true, force: true });
  }
}

function resetIdleTimer(session) {
  if (session.idleTimer) clearTimeout(session.idleTimer);
  if (session.done) return;
  session.idleTimer = setTimeout(() => {
    if (!session.done) {
      session.timedOut = true;
      session.timeoutReason = `Session idle timeout after ${Math.round(MAX_SESSION_IDLE_MS / 1000)}s`;
      killSessionProcess(session);
    }
  }, MAX_SESSION_IDLE_MS);
}

async function handleCreateSession(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: "UNAUTHORIZED", stderr: "Unauthorized execution engine request" });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: "INVALID_REQUEST", stderr: err.message });
  }

  const { language, sourceCode, compileTimeoutMs } = normalizeRequest(body);
  if (!language || !sourceCode.trim()) {
    return sendJson(res, 400, { error: "INVALID_REQUEST", stderr: "Language and source code are required" });
  }

  if (activeJobs >= MAX_CONCURRENT_JOBS) {
    return sendJson(res, 429, { error: "RUNNER_BUSY", stderr: "Execution runner is busy. Please retry in a moment." });
  }

  await mkdir(SANDBOX_ROOT, { recursive: true });
  const workDir = await mkdtemp(path.join(SANDBOX_ROOT, "job-"));
  const plan = buildPlan(language, sourceCode, workDir, true);
  if (!plan) {
    await rm(workDir, { recursive: true, force: true });
    return sendJson(res, 400, {
      error: "UNSUPPORTED_LANGUAGE",
      stderr: `Unsupported language: ${language}. Supported: c, cpp, java, python, javascript, typescript, go`,
    });
  }

  activeJobs += 1;
  try {
    await writeFile(path.join(workDir, plan.filename), sourceCode, "utf8");

    if (plan.compile) {
      const [cmd, args] = plan.compile;
      const compiled = await runCommand(cmd, args, { cwd: workDir, stdin: "", timeoutMs: compileTimeoutMs });
      if (compiled.exitCode !== 0) {
        activeJobs = Math.max(0, activeJobs - 1);
        await rm(workDir, { recursive: true, force: true });
        return sendJson(res, 200, {
          compileError: true,
          sessionId: null,
          stdout: compiled.stdout,
          stderr: compiled.stderr,
          exitCode: compiled.exitCode,
          executionTimeMs: compiled.executionTimeMs,
          timedOut: compiled.timedOut,
        });
      }
    }

    const sessionId = crypto.randomUUID();
    const [runCmd, runArgs] = plan.run;
    const startTime = Date.now();
    const child = spawn("python3", ["-I", "-B", PTY_WRAPPER, runCmd, ...runArgs], {
      cwd: workDir,
      detached: true,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
        HOME: workDir,
        TMPDIR: workDir,
        GOCACHE: "/tmp/go-cache",
        GOPATH: "/tmp/go-path",
        GOMODCACHE: "/tmp/go-mod-cache",
        GO111MODULE: "off",
        PYTHONDONTWRITEBYTECODE: "1",
        PYTHONUNBUFFERED: "1",
        TERM: "xterm",
      },
    });

    const session = {
      id: sessionId,
      workDir,
      child,
      startTime,
      buffer: [],
      outputBytes: 0,
      truncated: false,
      subscribers: new Set(),
      done: false,
      timedOut: false,
      timeoutReason: null,
      exitEvent: null,
      cleaned: false,
      lifetimeTimer: null,
      idleTimer: null,
      gcTimer: null,
    };

    const emitChunk = (chunk) => {
      if (session.outputBytes >= MAX_OUTPUT_BYTES) {
        if (!session.truncated) {
          session.truncated = true;
          const note = { type: "output", data: "\n[Output truncated at 64 KiB]\n" };
          session.buffer.push(note);
          for (const sub of session.subscribers) writeSse(sub, note);
        }
        return;
      }
      const remaining = MAX_OUTPUT_BYTES - session.outputBytes;
      const sliced = chunk.subarray(0, remaining);
      session.outputBytes += sliced.length;
      const text = sliced.toString("utf8").replace(/\r\n/g, "\n");
      const evt = { type: "output", data: text };
      session.buffer.push(evt);
      for (const sub of session.subscribers) writeSse(sub, evt);
      if (chunk.length > remaining && !session.truncated) {
        session.truncated = true;
        const note = { type: "output", data: "\n[Output truncated at 64 KiB]\n" };
        session.buffer.push(note);
        for (const sub of session.subscribers) writeSse(sub, note);
      }
    };

    child.stdin.on("error", () => {
      // Child exited before consuming stdin.
    });
    child.stdout.on("data", emitChunk);
    child.stderr.on("data", emitChunk);

    child.on("close", (code, signal) => {
      if (session.done) return;
      session.done = true;
      activeJobs = Math.max(0, activeJobs - 1);
      if (session.lifetimeTimer) clearTimeout(session.lifetimeTimer);
      if (session.idleTimer) clearTimeout(session.idleTimer);

      const exitCode = session.timedOut ? 124 : (code ?? (signal ? 1 : 0));
      if (session.timedOut && session.timeoutReason) {
        emitChunk(Buffer.from(`\n${session.timeoutReason}\n`, "utf8"));
      }
      const exitEvt = {
        type: "exit",
        exitCode,
        executionTimeMs: Date.now() - session.startTime,
        timedOut: session.timedOut,
      };
      session.exitEvent = exitEvt;
      for (const sub of session.subscribers) {
        writeSse(sub, exitEvt);
        try {
          sub.end();
        } catch {
          // ignore
        }
      }
      session.subscribers.clear();

      if (!session.cleaned) {
        session.cleaned = true;
        void rm(session.workDir, { recursive: true, force: true });
      }
      session.gcTimer = setTimeout(() => destroySession(session), 10000);
      session.gcTimer.unref?.();
    });

    child.on("error", (err) => {
      emitChunk(Buffer.from(`Runtime error: ${err.message}\n`, "utf8"));
    });

    session.lifetimeTimer = setTimeout(() => {
      if (!session.done) {
        session.timedOut = true;
        session.timeoutReason = `Session timed out after ${Math.round(MAX_SESSION_LIFETIME_MS / 1000)}s`;
        killSessionProcess(session);
      }
    }, MAX_SESSION_LIFETIME_MS);
    resetIdleTimer(session);

    sessions.set(sessionId, session);
    return sendJson(res, 200, { compileError: false, sessionId });
  } catch (err) {
    activeJobs = Math.max(0, activeJobs - 1);
    await rm(workDir, { recursive: true, force: true });
    return sendJson(res, 500, { error: "INTERNAL_ERROR", stderr: err.message });
  }
}

function handleSessionEvents(req, res, sessionId) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: "UNAUTHORIZED" });
  }
  const session = sessions.get(sessionId);
  if (!session) {
    return sendJson(res, 404, { error: "SESSION_NOT_FOUND" });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders?.();

  for (const evt of session.buffer) {
    writeSse(res, evt);
  }
  if (session.done && session.exitEvent) {
    writeSse(res, session.exitEvent);
    res.end();
    destroySession(session);
    return;
  }

  session.subscribers.add(res);
  const keepAlive = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(keepAlive);
    }
  }, 15000);
  keepAlive.unref?.();

  req.on("close", () => {
    clearInterval(keepAlive);
    session.subscribers.delete(res);
    if (!session.done && session.subscribers.size === 0) {
      setTimeout(() => {
        if (!session.done && session.subscribers.size === 0) {
          killSessionProcess(session);
        }
      }, 2500).unref?.();
    }
  });
}

async function handleSessionInput(req, res, sessionId) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: "UNAUTHORIZED" });
  }
  const session = sessions.get(sessionId);
  if (!session || session.done) {
    return sendJson(res, 404, { error: "SESSION_NOT_FOUND" });
  }
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: "INVALID_REQUEST", stderr: err.message });
  }
  const input = typeof body.data === "string" ? body.data : "";
  if (Buffer.byteLength(input, "utf8") > MAX_INPUT_BYTES) {
    return sendJson(res, 413, { error: "INPUT_TOO_LARGE" });
  }
  try {
    resetIdleTimer(session);
    session.child.stdin.write(input, "utf8");
    return sendJson(res, 200, { ok: true });
  } catch {
    return sendJson(res, 410, { error: "SESSION_CLOSED" });
  }
}

function handleSessionKill(req, res, sessionId) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: "UNAUTHORIZED" });
  }
  const session = sessions.get(sessionId);
  if (!session) {
    return sendJson(res, 404, { error: "SESSION_NOT_FOUND" });
  }
  killSessionProcess(session);
  return sendJson(res, 200, { ok: true });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, {
      status: "UP",
      service: "execution-service",
      languages: ["c", "cpp", "java", "python", "javascript", "typescript", "go"],
      activeJobs,
      activeSessions: sessions.size,
      interactive: true,
    });
  }
  if (req.method === "POST" && url.pathname === "/execute") {
    void handleExecute(req, res);
    return;
  }
  if (req.method === "POST" && url.pathname === "/sessions") {
    void handleCreateSession(req, res);
    return;
  }
  const sessionMatch = url.pathname.match(/^\/sessions\/([a-f0-9-]+)(?:\/(events|input))?$/i);
  if (sessionMatch) {
    const [, sid, sub] = sessionMatch;
    if (req.method === "GET" && sub === "events") {
      handleSessionEvents(req, res, sid);
      return;
    }
    if (req.method === "POST" && sub === "input") {
      void handleSessionInput(req, res, sid);
      return;
    }
    if (req.method === "DELETE" && !sub) {
      handleSessionKill(req, res, sid);
      return;
    }
  }
  sendJson(res, 404, { error: "NOT_FOUND" });
});

function shutdown(signal) {
  console.log(`[execution-service] ${signal}: shutting down`);
  for (const session of sessions.values()) {
    killSessionProcess(session);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[execution-service] listening on port ${PORT}`);
});
