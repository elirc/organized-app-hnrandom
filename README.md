# AI Observer

AI Observer is a self-hosted observability backend and dashboard for AI coding workflows.
It accepts OpenTelemetry (OTLP) traces, metrics, and logs, stores them in DuckDB, and provides a web UI and API for analysis.

## What It Does

- Ingests OTLP data on `:4318`:
  - `POST /v1/traces`
  - `POST /v1/metrics`
  - `POST /v1/logs`
- Serves API + dashboard on `:8080`
- Stores telemetry in DuckDB (`DATABASE_PATH`, default `ai-observer.duckdb`)
- Streams live updates over WebSocket (`/ws`)

## Tech Stack

- Backend: Node.js 22, TypeScript, Express, DuckDB
- Frontend: React 19, TypeScript, Vite
- Data protocol: OpenTelemetry OTLP (protobuf + JSON)

## Repository Layout

```text
backend/
  src/
    api/          REST routes
    db/           DuckDB client + schema
    otlp/         OTLP decode + conversion
    services/     query/store logic
    ws/           WebSocket hub
  dist/           built backend
  public/         built frontend

frontend/
  src/            React app
```

## Quick Start

### Prerequisites

- Node.js 22+
- npm

### Install dependencies

```bash
make install-deps
```

### Run in development

```bash
make dev
```

Or run services separately:

```bash
make dev-backend
make dev-frontend
```

### Build

```bash
make build
```

### Test and lint

```bash
make test
make lint
```

## Docker

```bash
docker compose up --build
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `API_PORT` | `8080` | API/UI server port |
| `OTLP_PORT` | `4318` | OTLP ingestion server port |
| `DATABASE_PATH` | `ai-observer.duckdb` | DuckDB file path |
| `FRONTEND_URL` | `http://localhost:5173` | Dev CORS origin |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `BUDGET_CHECK_INTERVAL` | `60` | Budget polling interval in seconds |

## API Highlights

- `GET /api/health`
- `GET /api/traces`, `GET /api/traces/:traceId`
- `GET /api/metrics`, `GET /api/metrics/series`
- `GET /api/logs`
- `GET /api/sessions`, `GET /api/sessions/:sessionId/transcript`
- `GET /api/stats`, `GET /api/forecast`, `GET /api/models`
- `GET/POST/DELETE /api/budgets`
- `GET/POST/PUT/DELETE /api/dashboards`
- `GET /api/export?format=csv&type=traces|logs|metrics`

## OTLP Endpoint

Point your telemetry source to:

```text
http://localhost:4318
```

Supported paths:

- `/v1/traces`
- `/v1/metrics`
- `/v1/logs`
