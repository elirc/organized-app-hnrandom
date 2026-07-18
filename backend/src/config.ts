export interface AppConfig {
  apiPort: number
  otlpPort: number
  databasePath: string
  frontendUrl: string
  logLevel: 'debug' | 'info' | 'warn' | 'error'
  budgetCheckIntervalMs: number
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const value = Number.parseInt(raw, 10)
  return Number.isFinite(value) ? value : fallback
}

function envString(name: string, fallback: string): string {
  const raw = process.env[name]
  return raw && raw.length > 0 ? raw : fallback
}

function envLogLevel(name: string, fallback: AppConfig['logLevel']): AppConfig['logLevel'] {
  const value = envString(name, fallback).toLowerCase()
  if (value === 'debug' || value === 'info' || value === 'warn' || value === 'error') {
    return value
  }
  return fallback
}

export function loadConfig(): AppConfig {
  return {
    apiPort: envInt('API_PORT', 8080),
    otlpPort: envInt('OTLP_PORT', 4318),
    databasePath: envString('DATABASE_PATH', 'ai-observer.duckdb'),
    frontendUrl: envString('FRONTEND_URL', 'http://localhost:5173'),
    logLevel: envLogLevel('LOG_LEVEL', 'info'),
    budgetCheckIntervalMs: envInt('BUDGET_CHECK_INTERVAL', 60) * 1000,
  }
}