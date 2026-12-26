# 🚀 CollabCode – AI-Powered Developer Collaboration Platform

CollabCode is a browser-based collaborative development workspace built with Next.js, Monaco, Yjs, Spring Boot, MongoDB, Redis, STOMP and WebRTC.

This branch includes the production-collaboration upgrade: durable versioned Yjs snapshots, file-level authorization, authenticated realtime channels, reconnect-safe collaboration, semantic WebRTC media handling, a resizable workspace, bounded AI fallback and remote-execution controls.

## Capabilities

- Multi-file Monaco workspace with unified full-width top header (`CollabCode` → Home, room pill, `Dashboard` left, centered `⌘K` search), **3-way resizable/collapsible panels** (Explorer/Members left, **`AI | Chat | Video`** right, **Interactive/Batch Console** bottom), collapsible nested folder tree with hover `+File`/`+Folder` actions, **Code History** (Split/Inline diff & 1-click CRDT restore), and **GitHub Repo Import/Push**.
- Conflict-free collaborative editing and awareness using Yjs over **30s single-use WebSocket tickets** (`/api/v1/auth/ws-ticket`), plus **Follow-me / Spotlight mode** (`/app/room.spotlight`).
- MongoDB-backed Yjs snapshots with optimistic versioning and recovery buffering.
- Owner/editor/viewer room roles, approval flow and active revocation.
- STOMP chat (with `@username` mentions and `@ai` inline diff triggers), participant presence and authenticated WebRTC signaling.
- Peer-to-peer microphone, camera and screen sharing with optional TURN.
- Neutral charcoal (`#0D0E10`) & crisp blue (`#3B82F6`) theme with full light parity (white + `#2563EB`), custom animated `BrandLogo` & vector favicon (`icon.svg`), matching `collabcode-dark` / `collabcode-light` Monaco themes with rounded overlays, portal `SelectMenu`, global rounded tooltips (`GlobalTooltip`), active blue panel toggle buttons, click-to-read + **Mark all read** notifications, Command Palette (`⌘K`), and collapsible resizable console (`Ctrl+Enter`).
- Context-aware AI autocomplete + **Live AI Inline Diff Preview** (Monaco `DiffEditor` Accept/Reject) when provider credentials are configured.
- Bundled local Docker execution service (`execution-service`) with **real-time interactive PTY terminal** (`pty_wrapper.py`, musl `unbuffer.o` for immediate C/C++ prompts, Go stdlib cache warmup) + batch stdin toggle across **7 languages**: C, C++20, Java 21, Python 3, JavaScript (Node 22), TypeScript, and Go — works out of the box on any machine without external API keys.
- Email/password and optional Google/GitHub OAuth authentication with email-free access JWTs (`sub`, `username`, `iat`, `exp`) and `HttpOnly` refresh cookies scoped to `Path=/api/v1/auth`.

The browser’s Live sync indicator reports realtime Yjs synchronization, not a per-edit MongoDB acknowledgement. WebRTC remains a small-room mesh and real-device verification is required before deployment.

## Architecture

```text
Next.js browser
  +-- REST / STOMP ----------------> Spring Boot ----> MongoDB
  |                                      |
  |                                      +----------> Redis quotas
  |                                      +----------> AI providers
  |                                      `----------> execution-service (7 runtimes)
  +-- Yjs WebSocket ---------------> sync service --> Spring internal API/MongoDB
  |                                      `----------> Redis Pub/Sub + recovery
  `-- WebRTC media <--------------------------------> other browsers
```

MongoDB is the durable collaborative-document authority. Redis supports multi-process live convergence and temporary recovery; it is not treated as the durable commit. See:

- [Architecture](ARCHITECTURE.md)
- [Collaboration persistence](COLLABORATION_PERSISTENCE.md)
- [Security review](SECURITY_REVIEW.md)
- [Manual testing guide](MANUAL_TESTING_GUIDE.md)
- [Changelog](CHANGELOG.md)

`Analysis.md` is the historical baseline audit and may describe defects fixed on this branch. `Futurefeature.md` contains remaining work rather than current guarantees.

## Repository layout

```text
backend/            Spring Boot API, persistence, STOMP, AI and execution gateways
frontend/           Next.js application, Monaco/Yjs, Zustand and WebRTC UI
sync-service/       Authenticated y-websocket server and snapshot lifecycle
execution-service/  Bundled local Docker runner + PTY wrapper (`pty_wrapper.py`, `unbuffer.o`) for 7 runtimes
docker-compose.yml
```

## Requirements

- Docker Desktop / Docker Compose (recommended — runs all 6 services including local compilers and optional MongoDB 8)
- For direct host runs: Java 21, Node.js 22+, MongoDB, Redis 7/8, plus language compilers if running `execution-service` outside Docker

> **Security note:** The bundled `execution-service` is hardened for local development and demos (`runner` non-root user, `cap_drop: ALL`, `no-new-privileges`, memory/CPU/PID caps, timeouts, 64 KiB output cap), **not** kernel-level VM isolation (Firecracker/gVisor). For untrusted public multi-tenant traffic, point `EXECUTION_ENGINE_URL` at an isolated remote sandbox.

## Configuration

Copy the template and replace every placeholder secret:

```bash
cp .env.example .env
```

Required:

- `MONGODB_URI`
- `JWT_SECRET` — at least 32 random bytes, identical in backend and sync service
- `SERVICE_JWT_SECRET` — a separate high-entropy internal-service credential

Local public endpoints default to:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api/v1
NEXT_PUBLIC_SYNC_WS_URL=ws://localhost:1234
NEXT_PUBLIC_STOMP_WS_URL=ws://localhost:8080/api/v1/ws
FRONTEND_URL=http://localhost:3000
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
REFRESH_COOKIE_SECURE=false
```

