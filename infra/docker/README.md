# Docker Infrastructure

The root `docker-compose.yml` starts the full CodeCollab stack:

- Next.js frontend (`:3000`)
- Spring Boot backend (`:8080`)
- Node.js Yjs sync service (`:1234`)
- Redis 8 with AOF (`127.0.0.1:6379`)
- Optional local MongoDB 7 single-node replica set (`--profile local-db`, `127.0.0.1:27017`)

Copy `.env.example` to `.env` and set strong `JWT_SECRET` (≥ 32 chars) and `SERVICE_JWT_SECRET`.

- With external MongoDB Atlas: `docker compose up --build`
- With local MongoDB container: `docker compose --profile local-db up --build`
