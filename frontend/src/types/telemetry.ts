export interface TraceOverview {
  traceId: string
  rootSpan: string
  serviceName: string
  startTime: string
  duration: number
  spanCount: number
  status: string
}

export interface Span {
  timestamp: string
  traceId: string
  spanId: string
  parentSpanId?: string
  traceState?: string
  spanName: string
  spanKind?: string
  serviceName: string
  resourceAttributes?: Record<string, string>
  scopeName?: string
  scopeVersion?: string
  spanAttributes?: Record<string, string>
  duration: number
  statusCode?: string
  statusMessage?: string
  events?: SpanEvent[]
  links?: SpanLink[]
}

export interface SpanEvent {
  timestamp: string
  name: string
  attributes?: Record<string, string>
}

export interface SpanLink {
  traceId: string
  spanId: string
  traceState?: string
  attributes?: Record<string, string>
}

export interface LogRecord {
  timestamp: string
  traceId?: string
  spanId?: string
  traceFlags?: number
  severityText?: string
  severityNumber?: number
  serviceName: string
  body?: string
  resourceSchemaUrl?: string
  resourceAttributes?: Record<string, string>
  scopeSchemaUrl?: string
  scopeName?: string
  scopeVersion?: string
  scopeAttributes?: Record<string, string>
  logAttributes?: Record<string, string>
}

export interface MetricDataPoint {
  timestamp: string
  serviceName: string
  metricName: string
  metricDescription?: string
  metricUnit?: string
  resourceAttributes?: Record<string, string>
  scopeName?: string
  scopeVersion?: string
  attributes?: Record<string, string>
  metricType: string
  value?: number
  aggregationTemporality?: number
  isMonotonic?: boolean
  count?: number
  sum?: number
  min?: number
  max?: number
}

export interface TimeSeries {
  name: string
  labels?: Record<string, string>
  datapoints: [number, number][]
}

export interface TracesResponse {
  traces: TraceOverview[]
  total: number
  hasMore: boolean
}

export interface SpansResponse {
  spans: Span[]
}

export interface LogsResponse {
  logs: LogRecord[]
  total: number
  hasMore: boolean
}

export interface MetricsResponse {
  metrics: MetricDataPoint[]
  total: number
  hasMore: boolean
}

export interface TimeSeriesResponse {
  series: TimeSeries[]
}

export interface StatsResponse {
  traceCount: number
  spanCount: number
  logCount: number
  metricCount: number
  serviceCount: number
  services: string[]
  errorRate: number
}

export interface ServicesResponse {
  services: string[]
}

export interface MetricNamesResponse {
  names: string[]
}

export interface Session {
  sessionId: string
  serviceName: string
  startTime: string
  lastTime: string
  messageCount: number
  model?: string
}

export interface SessionsResponse {
  sessions: Session[]
  total: number
  hasMore: boolean
}

export interface TranscriptMessage {
  timestamp: string
  role: string
  content: string
  index: number
  model?: string
  toolName?: string
  toolInput?: string
  toolOutput?: string
  inputTokens?: number
  outputTokens?: number
  cacheRead?: number
  cacheWrite?: number
  costUsd?: number
  durationMs?: number
  success?: boolean
  outputSize?: number
}

export interface TranscriptResponse {
  sessionId: string
  serviceName: string
  startTime: string
  lastTime: string
  messages: TranscriptMessage[]
}

export interface ForecastResponse {
  dailyAverage: number
  projectedTotal: number
  confidenceLow: number
  confidenceHigh: number
  daysRemaining: number
  currentSpend: number
}

export interface ModelComparisonEntry {
  model: string
  serviceName: string
  totalTokens: number
  inputTokens: number
  outputTokens: number
  totalCost: number
  avgLatencyMs: number
  requestCount: number
  errorRate: number
}

export interface Budget {
  id: string
  service: string
  period: string
  limitUsd: number
  alertAtPct: number
  createdAt: string
}

export interface BudgetAlert {
  budgetId: string
  service: string
  period: string
  limitUsd: number
  currentSpend: number
  percentUsed: number
  message: string
}

export type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d' | 'custom'
