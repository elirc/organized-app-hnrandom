export type JsonMap = Record<string, string>

export interface StoredSpan {
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  serviceName: string
  kind?: string
  startTime: string
  endTime: string
  durationMs: number
  statusCode?: string
  attributes?: JsonMap
  events?: unknown[]
  links?: unknown[]
  resourceAttributes?: JsonMap
}

export interface StoredMetric {
  timestamp: string
  metricName: string
  metricDescription?: string
  metricUnit?: string
  metricType: string
  value: number
  attributes?: JsonMap
  resourceAttributes?: JsonMap
  serviceName: string
}

export interface StoredLog {
  timestamp: string
  observedTimestamp: string
  traceId?: string
  spanId?: string
  severityText?: string
  severityNumber?: number
  body?: string
  serviceName: string
  attributes?: JsonMap
  resourceAttributes?: JsonMap
}

export interface TraceOverview {
  traceId: string
  rootSpan: string
  serviceName: string
  startTime: string
  duration: number
  spanCount: number
  status: string
}

export interface TraceListResponse {
  traces: TraceOverview[]
  total: number
  hasMore: boolean
}

export interface SpanResponse {
  spans: Array<{
    timestamp: string
    traceId: string
    spanId: string
    parentSpanId?: string
    spanName: string
    spanKind?: string
    serviceName: string
    spanAttributes?: JsonMap
    duration: number
    statusCode?: string
    events?: unknown[]
    links?: unknown[]
  }>
}

export interface MetricQuery {
  id?: string
  name: string
  service?: string
  aggregate?: boolean
  interval?: number
  attributeKey?: string
  attributeValue?: string
  aggregation?: 'sum' | 'avg' | 'min' | 'max' | 'count'
}

export interface TimeSeries {
  name: string
  labels?: Record<string, string>
  datapoints: [number, number][]
}

export interface BudgetRecord {
  id: string
  service: string
  period: 'daily' | 'weekly' | 'monthly'
  limitUsd: number
  alertAtPct: number
  createdAt: string
  updatedAt: string
}

export interface DashboardRecord {
  id: string
  name: string
  description?: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface WidgetRecord {
  id: string
  dashboardId: string
  widgetType: string
  title: string
  gridColumn: number
  gridRow: number
  colSpan: number
  rowSpan: number
  config?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}