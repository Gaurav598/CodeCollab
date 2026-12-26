# CollabCode Architecture

This document describes the implementation on `upgrade/production-improvements`. It is an operational description, not a target-state diagram.

## Components

| Component | Responsibilities | State it owns |
| --- | --- | --- |
| Next.js frontend | Authentication bootstrap, Monaco/Yjs binding, neutral charcoal + blue UI (`BrandLogo`, portal `SelectMenu`, rounded Monaco overlays & `collabcode-dark`/`collabcode-light` themes), chat, presence, WebRTC media, AI and execution clients | In-memory access token, Zustand UI state, browser media tracks, one Y.Doc/provider per open file |
| Spring Boot backend | Users, refresh sessions, rooms, membership/RBAC, file metadata, durable collaboration snapshots, STOMP, AI gateway, execution gateway | MongoDB records and Redis-backed quotas |
| Sync service | Authenticated Yjs WebSockets, read-only enforcement, Redis document fan-out, snapshot load/flush/recovery | Active Y.Docs, pending flush metadata, temporary recovery cache |
| MongoDB | Durable source of truth | Users, refresh sessions, rooms, memberships, files, Yjs snapshots and versions |
| Redis | Realtime fan-out and recoverability during transient failures | Yjs Pub/Sub, awareness Pub/Sub, expiring recovery snapshots, rate counters |
| Browser peers | Audio, camera and screen media | WebRTC mesh peer connections |
| External AI providers | Model inference | Provider-controlled |
| Execution service (`execution-service/`) | Local Docker runner (batch + interactive PTY via `pty_wrapper.py`, musl `unbuffer.o`, warmed Go stdlib cache) for C, C++20, Java 21, Python 3, JS, TS, and Go (swappable via `EXECUTION_ENGINE_URL`) | Ephemeral per-job temp dir removed after run |

## Request and realtime topology

```text
Browser
  |-- HTTPS + Bearer access token ----------------------> Spring Boot
  |      refresh cookie is sent only to auth endpoints       |-- MongoDB
  |                                                          `-- Redis quotas
  |-- STOMP /api/v1/ws + Bearer CONNECT ----------------> Spring Boot
  |      chat, presence, membership, WebRTC signaling
  |
  |-- Yjs WebSocket /sync?roomId&fileId&token ----------> Sync service
         CRDT updates and awareness                            |-- internal authenticated API --> Spring Boot --> MongoDB
                                                              `-- Redis Pub/Sub + recovery cache

Browser <------------------------ WebRTC media ------------------------> Browser
```

The Yjs access token is carried in the WebSocket URL because the browser WebSocket API and `y-websocket` cannot attach an Authorization header to the upgrade. URLs containing query strings must therefore be redacted by proxies and observability systems.

## Login-to-recovery lifecycle

1. Login creates a hashed refresh-session record and an HttpOnly refresh cookie. The short-lived access JWT is returned to the frontend and kept only in memory.
2. The frontend schedules access-token refresh before expiry. REST, STOMP and Yjs connections rotate to the new access token.
3. Room creation creates the room and an owner membership. A second user joins as `pending`; approval is delivered on a private user queue.
4. The room page loads file metadata. Opening a file creates a Y.Doc and connects to the sync service with room, file and access token.
5. The sync service verifies the JWT signature/expiry, then asks the backend to validate the exact `(roomId, fileId, userId)` tuple and returns the current role.
6. The sync service loads the MongoDB Yjs snapshot, merges any newer Redis/in-process recovery state, attaches Redis Pub/Sub and only then admits the WebSocket to the document.
7. Monaco edits produce Yjs updates. They are sent to peers immediately and flushed as a full Yjs state update after a debounce, with a maximum wait.
8. MongoDB updates use compare-and-swap on `collaboration_version`. A losing sync node loads the winner, CRDT-merges it and retries.
9. Closing the final connection triggers a final flush before the document binding is evicted. Graceful service shutdown also flushes active documents before closing sockets.
10. Reopening or restarting loads the committed MongoDB snapshot. If MongoDB is temporarily unavailable, an existing Redis recovery snapshot can reopen the document; it is later reconciled through compare-and-swap.

