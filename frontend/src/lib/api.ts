import type {
  TracesResponse,
  SpansResponse,
  LogsResponse,
  MetricsResponse,
  TimeSeriesResponse,
  StatsResponse,
  ServicesResponse,
  MetricNamesResponse,
  SessionsResponse,
  TranscriptResponse,
  ForecastResponse,
  ModelComparisonEntry,
  Budget,
} from '@/types/telemetry'
import type {
  Dashboard,
  CreateDashboardRequest,
  CreateWidgetRequest,
  UpdateWidgetPositionRequest,
} from '@/types/dashboard'

const BASE_URL = '/api'

// Request deduplication
const pendingRequests = new Map<string, Promise<unknown>>()

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const key = `${options?.method || 'GET'}:${url}:${options?.body || ''}`

  if (options?.method === undefined || options?.method === 'GET') {
    const pending = pendingRequests.get(key)
    if (pending) return pending as Promise<T>
  }

  const promise = (async () => {
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(error.detail || error.message || `HTTP ${response.status}`)
    }
    return response.json() as Promise<T>
  })()

  if (options?.method === undefined || options?.method === 'GET') {
    pendingRequests.set(key, promise)
    promise.finally(() => pendingRequests.delete(key))
  }

  return promise
}

function buildParams(params: Record<string, string | number | boolean | undefined>): string {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  }
  const str = searchParams.toString()
  return str ? `?${str}` : ''
}

// Traces
export function fetchTraces(params: {
  service?: string
  search?: string
  from?: string
  to?: string
  limit?: number
  offset?: number
}): Promise<TracesResponse> {
  return fetchJSON(`${BASE_URL}/traces${buildParams(params)}`)
}

export function fetchRecentTraces(): Promise<TracesResponse> {
  return fetchJSON(`${BASE_URL}/traces/recent`)
}

export function fetchTrace(traceId: string): Promise<SpansResponse> {
  return fetchJSON(`${BASE_URL}/traces/${traceId}`)
}

export function fetchTraceSpans(traceId: string): Promise<SpansResponse> {
  return fetchJSON(`${BASE_URL}/traces/${traceId}/spans`)
}

// Metrics
export function fetchMetrics(params: {
  service?: string
  name?: string
  type?: string
  from?: string
  to?: string
  limit?: number
  offset?: number
}): Promise<MetricsResponse> {
  return fetchJSON(`${BASE_URL}/metrics${buildParams(params)}`)
}

export function fetchMetricNames(service?: string): Promise<MetricNamesResponse> {
  return fetchJSON(`${BASE_URL}/metrics/names${buildParams({ service })}`)
}

export function fetchMetricSeries(params: {
  name: string
  service?: string
  from?: string
  to?: string
  interval?: number
  aggregate?: boolean
}): Promise<TimeSeriesResponse> {
  return fetchJSON(`${BASE_URL}/metrics/series${buildParams({
    ...params,
    aggregate: params.aggregate ? 'true' : undefined,
  })}`)
}

