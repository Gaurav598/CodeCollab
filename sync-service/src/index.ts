import express from "express";
import http from "http";
import { WebSocket, WebSocketServer } from "ws";
// @ts-ignore
import { setupWSConnection, getYDoc, setPersistence, docs as yWsDocs } from "y-websocket/bin/utils";
import * as decoding from "lib0/decoding";
import { config } from "./config.js";
import { extractTicket, extractToken, verifyJwt } from "./auth.js";
import { checkCollaborationAccess, redeemWsTicket } from "./roomGuard.js";
import { flushAllDocuments, registerDocumentContext, waitForDocumentReady, yjsPersistence } from "./persistence.js";
import { closeDocRedis, isDocRedisReady } from "./docSync.js";
import { closeAwarenessRedis } from "./awareness.js";

const MAX_WS_PAYLOAD_BYTES = 16 * 1024 * 1024;
const MAX_VIEWER_AWARENESS_BYTES = 64 * 1024;
const MAX_CONSECUTIVE_RECHECK_ERRORS = 3;

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_PAYLOAD_BYTES });
setPersistence(yjsPersistence);

let shuttingDown = false;

app.use(express.json());

app.get("/health", async (_request, response) => {
  const redisReady = isDocRedisReady();
  response.status(200).json({
    status: "UP",
    service: "sync-service",
    redis: redisReady ? "UP" : "DEGRADED",
  });
});