See [COLLABORATION_PERSISTENCE.md](COLLABORATION_PERSISTENCE.md) for failure and version details.

## Authentication and authorization

- Access tokens are HMAC-signed JWTs carrying only `sub`, `username`, `iat`, and `exp` (`email` is intentionally omitted to avoid PII in tokens/WebSocket query strings). The backend and sync service use the same `JWT_SECRET`; the sync service cryptographically verifies the signature and expiration before using `sub`.
- Refresh tokens are opaque, rotated, hashed in MongoDB and carried in an `HttpOnly` cookie scoped to `Path=/api/v1/auth` (`SameSite=None; Secure` when `REFRESH_COOKIE_SECURE=true`, `SameSite=Lax` locally). Logout clears both `/api/v1/auth` and legacy `/` cookies. Cookie-mutating auth POSTs validate browser `Origin` against configured origins.
- General APIs use Bearer access tokens. Room services derive authorization from persisted membership, never from client-supplied roles.
- Internal collaboration APIs are protected with a separate static Bearer service credential (`SERVICE_JWT_SECRET`) and are not public user APIs.
- A viewer may receive Yjs state and publish awareness but cannot submit document updates. Editor/owner is required for writes, WebRTC signaling, media presence and code execution.
- STOMP authenticates CONNECT, authorizes subscriptions, blocks direct client SENDs to broker destinations and checks current membership for room-topic deliveries. Server message handlers separately validate sender and target.
- Active Yjs connections are reauthorized periodically. File/room deletion or membership removal closes access on the next check; failed persistence to a deleted resource is treated as permanent and its recovery cache is removed.

## File and workspace model

`FileEntry` stores metadata, a plain-text projection (`content`), the Base64 Yjs snapshot (`yjs_state`), an optimistic version and update time. The text projection is written in the same atomic sync-service snapshot and supports existing reads, AI context and operational inspection. It is not a second writer.

Public file PATCH accepts path and language only. Supplying content returns `COLLABORATIVE_CONTENT_MANAGED_BY_SYNC`, preventing legacy autosave from overwriting CRDT state. The Save Code action remains a separate, explicit personal checkpoint and does not mutate the shared file.

File and room deletion remove their MongoDB records. Workspace events make clients close deleted tabs; active sync sockets are invalidated by reauthorization.

## STOMP, chat and presence

- `/app/room.join` and `/app/room.leave` manage server-derived presence.
- Presence is tracked by room, user and STOMP session so closing one of several tabs does not mark the user offline.
- Room topics are membership protected. Approval and membership-revocation messages also use private `/user/queue/...` destinations.
- The client remembers joined rooms and resends joins after STOMP reconnect. Ephemeral WebRTC signals are deliberately not queued while disconnected.
- Chat continues to use the existing backend service. Its current in-memory/cleanup behavior remains separate from Yjs durability.

## WebRTC

The implementation remains a peer-to-peer mesh. STOMP transports authenticated signaling; media never traverses Spring Boot.

- One deterministic peer initiates each connection, limiting glare and duplicate connections.
- Audio, camera and screen senders are stored semantically. SDP MIDs are exchanged with offers/answers; no transceiver-array indexes are assumed.
- ICE candidates wait until a remote description exists. Dedupe state is scoped by remote ICE username fragment and cleared on a new generation.
- Initiators request ICE restart after a sustained disconnect or failure. STOMP reconnection clears stale peers and reannounces presence.
- Remote `<video>` stays muted with explicit `.play()` to avoid browser autoplay blocks (e.g., Brave/Chrome); remote microphone audio renders through a dedicated `<audio autoPlay playsInline>` element with gesture auto-retry and an **"Enable audio"** fallback pill. No dummy `1×1` canvas/`AudioContext` stream is injected; `ontrack` guards ended tracks and `signalingState === 'stable'`.
- Camera, microphone and screen tracks are independently replaced/stopped. Leaving the room closes peers, stops local media and removes listeners/state.
- Google STUN is the default. Optional TURN URLs and credentials are build-time public frontend configuration; use restricted or short-lived credentials.

