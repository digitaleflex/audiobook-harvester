# audiobook-harvester

Self-hosted, open-source audiobook **indexer & downloader** that builds a personal offline library from free public catalogs — starting with [LibriVox](https://librivox.org) (public-domain audiobooks) and the [Internet Archive](https://archive.org) — and organizes files so [Audiobookshelf](https://www.audiobookshelf.org) can serve them.

> Index → Search → Queue → Download. Polite with source servers, idempotent, no manual file renaming.

## Highlights (target feature set)

- **Source adapters** — one common `SourceAdapter` interface; LibriVox first, Internet Archive next, easy to extend (Littérature Audio, Audiocité…).
- **Fast local search** — PostgreSQL full-text (`tsvector`) on title, authors and description.
- **Robust download queue** — persistent jobs (retries, bounded concurrency), streamed to disk via `.part` files + atomic rename.
- **Clean library layout** — `/library/{Author}/{Title}/01 - Chapter.mp3` + `metadata.json`.
- **Small dark web UI** — search, book details with chapters, download control & progress.
- **One command deploy** — `docker compose up -d` (app + worker + postgres).

## Status

| Step | Scope | State |
|---|---|---|
| 1 | Architecture & stack | done |
| 2 | Project scaffold, docker-compose, migrations | done |
| 3 | LibriVox connector + indexing | planned |
| 4 | Streaming download worker + library layout | planned |
| 5 | REST API + web UI | planned |
| 6 | Internet Archive connector + full docs | planned |

## Quickstart (Docker)

```bash
git clone https://github.com/digitaleflex/audiobook-harvester.git
cd audiobook-harvester
cp .env.example .env         # adjust if needed
docker compose up -d --build
```

- API / (future) web UI: <http://localhost:3000>
- Health check: <http://localhost:3000/health>
- Library folder on the host: `./library` — point Audiobookshelf at it.

> **Linux note:** the containers run as the unprivileged `node` user (uid 1000).
> If downloads fail with `EACCES`, run `sudo chown -R 1000:1000 ./library`.

## Configuration

All settings are environment variables — see [.env.example](.env.example) for the full annotated list.

| Variable | Default | Description |
|---|---|---|
| `APP_PORT` | `3000` | Host port for the web UI / API |
| `LOG_LEVEL` | `info` | `fatal` … `trace` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `audiobook` / `audiobook` / `audiobook_harvester` | Database credentials |
| `DATABASE_URL` | built from parts | Connection string used outside Docker |
| `LIBRARY_HOST_DIR` | `./library` | Host folder mounted as `/library` |
| `USER_AGENT` | `audiobook-harvester/0.1.0` | Identifies us to source servers |
| `LIBRIVOX_MIN_REQUEST_INTERVAL_MS` / `IA_MIN_REQUEST_INTERVAL_MS` | `1500` | Min delay between requests per source |
| `DOWNLOAD_CONCURRENCY` | `2` | Books downloaded in parallel |
| `DOWNLOAD_MAX_RETRIES` | `5` | Retries per track |
| `DOWNLOAD_TIMEOUT_MS` | `60000` | HTTP timeout for downloads |

## Development

Requirements: Node.js ≥ 22, Docker (for PostgreSQL).

```bash
npm install
sh scripts/dev.sh    # postgres up + migrations + watch API & worker
```

| Command | Description |
|---|---|
| `npm run dev` | Run the API with hot reload |
| `npm run dev:worker` | Run the worker with hot reload |
| `npm run migrate` | Apply SQL migrations manually |
| `npm run typecheck` | Strict TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |

## Project layout

```
src/
  config/     zod-validated environment
  db/         pool, migration runner (plain SQL files in migrations/)
  http-api/   Fastify app factory, routes, central error handling
  lib/        logger, error hierarchy, helpers
  sources/    SourceAdapter implementations (coming: LibriVox, Internet Archive)
  services/   sync / download / library / search (coming)
  jobs/       pg-boss queues & consumers (coming)
migrations/   plain SQL migrations (books, book_files, sync_logs, full-text search)
web/          frontend (coming)
```

## License

[MIT](LICENSE)