For production use HTTPS/WSS URLs, exact origins and `REFRESH_COOKIE_SECURE=true`. The `NEXT_PUBLIC_*` values are compiled into the frontend. TURN credentials placed there are public; use short-lived or restricted credentials.

Optional groups in `.env.example` cover OAuth, AI providers, document flush/recheck intervals, TURN and the remote execution engine. No provider key rotation is implemented or recommended to evade quotas.

## Run with Docker Compose

With a local MongoDB 8 replica set included (recommended for trying locally on any device):

```bash
docker compose --profile local-db up -d --build --wait
```

Or with an external `MONGODB_URI` (e.g. MongoDB Atlas):

```bash
docker compose up -d --build --wait
```

Services (6 total with `local-db`):

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8080/api/v1`
- Sync service: `ws://localhost:1234/sync`
- Execution service (internal to Docker network): `http://execution-service:4000` (C, C++20, Java 21, Python 3, JavaScript, TypeScript, Go)
- Redis 8 (AOF `appendfsync everysec`): `127.0.0.1:6379`
- MongoDB 8 (when using `--profile local-db`): `127.0.0.1:27017`

Follow collaboration and execution logs with:

```bash
docker compose logs -f backend sync-service execution-service
```

## Run services directly

Use separate terminals:

```bash
docker compose up -d redis
```

```bash
cd backend
./gradlew bootRun
```

```bash
cd sync-service
npm install
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

## Build and checks

```bash
cd backend && ./gradlew test
cd sync-service && npm test && npm run build
cd frontend && npm run lint && npm test && npm run build
```

A Playwright two-browser E2E spec also lives in `frontend/e2e/collab.spec.ts` (`npm --prefix frontend run test:e2e` against a running stack). GitHub Actions (`.github/workflows/ci.yml`) gates PRs on backend JUnit 5 tests, sync-service `node:test` auth tests + build, and frontend `tsc --noEmit` + Vitest + `next build`. Consult [MANUAL_TESTING_GUIDE.md](MANUAL_TESTING_GUIDE.md) for real-device WebRTC and end-to-end manual scenarios.

## Key API and realtime routes

- REST auth: `/api/v1/auth/*` (including `POST /api/v1/auth/ws-ticket`)
- Notifications: `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/{id}/read`, `PATCH /api/v1/notifications/read-all`
- Rooms/files: `/api/v1/rooms/*` (including `/github/import`, `/github/push`), `/api/v1/files/*` (including `/{fileId}/snapshots`)
- AI: `/api/v1/ai/*`
- Execution (batch): `POST /api/v1/execution/run`
- Execution (interactive PTY SSE): `POST /api/v1/execution/sessions`, `GET /api/v1/execution/sessions/{id}/events`, `POST /api/v1/execution/sessions/{id}/input`, `DELETE /api/v1/execution/sessions/{id}`
- STOMP endpoint: `/api/v1/ws` (includes `/app/room.spotlight`)
- Yjs endpoint: sync-service `/sync?roomId=<uuid>&fileId=<uuid>&ticket=<single-use-ticket>` (backward-compatible `?token=<access-jwt>` also accepted)

Shared file content is written only through the sync-service snapshot path. Public file PATCH remains available for path/language metadata, but rejects `content` with `COLLABORATIVE_CONTENT_MANAGED_BY_SYNC`.

## Production deployment (Vercel + Render + Compiler)

- **Render (`backend` & `sync-service`):** Use the exact same strong `JWT_SECRET` (≥32 chars) and a separate high-entropy `SERVICE_JWT_SECRET` on both services.
- **Render (`backend`):** Set `FRONTEND_URL` and `ALLOWED_ORIGINS` to your exact Vercel URL (no `*`), `REFRESH_COOKIE_SECURE=true` (enables `SameSite=None; Secure` for cross-origin cookie refresh), `EXECUTION_ENGINE_URL` (no trailing slash) plus optional `EXECUTION_ENGINE_API_KEY`, and at least one real AI provider API key.
- **Vercel (`frontend`):** Root dir remains `frontend` (package name `@collabcode/frontend`). Set `NEXT_PUBLIC_API_BASE_URL=https://<backend>/api/v1`, `NEXT_PUBLIC_SYNC_WS_URL=wss://<sync>`, and `NEXT_PUBLIC_STOMP_WS_URL=wss://<backend>/api/v1/ws` (must include `/api/v1/ws`). Optional `NEXT_PUBLIC_TURN_*` vars are public in the client bundle.
- **AWS / remote compiler:** Deploy the updated `execution-service/` (including `pty_wrapper.py` and the `Dockerfile` building `unbuffer.o` + Go cache warmup) for interactive PTY and `c` support. Use VM/Firecracker/gVisor isolation for untrusted public multi-tenant traffic.

## Operational limits

- WebRTC remote audio on strict autoplay browsers (e.g., Brave/Chrome) uses a dedicated `<audio>` element with gesture auto-retry and an **"Enable audio"** fallback pill; remote `<video>` stays muted to prevent black-frame blocking.
- WebRTC mesh bandwidth/CPU grows with every peer; use small rooms.
- The built-in STOMP broker is process-local. Multi-instance backend deployment needs a broker relay or an explicitly single/sticky topology.
- Yjs access revocation is periodically rechecked (30 seconds by default).
- The current protocol does not expose a durable-commit acknowledgement to the browser.
- External AI availability, TURN reachability and execution isolation are operator responsibilities.

## License

See the repository license.
