# Docker Infrastructure

The root `docker-compose.yml` starts the full CollabCode stack (6 services with `--profile local-db`):

- Next.js frontend (`http://localhost:3000`, health `/api/health`)
- Spring Boot backend (`http://localhost:8080/api/v1`, health `/api/v1/health`)
- Node.js Yjs sync service (`ws://localhost:1234/sync`, health `http://localhost:1234/health`)
- Local execution service (`execution-service:4000`, internal network — batch + interactive PTY via `pty_wrapper.py`, musl `unbuffer.o` for C/C++, warmed Go stdlib cache; C, C++20, Java 21, Python 3, JavaScript, TypeScript, Go)
- Redis 8 with AOF (`127.0.0.1:6379`)
- Optional local MongoDB 8 single-node replica set (`--profile local-db`, `127.0.0.1:27017`)

Copy `.env.example` to `.env`, keep `REFRESH_COOKIE_SECURE=false` for local HTTP, and set strong `JWT_SECRET` (≥ 32 chars) and `SERVICE_JWT_SECRET`.

- With local MongoDB container (recommended for zero-setup testing on any machine): `docker compose --profile local-db up -d --build --wait`
- With external MongoDB Atlas: `docker compose up -d --build --wait`

### Running tests against the stack

- Backend JUnit 5: `cd backend && ./gradlew test` (or via `eclipse-temurin:21-jdk` container)
- Sync-service unit tests: `npm --prefix sync-service test`
- Frontend Vitest: `npm --prefix frontend test`
- Playwright 2-browser E2E: `npm --prefix frontend run test:e2e` (against running Compose stack)

> Note: `execution-service` is hardened for local/dev runs (`cap_drop: ALL`, non-root `runner`, resource limits, timeouts). For untrusted public traffic, set `EXECUTION_ENGINE_URL` to a VM/microVM-isolated remote sandbox.