Mesh cost grows quadratically. The current design is suitable for small rooms, not large conferences. No SFU is included.

## AI gateway

The backend builds sanitized, bounded workspace context only from files in the authorized room. Configured providers are attempted in order. A provider receives at most one bounded retry for transient network, 429 or 5xx failures; HTTP calls have explicit timeouts. If all configured providers fail, the API returns an honest 503. The legacy synthetic local adapter is disabled.

Frontend autocomplete is debounced and aborts superseded requests. Redis rate limits have a bounded in-process fallback when Redis is unavailable. Credentials remain server-side.

## Code execution boundary

Spring Boot does not execute source code inside the backend JVM. It validates language (`c`, `cpp`, `java`, `python`, `javascript`, `typescript`, `go`), source/stdin sizes, exact file-derived room access and editor role, then applies per-user and per-room quotas before calling `EXECUTION_ENGINE_URL` with bounded run/compile timeouts.

By default, Docker Compose includes the bundled `execution-service` container on the internal Docker network (`http://execution-service:4000`). It exposes both batch execution (`POST /api/v1/execution/run`) and real-time interactive PTY sessions (`POST /api/v1/execution/sessions`, `GET /events` SSE, `POST /input`, `DELETE`) backed by `pty_wrapper.py`, a Go stdlib build-cache warmup, and a musl `unbuffer.o` constructor linked only for interactive C/C++ sessions so prompts flush before `scanf()`. Spring Security permits `DispatcherType.ASYNC` so SSE `StreamingResponseBody` responses complete cleanly after initial Bearer authentication. The UI defaults to the **Interactive** console tab with a toggle to **Batch Stdin**.

The runner operates as a non-root `runner` user with `cap_drop: [ALL]`, `no-new-privileges`, `pids_limit: 128`, `mem_limit: 512m`, `cpus: 1.0`, per-request temp directory cleanup, process-group `SIGKILL` timeouts, 64 KiB output truncation, concurrency caps, and optional Bearer API key auth. It is designed for local development and single-team demos; for untrusted public multi-tenant execution, override `EXECUTION_ENGINE_URL` to point at a VM/microVM-isolated sandbox (e.g. Firecracker, gVisor, or E2B).

## Deployment

Docker Compose starts Redis 8 (AOF `everysec`), the bundled `execution-service`, backend, sync service, and frontend. Passing `--profile local-db` also starts MongoDB 8 as a single-node replica set (`127.0.0.1:27017`). Required secrets (`JWT_SECRET`, `SERVICE_JWT_SECRET`) fail Compose interpolation when absent.

For split cloud deployment (Vercel frontend + Render `backend`/`sync-service` + external/AWS compiler):
- Use identical strong `JWT_SECRET` (≥32 chars) and separate `SERVICE_JWT_SECRET` across `backend` and `sync-service`.
- Set exact Vercel origin in `FRONTEND_URL`/`ALLOWED_ORIGINS` (no `*`), `REFRESH_COOKIE_SECURE=true`, `EXECUTION_ENGINE_URL` (no trailing slash), and at least one real AI provider key.
- On Vercel (root dir `frontend`, `@collabcode/frontend`), set `NEXT_PUBLIC_API_BASE_URL` (`https://<backend>/api/v1`), `NEXT_PUBLIC_SYNC_WS_URL` (`wss://<sync>`), and `NEXT_PUBLIC_STOMP_WS_URL` (`wss://<backend>/api/v1/ws` — include `/api/v1/ws`).
- Deploy the updated `execution-service/` image on the compiler host if interactive PTY and `c` support are required.

The current simple STOMP broker is process-local. Redis distributes Yjs/awareness, but production multi-instance STOMP requires a broker relay or sticky/single backend deployment. See the security and persistence documents for other limits.