function rejectUpgrade(socket: any, statusCode: number, reason: string): void {
  if (!socket.destroyed) {
    socket.write(`HTTP/1.1 ${statusCode} ${reason}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
  }
}

server.on("upgrade", async (request, socket, head) => {
  socket.on("error", (err: Error) => {
    console.warn("[SYNC-WS] Upgrade socket error:", err.message);
  });

  if (shuttingDown) {
    return rejectUpgrade(socket, 503, "Service Unavailable");
  }

  try {
    const url = new URL(request.url || "", "http://localhost");
    if (!url.pathname.startsWith("/sync")) {
      return rejectUpgrade(socket, 404, "Not Found");
    }

    const fileId = url.searchParams.get("fileId");
    const roomId = url.searchParams.get("roomId");
    if (!fileId || !roomId) {
      return rejectUpgrade(socket, 400, "Bad Request");
    }

    const ticket = extractTicket(request);
    let userId: string;
    let tokenExp: number;
    let canEdit: boolean;

    if (ticket) {
      const redeemed = await redeemWsTicket(ticket, roomId, fileId);
      if (socket.destroyed || shuttingDown) return;
      if (redeemed.status === "unauthorized") {
        return rejectUpgrade(socket, 401, "Unauthorized");
      }
      if (redeemed.status === "denied") {
        return rejectUpgrade(socket, 403, "Forbidden");
      }
      if (redeemed.status === "error") {
        return rejectUpgrade(socket, 503, "Service Unavailable");
      }
      userId = redeemed.userId;
      tokenExp = redeemed.tokenExp;
      canEdit = redeemed.canEdit;
    } else {
      const token = extractToken(request);
      if (!token) {
        return rejectUpgrade(socket, 401, "Unauthorized");
      }

      const claims = verifyJwt(token);
      if (!claims || !claims.sub) {
        return rejectUpgrade(socket, 401, "Unauthorized");
      }

      const access = await checkCollaborationAccess(roomId, fileId, claims.sub);
      if (socket.destroyed || shuttingDown) return;

      if (access.status === "denied") {
        return rejectUpgrade(socket, 403, "Forbidden");
      }
      if (access.status === "error") {
        return rejectUpgrade(socket, 503, "Service Unavailable");
      }
      userId = claims.sub;
      tokenExp = claims.exp;
      canEdit = access.canEdit;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request, {
        fileId,
        roomId,
        userId,
        tokenExp,
        canEdit,
      });
    });
  } catch (error) {
    console.error("[SYNC-WS] Error during upgrade:", error);
    rejectUpgrade(socket, 400, "Bad Request");
  }
});

wss.on("connection", async (ws: any, request: any, { fileId, roomId, userId, tokenExp, canEdit }: any) => {
  // Synchronously buffer incoming frames & track premature closure while snapshot loads
  // so initial SyncStep1 / Awareness messages from y-websocket clients are never dropped.
  const bufferedMessages: Array<{ data: any; isBinary: boolean }> = [];
  let closedEarly = false;
  const onEarlyMessage = (data: any, isBinary: boolean) => {
    if (bufferedMessages.length < 64) {
      bufferedMessages.push({ data, isBinary });
    }
  };
  const onEarlyClose = () => {
    closedEarly = true;
  };
  ws.on("message", onEarlyMessage);
  ws.once("close", onEarlyClose);

  const docName = `file:${fileId}`;
  let doc: any = null;
  try {
    registerDocumentContext(docName, { fileId, roomId });
    doc = getYDoc(docName);
    await waitForDocumentReady(doc);
  } catch (error) {
    ws.off("message", onEarlyMessage);
    ws.off("close", onEarlyClose);
    // Evict failed WSSharedDoc so subsequent connections retry cleanly instead of hitting a cached rejection.
    if (doc && yWsDocs.get(docName) === doc && (!doc.conns || doc.conns.size === 0)) {
      yWsDocs.delete(docName);
      try {
        doc.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
    }
    console.error("[SYNC-WS] Error initializing document:", error);
    if (ws.readyState === WebSocket.OPEN) {
      ws.close(1011, "Document initialization failed");
    }
    return;
  }

  ws.off("message", onEarlyMessage);
  ws.off("close", onEarlyClose);

  if (closedEarly || ws.readyState !== WebSocket.OPEN || shuttingDown) {
    if (doc && yWsDocs.get(docName) === doc && (!doc.conns || doc.conns.size === 0)) {
      try {
        await yjsPersistence.writeState(docName, doc);
      } catch {
        // Ignore writeState error on aborted open
      }
      yWsDocs.delete(docName);
      doc.destroy?.();
    }
    return;
  }

  try {
    setupWSConnection(ws, request, { docName });

    let currentCanEdit = canEdit;
    installReadOnlyGuard(ws, () => currentCanEdit);

    // Replay any handshake frames buffered while snapshot was loading
    for (const msg of bufferedMessages) {
      if (ws.readyState !== WebSocket.OPEN) break;
      ws.emit("message", msg.data, msg.isBinary);
    }

    let consecutiveErrors = 0;
    const recheck = setInterval(async () => {
      if (ws.readyState !== WebSocket.OPEN) {
        clearInterval(recheck);
        return;
      }
      if (typeof tokenExp === "number" && Math.floor(Date.now() / 1000) >= tokenExp + 5) {
        clearInterval(recheck);
        ws.close(4401, "Access token expired");
        return;
      }
      const refreshed = await checkCollaborationAccess(roomId, fileId, userId);
      if (refreshed.status === "denied") {
        clearInterval(recheck);
        ws.close(4403, "Access revoked");
        return;
      }
      if (refreshed.status === "error") {
        consecutiveErrors += 1;
        if (consecutiveErrors >= MAX_CONSECUTIVE_RECHECK_ERRORS) {
          clearInterval(recheck);
          ws.close(1011, "Authorization service unavailable");
        }
        return;
      }
      consecutiveErrors = 0;
      currentCanEdit = refreshed.canEdit;
    }, config.AUTHORIZATION_RECHECK_MS);

    ws.once("close", () => clearInterval(recheck));
  } catch (error) {
    console.error("[SYNC-WS] Error in connection handler:", error);
    if (ws.readyState === WebSocket.OPEN) {
      ws.close(1011, "Internal error");
    }
  }
});

export type ReadOnlyMessageDecision = "allow" | "ignore" | "reject";

/**
 * Viewers may request state and publish bounded awareness. Their automatic
 * sync-step-2 response is ignored because it can carry arbitrary document updates.
 */
export function classifyReadOnlyMessage(data: ArrayBuffer | Buffer | Uint8Array): ReadOnlyMessageDecision {
  try {
    const bytes = new Uint8Array(data);
    const decoder = decoding.createDecoder(bytes);
    const outerType = decoding.readVarUint(decoder);
    if (outerType === 1) {
      return bytes.byteLength <= MAX_VIEWER_AWARENESS_BYTES ? "allow" : "reject";
    }
    if (outerType !== 0) return "reject";
    const syncType = decoding.readVarUint(decoder);
    if (syncType === 0) return "allow";
    if (syncType === 1) return "ignore";
    return "reject";
  } catch {
    return "reject";
  }
}

function installReadOnlyGuard(ws: any, canEdit: () => boolean): void {
  const handlers = ws.listeners("message");
  ws.removeAllListeners("message");
  ws.on("message", (data: ArrayBuffer | Buffer | Uint8Array, isBinary: boolean) => {
    if (!canEdit()) {
      const decision = classifyReadOnlyMessage(data);
      if (decision === "ignore") return;
      if (decision === "reject") {
        ws.close(4403, "Read-only room role");
        return;
      }
    }
    handlers.forEach((handler: (...args: any[]) => void) => handler.call(ws, data, isBinary));
  });
}

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Shutdown] ${signal}: stopping new connections and flushing collaborative documents`);
  setTimeout(() => process.exit(1), 10000).unref();

  // Stop accepting new HTTP/WS connections first
  server.close();

  // Disconnect clients so no further edits arrive during the final flush
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.close(1012, "Service restarting");
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 250));

  await flushAllDocuments();
  await Promise.allSettled([closeDocRedis(), closeAwarenessRedis()]);
  process.exit(0);
}

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));

server.listen(config.PORT || 1234, () => {
  console.log(`Sync service listening on port ${config.PORT || 1234}`);
});
