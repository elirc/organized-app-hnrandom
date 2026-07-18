# AI Observer

Self-hosted OpenTelemetry-compatible observability backend for AI coding tools (Claude Code, Gemini CLI, OpenAI Codex CLI, Cursor) with a React dashboard.

## Architecture

- OTLP ingestion server on `:4318`
  - `POST /v1/traces`
  - `POST /v1/metrics`
  - `POST /v1/logs`
- API + UI server on `:8080`
  - REST API under `/api`
  - WebSocket at `/ws`
  - Static frontend from `backend/public`
- Storage: DuckDB (`DATABASE_PATH`, default `ai-observer.duckdb`)

## Tech Stack

- Backend: Node.js 22, TypeScript, Express, DuckDB, ws
- OTLP decoding: `@opentelemetry/otlp-transformer` generated protobuf types
- Frontend: React 19, TypeScript, Vite, Zustand, Recharts

## Project Structure

```
backend/
  src/
    api/          # REST routes
    db/           # DuckDB client + schema
    otlp/         # OTLP decode + conversion
    services/     # Query/store logic
    ws/           # WebSocket hub
  public/         # Built frontend output
  dist/           # Compiled backend output

frontend/
  src/
    components/
    hooks/
    lib/
    pages/
    stores/
    types/
```

## Development

### Prerequisites

- Node.js 22+
- npm

### Install

```bash
make install-deps
```

### Run in dev mode

```bash
make dev
```

or separately:

```bash
make dev-backend
make dev-frontend
```

### Build

```bash
make build
```

### Test / lint

```bash
make test
make lint
```

### Docker

```bash
docker compose up --build
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `API_PORT` | `8080` | API/UI server port |
| `OTLP_PORT` | `4318` | OTLP ingestion server port |
| `DATABASE_PATH` | `ai-observer.duckdb` | DuckDB database path |
| `FRONTEND_URL` | `http://localhost:5173` | CORS origin for frontend dev |
| `LOG_LEVEL` | `info` | `debug/info/warn/error` |
| `BUDGET_CHECK_INTERVAL` | `60` | Budget alert polling interval in seconds |

## API Endpoints (UI)

- `GET /api/health`
- `GET /api/traces`
- `GET /api/traces/recent`
- `GET /api/traces/:traceId`
- `GET /api/traces/:traceId/spans`
- `GET /api/metrics`
- `GET /api/metrics/names`
- `GET /api/metrics/breakdown-values`
- `GET /api/metrics/series`
- `POST /api/metrics/batch-series`
- `GET /api/logs`
- `GET /api/logs/levels`
- `GET /api/sessions`
- `GET /api/sessions/:sessionId/transcript`
- `GET /api/services`
- `GET /api/stats`
- `GET /api/forecast`
- `GET /api/models`
- `GET/POST/DELETE /api/budgets`
- `GET/POST/PUT/DELETE /api/dashboards`
- `GET /api/dashboards/default`
- `PUT /api/dashboards/:id/default`
- `POST/PUT/DELETE /api/dashboards/:id/widgets`
- `PUT /api/dashboards/:id/widgets/positions`
- `GET /api/export?format=csv&type=traces|logs|metrics`

## WebSocket

`/ws` emits messages:

- `traces`
- `metrics`
- `logs`
- `budget_alert`

## OTLP Tool Setup

Set your tool OTLP endpoint to:

```bash
http://localhost:4318
```

Standard OTLP paths are supported:

- `/v1/traces`
- `/v1/metrics`
- `/v1/logs`