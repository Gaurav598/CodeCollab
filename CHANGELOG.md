# Changelog

## Unreleased — `upgrade/production-improvements`

### Flagship collaboration, UX & reliability upgrades

- **Unified IDE header, 3-way resizable panels & folder quick-actions (`998706a`, `ef28906`, `8cbf077`, `a2ac8bf`):** Moved `CollabCode` logo into a full-width `h-12` unified top header (`CollabCode` → Home `/`, room pill + `Dashboard` left, centered `⌘K` search), polished `BrandLogo` SVG hover animation, added selected-folder tracking + inline hover `+File`/`+Folder` buttons + clean empty-input modals + backend slash/backslash normalization (`FileService.java`), reordered right panel to **`AI | Chat | Video`** (default `AI`), made both right panel and bottom **Execution Console** resizable/collapsible via `react-resizable-panels` (keeping `WebRTCManager` mounted on collapse, auto-expanding Console on `Run`), added matching active blue highlights on all 3 panel toggle buttons, and updated the homepage `WorkspaceVisual` preview to match the real IDE.
- **Notifications UX (`e0574ef`):** Added `PATCH /api/v1/notifications/read-all` (`NotificationRestController`, `NotificationService`, `NotificationRepository`), `markAllAsRead` in `notificationStore.ts`, a **"Mark all read"** header button, and click-to-read notification rows (`Enter`/`Space` keyboard accessible) in `NotificationBell.tsx`.
- **Frontend showcase & docs refresh:** Added compact static `FeatureHighlights` grid (`#features`) on `/`, updated Hero/Workflow/CTA/Dashboard copy to highlight all flagship features without changing the neutral charcoal + blue design or fixed layout-shift heights, and synced `ARCHITECTURE.md`, `COLLABORATION_PERSISTENCE.md`, `Readme.md`, `CHANGELOG.md`, and `MANUAL_TESTING_GUIDE.md`.
- **Global rounded tooltips (`GlobalTooltip.tsx`):** Replaced all 29+ native OS square HTML `title` boxes across Dashboard, Room, Sidebar, Chat, Video, Console, and Modals with a single theme-matched, viewport-clamped, rounded custom tooltip (`MutationObserver` + `aria-label` preservation + `:focus-visible`).
- **One-time WebSocket upgrade tickets (`WsTicketService`, `/auth/ws-ticket`, `/internal/redeem-ws-ticket`):** Browser Yjs upgrades now use 30-second single-use tickets (`?ticket=`) stored in Redis (with in-memory fallback), scoped to `(userId, roomId, fileId)` and atomically consumed on handshake (no access JWT in `/sync` query strings; backward-compatible `?token=` retained).
- **Follow-me / Spotlight mode (`StompController /app/room.spotlight`, `spotlightStore.ts`):** Editors/Owners can toggle Spotlight to broadcast their active file and cursor line over STOMP; teammates see a slim non-intrusive banner and can 1-click Follow/Unfollow (switching tabs & revealing the presenter's line in Monaco).
- **Code History & Time-Travel Diff Restore (`FileSnapshotService`, `CodeHistoryModal.tsx`):** Automatic periodic snapshots + manual labeled checkpoints stored in MongoDB (`file_snapshots`, capped to 30 per file), visual Split/Inline Monaco `DiffEditor`, and 1-click CRDT restore synced to all collaborators.
- **Live AI Inline Diff Preview (`AiAssistantPanel.tsx`, `AiDiffModal.tsx`, `@ai` in Chat):** Added an **AI** tab in the workspace right panel + `@ai <prompt>` command in Room Chat that opens a Split/Inline Monaco `DiffEditor` with Accept (Yjs CRDT sync) & Reject controls.
- **Nested multi-file folder tree & GitHub Import/Push (`fileTree.ts`, `FileTree.tsx`, `GitHubSyncService.java`, `GitHubModal.tsx`):** Collapsible nested folder hierarchy with folder context menus (`New File Here`, `New Subfolder`, `Delete Folder`) + SSRF-safe bounded GitHub repo import (up to 25 code files ≤100 KB) and one-time PAT workspace push.
- **Automated tests & CI gate:** Added JUnit 5 + Mockito backend tests (`8` tests across JWT, WS tickets, snapshots, GitHub SSRF), Vitest frontend tests (`6` tests across `buildFileTree`, `spotlightStore`, `GlobalTooltip`), sync-service `node:test` auth tests (`3` tests), Playwright 2-browser collaboration spec (`frontend/e2e/collab.spec.ts`), and wired `npm test` into `.github/workflows/ci.yml`.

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

### Security hardening & editor overlay polish (`0a2b268`)

- Removed the `email` claim from access JWTs in `JwtTokenProvider.java` so tokens only contain `sub`, `username`, `iat`, and `exp` (avoiding PII exposure inside JWT payloads and WebSocket query strings).
- Narrowed the `refreshToken` `HttpOnly` cookie path from `/` to `/api/v1/auth` in `AuthService.java` (`SameSite=None` when `REFRESH_COOKIE_SECURE=true`, `Lax` otherwise); logout now clears both `/api/v1/auth` and legacy `/` cookies.
- Rounded and theme-matched Monaco overlays (`.monaco-editor-overlaymessage`, hover, suggest, parameter hints, context menu) in `globals.css` (`10px` radius), and added a clear read-only message in `CollabEditor.tsx`: *"View-only access — ask the room owner to make you an Editor."*

### Interactive PTY console, final visual polish & WebRTC fix

- Added real-time interactive PTY execution console (`pty_wrapper.py`, SSE session endpoints `/execution/sessions`, `/events`, `/input`, `DELETE`) with **Interactive** (default) and **Batch Stdin** toggle tabs, live Stop button, and musl libc `unbuffer.o` constructor so C `printf`/`scanf` prompts flush immediately before input.
- Settled on a clean, timeless neutral charcoal + single crisp blue (`#3B82F6`) theme (and crisp white + `#2563EB` light mode), removed gimmicky rotating border beams and hover spotlights, added matching `collabcode-dark` / `collabcode-light` Monaco syntax themes.
- Rebuilt `RoomSettings` member drawer (clean `divide-y` list, `28px` avatars, inline role dropdown + icon remove, always-visible `Copy` buttons with check feedback), replaced the sole native `<select>` with a reusable rounded portal `SelectMenu` (also used by `PresencePanel` language selector), upgraded top-bar buttons to `h-8 w-8`, and switched file tabs/rows to rounded pill styling.
- Fixed WebRTC black remote video & silent audio (Brave/Chrome unmuted autoplay block) by keeping `<video>` muted with explicit `.play()`, playing remote mic audio on a dedicated `<audio>` element with auto-retry + **"Enable audio"** fallback pill, removing the dummy `1×1` black canvas/`AudioContext` stream, and adding `ontrack` ended-track and `signalingState` guards.

### Rebrand, logo & elevated UI/UX

- Rebranded **CodeCollab → CollabCode** across UI, metadata, package names, AI system prompt, CI workflow, and docs (matching the existing `com.collabcode` Java package and `collabcode:*` event names).
- Designed a custom interlocking chevron + central sync diamond logo (`BrandLogo.tsx`) and matching vector favicon (`frontend/app/icon.svg`).

### UI/UX redesign & cleanup

- Rebuilt the design token system (`--surface`, `--card`, `--popover`, `--secondary`, `--accent`, `--success`, `--warning`, `--destructive`, `--ring`) in Tailwind & CSS with full dark/light parity (later simplified to neutral charcoal `#0D0E10` + `#3B82F6` dark and white + `#2563EB` light, fixing previously undefined utility tokens).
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
- Updated `Readme.md`, `ARCHITECTURE.md`, `infra/docker/README.md`, `SECURITY_REVIEW.md`, `COLLABORATION_PERSISTENCE.md`, `MANUAL_TESTING_GUIDE.md`, `Analysis.md`, `Futurefeature.md`, and `.env.example` to reflect the final theme, security fixes, interactive PTY routes, WebRTC autoplay fix, and Vercel/Render/AWS deployment settings before merging to `main`.

### Verification status

Live Docker stack checks (all 6 containers healthy, auth cookie path & CSRF 403, email-free JWT payload, 2-client Yjs WebSocket sync + 401 reject, STOMP `/api/v1/ws` upgrade, 7-language batch execution, and 5/5 interactive PTY tests) passed on `upgrade/production-improvements`. Visual two-browser WebRTC call and Viewer read-only tooltip inspection remain recommended as a quick manual browser sanity check before/after merge — see [MANUAL_TESTING_GUIDE.md](MANUAL_TESTING_GUIDE.md).