export function fetchBatchMetricSeries(body: {
  from: string
  to: string
  interval?: number
  queries: { id: string; name: string; service?: string; aggregate?: boolean }[]
}): Promise<{ results: { id: string; success: boolean; error?: string; series?: { name: string; labels?: Record<string, string>; datapoints: [number, number][] }[] }[] }> {
  return fetchJSON(`${BASE_URL}/metrics/batch-series`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fetchBreakdownValues(name: string, attribute: string, service?: string): Promise<{ values: string[] }> {
  return fetchJSON(`${BASE_URL}/metrics/breakdown-values${buildParams({ name, attribute, service })}`)
}

// Logs
export function fetchLogs(params: {
  service?: string
  severity?: string
  traceId?: string
  search?: string
  from?: string
  to?: string
  limit?: number
  offset?: number
}): Promise<LogsResponse> {
  return fetchJSON(`${BASE_URL}/logs${buildParams(params)}`)
}

export function fetchLogLevels(from?: string, to?: string): Promise<Record<string, number>> {
  return fetchJSON(`${BASE_URL}/logs/levels${buildParams({ from, to })}`)
}

// Sessions
export function fetchSessions(params: {
  service?: string
  from?: string
  to?: string
  limit?: number
  offset?: number
}): Promise<SessionsResponse> {
  return fetchJSON(`${BASE_URL}/sessions${buildParams(params)}`)
}

export function fetchSessionTranscript(sessionId: string): Promise<TranscriptResponse> {
  return fetchJSON(`${BASE_URL}/sessions/${sessionId}/transcript`)
}

// Services
export function fetchServices(): Promise<ServicesResponse> {
  return fetchJSON(`${BASE_URL}/services`)
}

// Stats
export function fetchStats(): Promise<StatsResponse> {
  return fetchJSON(`${BASE_URL}/stats`)
}

// Dashboards
export function fetchDashboards(): Promise<Dashboard[]> {
  return fetchJSON(`${BASE_URL}/dashboards`)
}

export function fetchDefaultDashboard(): Promise<Dashboard> {
  return fetchJSON(`${BASE_URL}/dashboards/default`)
}

export function fetchDashboard(id: string): Promise<Dashboard> {
  return fetchJSON(`${BASE_URL}/dashboards/${id}`)
}

export function createDashboard(data: CreateDashboardRequest): Promise<Dashboard> {
  return fetchJSON(`${BASE_URL}/dashboards`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function updateDashboard(id: string, data: Partial<CreateDashboardRequest>): Promise<Dashboard> {
  return fetchJSON(`${BASE_URL}/dashboards/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export function deleteDashboard(id: string): Promise<void> {
  return fetchJSON(`${BASE_URL}/dashboards/${id}`, { method: 'DELETE' })
}

export function setDefaultDashboard(id: string): Promise<void> {
  return fetchJSON(`${BASE_URL}/dashboards/${id}/default`, { method: 'PUT' })
}

export function createWidget(dashboardId: string, data: CreateWidgetRequest): Promise<{ id: string }> {
  return fetchJSON(`${BASE_URL}/dashboards/${dashboardId}/widgets`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function updateWidget(dashboardId: string, widgetId: string, data: Partial<CreateWidgetRequest>): Promise<void> {
  return fetchJSON(`${BASE_URL}/dashboards/${dashboardId}/widgets/${widgetId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export function deleteWidget(dashboardId: string, widgetId: string): Promise<void> {
  return fetchJSON(`${BASE_URL}/dashboards/${dashboardId}/widgets/${widgetId}`, {
    method: 'DELETE',
  })
}

export function updateWidgetPositions(dashboardId: string, positions: UpdateWidgetPositionRequest[]): Promise<void> {
  return fetchJSON(`${BASE_URL}/dashboards/${dashboardId}/widgets/positions`, {
    method: 'PUT',
    body: JSON.stringify(positions),
  })
}

// Forecast
export function fetchForecast(): Promise<ForecastResponse> {
  return fetchJSON(`${BASE_URL}/forecast`)
}

// Model Comparison
export function fetchModelComparison(params: {
  from?: string
  to?: string
}): Promise<{ models: ModelComparisonEntry[] }> {
  return fetchJSON(`${BASE_URL}/models${buildParams(params)}`)
}

// Budgets
export function fetchBudgets(): Promise<{ budgets: Budget[] }> {
  return fetchJSON(`${BASE_URL}/budgets`)
}

export function createBudget(data: Omit<Budget, 'id' | 'createdAt'>): Promise<Budget> {
  return fetchJSON(`${BASE_URL}/budgets`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function deleteBudget(id: string): Promise<void> {
  return fetchJSON(`${BASE_URL}/budgets/${id}`, { method: 'DELETE' })
}

// Export
export function getExportUrl(format: 'csv' | 'parquet' = 'csv'): string {
  return `${BASE_URL}/export?format=${format}`
}
