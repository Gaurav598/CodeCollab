import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 4000);
const API_KEY = (process.env.EXECUTION_ENGINE_API_KEY || "").trim();
const SANDBOX_ROOT = process.env.SANDBOX_ROOT || "/sandbox";
const MAX_BODY_BYTES = 128 * 1024;
const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_RUN_TIMEOUT_MS = Number(process.env.MAX_RUN_TIMEOUT_MS || 10000);
const DEFAULT_RUN_TIMEOUT_MS = Number(process.env.DEFAULT_RUN_TIMEOUT_MS || 5000);
const MAX_COMPILE_TIMEOUT_MS = 15000;
const MAX_CONCURRENT_JOBS = Number(process.env.MAX_CONCURRENT_JOBS || 6);

let activeJobs = 0;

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

function buildPlan(language, sourceCode, workDir) {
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
        compile: ["gcc", ["-O2", "-Wall", path.join(workDir, "main.c"), "-o", path.join(workDir, "main")]],
        run: [path.join(workDir, "main"), []],
      };
    case "cpp":
      return {
        filename: "main.cpp",
        compile: ["g++", ["-std=c++20", "-O2", "-Wall", path.join(workDir, "main.cpp"), "-o", path.join(workDir, "main")]],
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

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, {
      status: "UP",
      service: "execution-service",
      languages: ["c", "cpp", "java", "python", "javascript", "typescript", "go"],
      activeJobs,
    });
  }
  if (req.method === "POST" && url.pathname === "/execute") {
    void handleExecute(req, res);
    return;
  }
  sendJson(res, 404, { error: "NOT_FOUND" });
});

function shutdown(signal) {
  console.log(`[execution-service] ${signal}: shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[execution-service] listening on port ${PORT}`);
});
