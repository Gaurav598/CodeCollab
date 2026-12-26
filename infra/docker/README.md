# Docker Infrastructure

The root `docker-compose.yml` starts the full CollabCode stack (6 services with `--profile local-db`):

- Next.js frontend (`http://localhost:3000`)
- Spring Boot backend (`http://localhost:8080/api/v1`)
- Node.js Yjs sync service (`ws://localhost:1234/sync`)
- Local execution service (`execution-service:4000`, internal network — C, C++20, Java 21, Python 3, JavaScript, TypeScript, Go)
- Redis 8 with AOF (`127.0.0.1:6379`)
- Optional local MongoDB 8 single-node replica set (`--profile local-db`, `127.0.0.1:27017`)

Copy `.env.example` to `.env` and set strong `JWT_SECRET` (≥ 32 chars) and `SERVICE_JWT_SECRET`.

- With local MongoDB container (recommended for zero-setup testing): `docker compose --profile local-db up -d --build --wait`
- With external MongoDB Atlas: `docker compose up -d --build --wait`

> Note: `execution-service` is hardened for local/dev runs (`cap_drop: ALL`, non-root `runner`, resource limits, timeouts). For untrusted public traffic, set `EXECUTION_ENGINE_URL` to a VM/microVM-isolated remote sandbox.
