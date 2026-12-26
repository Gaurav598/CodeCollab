# Changelog

## Unreleased — `upgrade/production-improvements`

This entry covers the production-collaboration upgrade, dependency modernization, full UI/UX redesign, bundled local compiler service, bug fixes, and cleanup on `upgrade/production-improvements` (branched from `main`).

### Recovered and completed from the interrupted implementation

- Integrated Yjs persistence into the actual `y-websocket` lifecycle.
- Added MongoDB Yjs state, collaboration version and update timestamp to files.
- Added protected internal snapshot load and compare-and-swap write APIs.
- Added CRDT conflict merge/retry, debounced and maximum-wait flush, final eviction flush and graceful-shutdown flush.
- Added Redis document fan-out, awareness fan-out and expiring recovery snapshots while retaining MongoDB as durable authority.
- Replaced decoded-only sync JWT trust with cryptographic signature/expiry verification.
- Bound sync authorization to room, file, user and current role; added read-only viewer protocol enforcement and periodic revocation checks.
- Removed frontend shared-file plaintext autosave. Shared content now has one server-owned persistence path.
- Added accurate `connecting`, `syncing`, `live` and `offline` editor states without claiming durable acknowledgement.
- Rotated STOMP and Yjs credentials when the in-memory access token refreshes.

### Collaboration and communication

- Reworked WebRTC sender selection around semantic audio/camera/screen senders and negotiated MIDs instead of transceiver indexes.
- Added queued ICE handling, generation-aware candidate deduplication, bounded queues and initiator ICE restart.
- Added deterministic repeated join/reconnect cleanup and STOMP room rejoin.
- Added independent camera, microphone and screen track replacement/cleanup and device-permission feedback.
- Added optional TURN configuration without embedded service credentials.
- Hardened signaling and media presence with authenticated identities, room/editor checks, event allowlists and payload limits.
- Made presence session-aware so multiple tabs for one user do not cause false leave events.
- Moved approval and direct membership notifications to private user queues.
- Reauthorized room-topic deliveries against current membership and added immediate cooperative-client revocation cleanup.

### Authentication and security

- Preserved HttpOnly refresh-cookie and in-memory access-token architecture.
- Added Origin-based CSRF defense for refresh-cookie auth POST endpoints.
- Rejected wildcard credentialed CORS configuration.
- Removed internal service-secret logging.
- Rejected public plaintext file-content PATCHes with an explicit migration error.
- Added cross-room context-file validation for AI requests.

### Workspace UX

- Added collapsible/resizable workspace sidebar without remounting Monaco.
- Closed tabs when their server-side files disappear.
- Improved realtime connection and permission/device error feedback.

### AI and execution

- Added provider HTTP timeouts, transient error classification, bounded retry/backoff and configured-provider fallback.
- Added Claude's native request/response contract.
- Disabled synthetic local provider responses and return an honest 503 if all providers fail.
- Bounded/sanitized active code, context files and recent conversation context.
- Retained cancellation of superseded frontend autocomplete requests.
- Added Redis-backed AI limits with process-local outage fallback.
- Added execution per-user and per-room quotas with outage fallback, bounded timeouts and native/Piston response handling.
- Kept all code execution remote and return an explicit error when the engine is unconfigured.

### Rebrand, logo & elevated animated UI/UX

- Rebranded **CodeCollab → CollabCode** across UI, metadata, package names, AI system prompt, CI workflow, and docs (matching the existing `com.collabcode` Java package and `collabcode:*` event names).
- Designed a custom interlocking chevron + central sync diamond logo (`BrandLogo.tsx`) and matching vector favicon (`frontend/app/icon.svg`).
- Upgraded dark mode (`#05070E` deep obsidian-midnight with Electric Cyan `#0AEBC9`, Vivid Violet `#8B5CFF`, and Sky Plasma `#38B2FF`) and studio light mode with animated drifting aurora orbs, panning architectural grid, floating energy particles, rotating conic beam borders, cursor-tracking spotlight cards, shimmering CTA buttons, Framer Motion `layoutId` transitions, and bolder display typography.

### UI/UX redesign & cleanup

- Rebuilt the design token system (`--surface`, `--card`, `--popover`, `--secondary`, `--accent`, `--success`, `--warning`, `--destructive`, `--ring`) in Tailwind & CSS with full obsidian-graphite dark and studio light parity (fixing previously undefined utility tokens).
- Added `JetBrains Mono` variable font and replaced external CDN textures (`grainy-gradients.vercel.app`) with pure offline CSS surfaces.
- Converted homepage navigation links to `next/link` `<Link>` to avoid full-page reloads wiping the in-memory access token.
- Redesigned homepage, auth pages, dashboard (with room search/filter, `NotificationBell`, `ThemeToggle`, copyable room codes), and IDE workspace (unified top bar, `⌘K` Command Palette actions, collapsible Execution Console with `Ctrl+Enter`, timestamps & `@mention` highlights in Chat, clean viewer/pending states).
- Unified supported languages across backend, editor, autocomplete, downloads, and marketing pages to **7 languages**: `c`, `cpp`, `java`, `python`, `javascript`, `typescript`, `go`.
- Removed dead/unused frontend modules (`editorStore.ts`, `FeatureAI.tsx`, `FeatureTech.tsx`, `HeroCanvas.tsx`, `syncConfig.ts`, unused `Avatar` helper in `FeatureWorkspace.tsx`, and orphan 1.7 MB `codecollab-hero.png`).
- Fixed invalid `rgba(var(--primary), ...)` CSS rules and remaining hardcoded status colors.

### Local compiler service & stack upgrades

- Added bundled `execution-service/` (`node:22-alpine` + `gcc`, `g++`, `openjdk21-jdk`, `python3`, `go`) in default Docker Compose so all 7 languages compile and execute locally out of the box with no external API dependency.
- Hardened `execution-service` with non-root `runner`, `cap_drop: ALL`, `no-new-privileges`, `pids_limit: 128`, `mem_limit: 512m`, `cpus: 1.0`, process-group `SIGKILL` timeouts, 64 KiB output cap, stdin `EPIPE` handling, concurrency cap, and optional Bearer API key auth.
- Added `"c"` to backend `SUPPORTED_LANGUAGES` and raised `compile_timeout` floor in `ExecutionEngineClient` for cold Java/Go builds.
- Upgraded stack dependencies safely: Next.js `16.5.3`, React `19.3.1`, TypeScript `5.9.3`, Zustand `5.1.1`, `@monaco-editor/react` `4.7.0`, `@stomp/stompjs` `7.5.0`, Yjs `13.6.33`, Spring Boot `3.5.3`, Gradle `8.14.9`, MongoDB `8`.

### Infrastructure and documentation

- Added optional `local-db` MongoDB 8 single-node replica set profile and `.dockerignore` files for all 4 services.
- Enabled Redis 8 AOF `everysec` in Compose.
- Corrected container-internal backend and public STOMP URLs; required JWT and internal-service secrets at Compose startup.
- Updated `Readme.md`, `ARCHITECTURE.md`, `infra/docker/README.md`, `SECURITY_REVIEW.md`, `MANUAL_TESTING_GUIDE.md`, and `Futurefeature.md`.

### Verification status

Minimal compilation/type validation is recorded in the final handoff and repository history. Real-device media, multi-browser, outage and full end-to-end tests are intentionally left to the manual guide; they must not be inferred from this changelog.
