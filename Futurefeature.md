# CollabCode Remaining Work

This file lists deferred work after the production-collaboration upgrade. Implemented behavior is documented in `ARCHITECTURE.md` and `CHANGELOG.md`.

## Collaboration durability

- Add automated multi-client protocol tests for concurrent edits, eviction and restart recovery.
- Consider an append-only Yjs update log with snapshot compaction if full-snapshot write amplification becomes material.
- Add an optional client-visible durable-commit acknowledgement distinct from Live sync.
- Replace periodic revocation with a backend-to-sync invalidation channel if sub-30-second revocation is required.

## Realtime scale

- Replace the in-process Spring simple broker with an authenticated broker relay before running multiple backend instances.
- Load-test sync connection admission and add edge/IP limits.
- Introduce an SFU (e.g., LiveKit) only when measured room size (>5 peers) and media quality require it; the present WebRTC mesh is intentionally retained for small rooms.
- Add a server-side TURN credential-minting endpoint for short-lived credentials.

## Workspace

- ✅ Collapsible/resizable workspace sidebar (`react-resizable-panels`), Command Palette (`⌘K`), portal `SelectMenu`, global rounded custom tooltips (`GlobalTooltip`), rounded Monaco overlays, and neutral charcoal + blue theme with `BrandLogo` / `icon.svg` implemented.
- ✅ WebRTC autoplay reliability fix (muted `<video>` + dedicated `<audio>` with `"Enable audio"` fallback pill) implemented.
- ✅ **Follow-me / Spotlight mode** (`/app/room.spotlight` + non-intrusive Follow banner) implemented.
- ✅ **Code History / Time-travel Snapshots** (`file_snapshots` + visual Monaco `DiffEditor` + 1-click CRDT restore) implemented.
- ✅ **Live AI Inline Diff Preview** (AI panel + `@ai` chat trigger → Split/Inline Monaco diff Accept/Reject) implemented.
- ✅ **Nested multi-file folder tree + GitHub Import/Push** (`fileTree.ts`, `GitHubSyncService`, `GitHubModal`) implemented.
- Persist panel sizing and per-file editor view state.
- Add workspace-wide indexed search and 1-click guest sandbox demo room.
- Add explicit durable-save telemetry once the sync protocol exposes it.
- Expand accessible error/empty/loading states and mobile layout testing.

## AI

- Add provider contract tests and cancellation propagation from HTTP request to provider call.
- Add token-aware context budgeting rather than character-only limits.
- Add account/room usage reporting and cost controls.
- Never rotate API keys to bypass provider quotas. Fallback must use authorized configured providers and respect their limits.

## Execution

- ✅ Bundled local Docker `execution-service` now covers all 7 languages (`c`, `cpp`, `java`, `python`, `javascript`, `typescript`, `go`) with both batch stdin and real-time interactive PTY streaming (`pty_wrapper.py`, musl `unbuffer.o`, warmed Go stdlib cache).
- For untrusted public multi-tenant hosting, replace/front it with Firecracker/gVisor microVM isolation and egress blocking.
- Add signed request/response correlation and idempotency where supported by the engine.
- Add automated integration tests for timeout, output truncation and quota failures.

## Quality and security

- ✅ Email-free access JWTs (`sub`, `username`, `iat`, `exp`) and `Path=/api/v1/auth` refresh-cookie scoping implemented.
- ✅ 30-second single-use WebSocket upgrade tickets (`/auth/ws-ticket` → `/internal/redeem-ws-ticket`) implemented.
- ✅ Automated JUnit 5 backend tests, Vitest frontend tests, sync-service unit tests, Playwright 2-browser spec, and CI test gate implemented.
- Expand negative STOMP/Yjs authorization integration tests and run Playwright E2E against ephemeral Testcontainers in CI.
- Add dependency/SBOM scanning, SAST, CSP hardening and an external penetration test.
- Replace the static internal service credential with workload identity or mTLS in a zero-trust deployment.
