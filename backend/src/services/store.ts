import { randomUUID } from 'node:crypto'
import { DuckDBClient } from '../db/client.js'
import type {
  BudgetRecord,
  DashboardRecord,
  JsonMap,
  MetricQuery,
  StoredLog,
  StoredMetric,
  StoredSpan,
  TimeSeries,
  WidgetRecord,
} from '../types.js'
import { daysRemainingInMonth, periodStart } from '../utils/time.js'

function jsonString(input: unknown): string {
  if (input === null || input === undefined) return '{}'
  try {
    return JSON.stringify(input)
  } catch {
    return '{}'
  }
}

function parseJsonMap(input: unknown): JsonMap {
  if (!input) return {}

  if (typeof input === 'object' && !Array.isArray(input)) {
    const out: JsonMap = {}
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      out[key] = String(value)
    }
    return out
  }

  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input) as Record<string, unknown>
      const out: JsonMap = {}
      for (const [key, value] of Object.entries(parsed)) {
        out[key] = String(value)
      }
      return out
    } catch {
      return {}
    }
  }

  return {}
}

function parseJsonObject(input: unknown): Record<string, unknown> {
  if (!input) return {}
  if (typeof input === 'object' && !Array.isArray(input)) return input as Record<string, unknown>
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return {}
    }
  }
  return {}
}

function parseJsonArray(input: unknown): unknown[] {
  if (!input) return []
  if (Array.isArray(input)) return input
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function iso(input: unknown): string {
  if (input instanceof Date) return input.toISOString()
  if (typeof input === 'string') {
    const date = new Date(input)
    if (!Number.isNaN(date.getTime())) return date.toISOString()
  }
  return new Date(0).toISOString()
}

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function sanitizeAgg(aggregation: unknown): 'SUM' | 'AVG' | 'MIN' | 'MAX' | 'COUNT' {
  if (aggregation === 'sum') return 'SUM'
  if (aggregation === 'min') return 'MIN'
  if (aggregation === 'max') return 'MAX'
  if (aggregation === 'count') return 'COUNT'
  return 'AVG'
}

function sanitizeAttributeKey(input: string | undefined): string | null {
  if (!input) return null
  if (!/^[A-Za-z0-9_.-]+$/.test(input)) return null
  return input
}

export class TelemetryStore {
  constructor(private readonly db: DuckDBClient) {}

  async insertSpans(spans: StoredSpan[]): Promise<void> {
    if (spans.length === 0) return

    await this.db.transaction(async () => {
      for (const span of spans) {
        await this.db.run(
          `INSERT INTO otel_traces (
            trace_id, span_id, parent_span_id, name, service_name, kind,
            start_time, end_time, duration_ms, status_code,
            attributes, events, links, resource_attributes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            span.traceId,
            span.spanId,
            span.parentSpanId ?? null,
            span.name,
            span.serviceName,
            span.kind ?? null,
            span.startTime,
            span.endTime,
            span.durationMs,
            span.statusCode ?? null,
            jsonString(span.attributes ?? {}),
            jsonString(span.events ?? []),
            jsonString(span.links ?? []),
            jsonString(span.resourceAttributes ?? {}),
          ],
        )
      }
    })
  }

  async insertMetrics(metrics: StoredMetric[]): Promise<void> {
    if (metrics.length === 0) return

    await this.db.transaction(async () => {
      for (const metric of metrics) {
        await this.db.run(
          `INSERT INTO otel_metrics (
            timestamp, metric_name, metric_description, metric_unit, metric_type,
            value, attributes, resource_attributes, service_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            metric.timestamp,
            metric.metricName,
            metric.metricDescription ?? '',
            metric.metricUnit ?? '',
            metric.metricType,
            metric.value,
            jsonString(metric.attributes ?? {}),
            jsonString(metric.resourceAttributes ?? {}),
            metric.serviceName,
          ],
        )
      }
    })
  }

  async insertLogs(logs: StoredLog[]): Promise<void> {
    if (logs.length === 0) return

    await this.db.transaction(async () => {
      for (const log of logs) {
        await this.db.run(
          `INSERT INTO otel_logs (
            timestamp, observed_timestamp, trace_id, span_id,
            severity_text, severity_number, body, service_name,
            attributes, resource_attributes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            log.timestamp,
            log.observedTimestamp,
            log.traceId ?? null,
            log.spanId ?? null,
            log.severityText ?? null,
            log.severityNumber ?? null,
            log.body ?? '',
            log.serviceName,
            jsonString(log.attributes ?? {}),
            jsonString(log.resourceAttributes ?? {}),
          ],
        )
      }
    })
  }

  async queryTraces(params: {
    service?: string
    search?: string
    from?: string
    to?: string
    limit?: number
    offset?: number
  }): Promise<{ traces: Array<Record<string, unknown>>; total: number; hasMore: boolean }> {
    const limit = params.limit && params.limit > 0 ? params.limit : 50
    const offset = params.offset && params.offset >= 0 ? params.offset : 0

    const where: string[] = []
    const args: unknown[] = []

    if (params.service) {
      where.push('service_name = ?')
      args.push(params.service)
    }

    if (params.search) {
      where.push('(name ILIKE ? OR trace_id ILIKE ?)')
      args.push(`%${params.search}%`, `%${params.search}%`)
    }

    if (params.from) {
      where.push('start_time >= ?')
      args.push(params.from)
    }

    if (params.to) {
      where.push('end_time <= ?')
      args.push(params.to)
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

    const countRow = await this.db.get<{ total: number }>(
      `SELECT COUNT(DISTINCT trace_id) AS total FROM otel_traces ${whereSql}`,
      args,
    )
    const total = Number(countRow?.total ?? 0)

    const rows = await this.db.all<{
      trace_id: string
      root_span: string
      service_name: string
      start_time: unknown
      end_time: unknown
      duration_ms: number
      span_count: number
      status: string
    }>(
      `SELECT
        trace_id,
        MIN(name) AS root_span,
        MIN(service_name) AS service_name,
        MIN(start_time) AS start_time,
        MAX(end_time) AS end_time,
        COALESCE(SUM(duration_ms), 0) AS duration_ms,
        COUNT(*) AS span_count,
        COALESCE(MAX(status_code), 'UNSET') AS status
      FROM otel_traces
      ${whereSql}
      GROUP BY trace_id
      ORDER BY start_time DESC
      LIMIT ? OFFSET ?`,
      [...args, limit, offset],
    )

    const traces = rows.map((row) => ({
      traceId: row.trace_id,
      rootSpan: row.root_span,
      serviceName: row.service_name,
      startTime: iso(row.start_time),
      duration: Math.max(0, Math.round(toNumber(row.duration_ms) * 1_000_000)),
      spanCount: Number(row.span_count ?? 0),
      status: row.status || 'UNSET',
    }))

    return {
      traces,
      total,
      hasMore: offset + traces.length < total,
    }
  }

  async queryRecentTraces(limit = 20): Promise<{ traces: Array<Record<string, unknown>>; total: number; hasMore: boolean }> {
    return this.queryTraces({ limit, offset: 0 })
  }

  async getTrace(traceId: string): Promise<Record<string, unknown> | null> {
    const result = await this.queryTraces({ search: traceId, limit: 1, offset: 0 })
    return result.traces.find((trace) => trace.traceId === traceId) ?? null
  }

  async getTraceSpans(traceId: string): Promise<{ spans: Array<Record<string, unknown>> }> {
    const rows = await this.db.all<{
      trace_id: string
      span_id: string
      parent_span_id: string | null
      name: string
      service_name: string
      kind: string | null
      start_time: unknown
      duration_ms: number
      status_code: string | null
      attributes: unknown
      events: unknown
      links: unknown
    }>(
      `SELECT
        trace_id, span_id, parent_span_id, name, service_name, kind,
        start_time, duration_ms, status_code, attributes, events, links
      FROM otel_traces
      WHERE trace_id = ?
      ORDER BY start_time ASC`,
      [traceId],
    )

    const spans = rows.map((row) => ({
      timestamp: iso(row.start_time),
      traceId: row.trace_id,
      spanId: row.span_id,
      parentSpanId: row.parent_span_id ?? undefined,
      spanName: row.name,
      spanKind: row.kind ?? 'UNSPECIFIED',
      serviceName: row.service_name,
      spanAttributes: parseJsonMap(row.attributes),
      duration: Math.max(0, Math.round(toNumber(row.duration_ms) * 1_000_000)),
      statusCode: row.status_code ?? 'UNSET',
      events: parseJsonArray(row.events),
      links: parseJsonArray(row.links),
    }))

    return { spans }
  }
  async queryMetrics(params: {
    name?: string
    metricName?: string
    service?: string
    from?: string
    to?: string
    limit?: number
    offset?: number
  }): Promise<{ metrics: Array<Record<string, unknown>>; total: number; hasMore: boolean }> {
    const limit = params.limit && params.limit > 0 ? params.limit : 100
    const offset = params.offset && params.offset >= 0 ? params.offset : 0

    const metricName = params.name || params.metricName

    const where: string[] = []
    const args: unknown[] = []

    if (metricName) {
      where.push('metric_name = ?')
      args.push(metricName)
    }

    if (params.service) {
      where.push('service_name = ?')
      args.push(params.service)
    }

    if (params.from) {
      where.push('timestamp >= ?')
      args.push(params.from)
    }

    if (params.to) {
      where.push('timestamp <= ?')
      args.push(params.to)
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

    const countRow = await this.db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM otel_metrics ${whereSql}`,
      args,
    )
    const total = Number(countRow?.total ?? 0)

    const rows = await this.db.all<{
      timestamp: unknown
      service_name: string
      metric_name: string
      metric_description: string
      metric_unit: string
      attributes: unknown
      metric_type: string
      value: number
      resource_attributes: unknown
    }>(
      `SELECT
        timestamp, service_name, metric_name, metric_description, metric_unit,
        attributes, metric_type, value, resource_attributes
      FROM otel_metrics
      ${whereSql}
      ORDER BY timestamp DESC
      LIMIT ? OFFSET ?`,
      [...args, limit, offset],
    )

    const metrics = rows.map((row) => ({
      timestamp: iso(row.timestamp),
      serviceName: row.service_name,
      metricName: row.metric_name,
      metricDescription: row.metric_description,
      metricUnit: row.metric_unit,
      attributes: parseJsonMap(row.attributes),
      metricType: row.metric_type,
      value: toNumber(row.value),
      resourceAttributes: parseJsonMap(row.resource_attributes),
    }))

    return {
      metrics,
      total,
      hasMore: offset + metrics.length < total,
    }
  }

  async listMetricNames(service?: string): Promise<string[]> {
    const where = service ? 'WHERE service_name = ?' : ''
    const args = service ? [service] : []
    const rows = await this.db.all<{ metric_name: string }>(
      `SELECT DISTINCT metric_name FROM otel_metrics ${where} ORDER BY metric_name`,
      args,
    )
    return rows.map((row) => row.metric_name)
  }

  async listBreakdownValues(metricName: string, attribute: string, service?: string): Promise<string[]> {
    const safeAttribute = sanitizeAttributeKey(attribute)
    if (!safeAttribute) return []

    const where: string[] = ['metric_name = ?']
    const args: unknown[] = [metricName]

    if (service) {
      where.push('service_name = ?')
      args.push(service)
    }

    const attrExpr = `json_extract_string(attributes, '$.${safeAttribute}')`

    const rows = await this.db.all<{ value: string }>(
      `SELECT DISTINCT ${attrExpr} AS value
       FROM otel_metrics
       WHERE ${where.join(' AND ')}
       AND ${attrExpr} IS NOT NULL
       ORDER BY value`,
      args,
    )

    return rows.map((row) => row.value)
  }

  async queryMetricSeries(params: {
    name: string
    service?: string
    from?: string
    to?: string
    interval?: number
    aggregate?: boolean
    attributeKey?: string
    attributeValue?: string
    aggregation?: string
  }): Promise<TimeSeries[]> {
    const intervalSeconds = Number.isFinite(params.interval) && (params.interval ?? 0) > 0
      ? Math.min(Math.max(Math.floor(params.interval ?? 300), 1), 86400)
      : 300

    const agg = sanitizeAgg(params.aggregation ?? (params.aggregate ? 'sum' : 'avg'))

    const where: string[] = ['metric_name = ?']
    const args: unknown[] = [params.name]

    if (params.service) {
      where.push('service_name = ?')
      args.push(params.service)
    }

    if (params.from) {
      where.push('timestamp >= ?')
      args.push(params.from)
    }

    if (params.to) {
      where.push('timestamp <= ?')
      args.push(params.to)
    }

    const safeAttribute = sanitizeAttributeKey(params.attributeKey)
    if (safeAttribute && params.attributeValue) {
      where.push(`json_extract_string(attributes, '$.${safeAttribute}') = ?`)
      args.push(params.attributeValue)
    }

    const labelExpr = safeAttribute && !params.attributeValue
      ? `COALESCE(json_extract_string(attributes, '$.${safeAttribute}'), 'unknown')`
      : `'${params.name.replace(/'/g, "''")}'`

    const rows = await this.db.all<{
      bucket: unknown
      label: string
      value: number
    }>(
      `SELECT
        time_bucket(INTERVAL '${intervalSeconds} seconds', timestamp) AS bucket,
        ${labelExpr} AS label,
        ${agg}(value) AS value
      FROM otel_metrics
      WHERE ${where.join(' AND ')}
      GROUP BY bucket, label
      ORDER BY bucket ASC, label ASC`,
      args,
    )

    const seriesMap = new Map<string, TimeSeries>()

    for (const row of rows) {
      const label = row.label || params.name
      const key = label
      const current = seriesMap.get(key) ?? {
        name: label,
        labels: label === params.name ? undefined : { [safeAttribute ?? 'series']: label },
        datapoints: [],
      }

      const pointTime = new Date(iso(row.bucket)).getTime()
      current.datapoints.push([pointTime, toNumber(row.value)])
      seriesMap.set(key, current)
    }

    return [...seriesMap.values()]
  }

  async queryBatchMetricSeries(params: {
    from?: string
    to?: string
    interval?: number
    queries: MetricQuery[]
  }): Promise<{ results: Array<Record<string, unknown>> }> {
    const results: Array<Record<string, unknown>> = []

    for (const query of params.queries ?? []) {
      try {
        const series = await this.queryMetricSeries({
          name: query.name,
          service: query.service,
          from: params.from,
          to: params.to,
          interval: query.interval ?? params.interval,
          aggregate: query.aggregate,
          attributeKey: query.attributeKey,
          attributeValue: query.attributeValue,
          aggregation: query.aggregation,
        })

        results.push({
          id: query.id ?? query.name,
          success: true,
          series,
        })
      } catch (error) {
        results.push({
          id: query.id ?? query.name,
          success: false,
          error: error instanceof Error ? error.message : 'unknown error',
          series: [],
        })
      }
    }

    return { results }
  }

  async queryLogs(params: {
    service?: string
    severity?: string
    traceId?: string
    search?: string
    from?: string
    to?: string
    limit?: number
    offset?: number
  }): Promise<{ logs: Array<Record<string, unknown>>; total: number; hasMore: boolean }> {
    const limit = params.limit && params.limit > 0 ? params.limit : 100
    const offset = params.offset && params.offset >= 0 ? params.offset : 0

    const where: string[] = []
    const args: unknown[] = []

    if (params.service) {
      where.push('service_name = ?')
      args.push(params.service)
    }

    if (params.severity) {
      where.push('severity_text = ?')
      args.push(params.severity)
    }

    if (params.traceId) {
      where.push('trace_id = ?')
      args.push(params.traceId)
    }

    if (params.search) {
      where.push('body ILIKE ?')
      args.push(`%${params.search}%`)
    }

    if (params.from) {
      where.push('timestamp >= ?')
      args.push(params.from)
    }

    if (params.to) {
      where.push('timestamp <= ?')
      args.push(params.to)
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

    const countRow = await this.db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM otel_logs ${whereSql}`,
      args,
    )
    const total = Number(countRow?.total ?? 0)

    const rows = await this.db.all<{
      timestamp: unknown
      trace_id: string | null
      span_id: string | null
      severity_text: string | null
      severity_number: number | null
      service_name: string
      body: string | null
      attributes: unknown
      resource_attributes: unknown
    }>(
      `SELECT
        timestamp, trace_id, span_id, severity_text, severity_number,
        service_name, body, attributes, resource_attributes
      FROM otel_logs
      ${whereSql}
      ORDER BY timestamp DESC
      LIMIT ? OFFSET ?`,
      [...args, limit, offset],
    )

    const logs = rows.map((row) => {
      const attrs = parseJsonMap(row.attributes)
      return {
        timestamp: iso(row.timestamp),
        traceId: row.trace_id ?? undefined,
        spanId: row.span_id ?? undefined,
        severityText: row.severity_text ?? undefined,
        severityNumber: row.severity_number ?? undefined,
        serviceName: row.service_name,
        body: row.body ?? '',
        scopeName: attrs['scope.name'] ?? undefined,
        logAttributes: attrs,
        resourceAttributes: parseJsonMap(row.resource_attributes),
      }
    })

    return {
      logs,
      total,
      hasMore: offset + logs.length < total,
    }
  }

  async getLogLevels(from?: string, to?: string): Promise<Record<string, number>> {
    const where: string[] = []
    const args: unknown[] = []

    if (from) {
      where.push('timestamp >= ?')
      args.push(from)
    }

    if (to) {
      where.push('timestamp <= ?')
      args.push(to)
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

    const rows = await this.db.all<{ severity_text: string; count: number }>(
      `SELECT COALESCE(severity_text, 'UNSET') AS severity_text, COUNT(*) AS count
       FROM otel_logs
       ${whereSql}
       GROUP BY severity_text`,
      args,
    )

    const result: Record<string, number> = {}
    for (const row of rows) {
      result[row.severity_text] = Number(row.count)
    }
    return result
  }

  async querySessions(params: {
    service?: string
    from?: string
    to?: string
    limit?: number
    offset?: number
  }): Promise<{ sessions: Array<Record<string, unknown>>; total: number; hasMore: boolean }> {
    const limit = params.limit && params.limit > 0 ? params.limit : 50
    const offset = params.offset && params.offset >= 0 ? params.offset : 0

    const where: string[] = ["trace_id IS NOT NULL", "trace_id != ''"]
    const args: unknown[] = []

    if (params.service) {
      where.push('service_name = ?')
      args.push(params.service)
    }

    if (params.from) {
      where.push('timestamp >= ?')
      args.push(params.from)
    }

    if (params.to) {
      where.push('timestamp <= ?')
      args.push(params.to)
    }

    const whereSql = `WHERE ${where.join(' AND ')}`

    const totalRow = await this.db.get<{ total: number }>(
      `SELECT COUNT(DISTINCT trace_id) AS total FROM otel_logs ${whereSql}`,
      args,
    )
    const total = Number(totalRow?.total ?? 0)

    const rows = await this.db.all<{
      session_id: string
      service_name: string
      start_time: unknown
      last_time: unknown
      message_count: number
      model: string
    }>(
      `SELECT
        trace_id AS session_id,
        MIN(service_name) AS service_name,
        MIN(timestamp) AS start_time,
        MAX(timestamp) AS last_time,
        COUNT(*) AS message_count,
        COALESCE(MIN(json_extract_string(attributes, '$.model')), '') AS model
      FROM otel_logs
      ${whereSql}
      GROUP BY trace_id
      ORDER BY start_time DESC
      LIMIT ? OFFSET ?`,
      [...args, limit, offset],
    )

    const sessions = rows.map((row) => ({
      sessionId: row.session_id,
      serviceName: row.service_name,
      startTime: iso(row.start_time),
      lastTime: iso(row.last_time),
      messageCount: Number(row.message_count),
      model: row.model || undefined,
    }))

    return {
      sessions,
      total,
      hasMore: offset + sessions.length < total,
    }
  }

  async getSessionTranscript(sessionId: string): Promise<Record<string, unknown> | null> {
    const rows = await this.db.all<{
      timestamp: unknown
      severity_text: string | null
      body: string | null
      attributes: unknown
      service_name: string
    }>(
      `SELECT timestamp, severity_text, body, attributes, service_name
       FROM otel_logs
       WHERE trace_id = ?
       ORDER BY timestamp ASC`,
      [sessionId],
    )

    if (rows.length === 0) return null

    const messages = rows.map((row, index) => {
      const attrs = parseJsonMap(row.attributes)
      const role =
        attrs.role ??
        (row.severity_text?.toUpperCase() === 'INFO'
          ? 'assistant'
          : row.severity_text?.toUpperCase() === 'ERROR'
            ? 'system'
            : 'user')

      const toNumberOrUndefined = (value?: string): number | undefined => {
        if (!value) return undefined
        const parsed = Number(value)
        return Number.isFinite(parsed) ? parsed : undefined
      }

      const successValue = attrs.success
      const success =
        successValue === undefined
          ? undefined
          : successValue === 'true' || successValue === '1'

      return {
        timestamp: iso(row.timestamp),
        role,
        content: row.body ?? '',
        index,
        model: attrs.model ?? attrs['llm.model'] ?? undefined,
        toolName: attrs.tool_name ?? attrs['tool.name'] ?? undefined,
        toolInput: attrs.tool_input ?? attrs['tool.input'] ?? undefined,
        toolOutput: attrs.tool_output ?? attrs['tool.output'] ?? undefined,
        inputTokens: toNumberOrUndefined(attrs.input_tokens ?? attrs['gen_ai.usage.input_tokens']),
        outputTokens: toNumberOrUndefined(attrs.output_tokens ?? attrs['gen_ai.usage.output_tokens']),
        cacheRead: toNumberOrUndefined(attrs.cache_read ?? attrs['llm.cache_read_tokens']),
        cacheWrite: toNumberOrUndefined(attrs.cache_write ?? attrs['llm.cache_creation_tokens']),
        costUsd: toNumberOrUndefined(attrs.cost_usd ?? attrs['gen_ai.usage.cost']),
        durationMs: toNumberOrUndefined(attrs.duration_ms),
        success,
        outputSize: toNumberOrUndefined(attrs.output_size),
      }
    })

    return {
      sessionId,
      serviceName: rows[0].service_name,
      startTime: iso(rows[0].timestamp),
      lastTime: iso(rows[rows.length - 1].timestamp),
      messages,
    }
  }

  async listServices(): Promise<string[]> {
    const rows = await this.db.all<{ service_name: string }>(
      `SELECT DISTINCT service_name FROM (
        SELECT service_name FROM otel_traces
        UNION ALL
        SELECT service_name FROM otel_logs
        UNION ALL
        SELECT service_name FROM otel_metrics
      ) services
      WHERE service_name IS NOT NULL AND service_name != ''
      ORDER BY service_name`,
    )

    return rows.map((row) => row.service_name)
  }

  async getStats(): Promise<Record<string, unknown>> {
    const [traceCountRow, spanCountRow, logCountRow, metricCountRow, errorCountRow] = await Promise.all([
      this.db.get<{ count: number }>('SELECT COUNT(DISTINCT trace_id) AS count FROM otel_traces'),
      this.db.get<{ count: number }>('SELECT COUNT(*) AS count FROM otel_traces'),
      this.db.get<{ count: number }>('SELECT COUNT(*) AS count FROM otel_logs'),
      this.db.get<{ count: number }>('SELECT COUNT(*) AS count FROM otel_metrics'),
      this.db.get<{ count: number }>(
        `SELECT COUNT(*) AS count FROM otel_logs
         WHERE UPPER(COALESCE(severity_text, '')) IN ('ERROR', 'FATAL', 'CRITICAL')`,
      ),
    ])

    const services = await this.listServices()
    const logCount = Number(logCountRow?.count ?? 0)
    const errorCount = Number(errorCountRow?.count ?? 0)

    return {
      traceCount: Number(traceCountRow?.count ?? 0),
      spanCount: Number(spanCountRow?.count ?? 0),
      logCount,
      metricCount: Number(metricCountRow?.count ?? 0),
      serviceCount: services.length,
      services,
      errorRate: logCount > 0 ? (errorCount / logCount) * 100 : 0,
    }
  }

  async getForecast(): Promise<Record<string, unknown>> {
    const rows = await this.db.all<{ day: unknown; total: number }>(
      `SELECT
        DATE_TRUNC('day', timestamp) AS day,
        SUM(value) AS total
      FROM otel_metrics
      WHERE LOWER(metric_name) LIKE '%cost%'
        AND timestamp >= DATE_TRUNC('month', current_timestamp)
      GROUP BY day
      ORDER BY day ASC`,
    )

    const currentSpend = rows.reduce((sum, row) => sum + toNumber(row.total), 0)
    const today = new Date()
    const elapsedDays = Math.max(1, today.getUTCDate())
    const dailyAverage = currentSpend / elapsedDays
    const daysRemaining = daysRemainingInMonth()
    const projectedTotal = currentSpend + dailyAverage * daysRemaining

    const confidenceLow = Math.max(0, projectedTotal * 0.85)
    const confidenceHigh = projectedTotal * 1.15

    return {
      dailyAverage,
      projectedTotal,
      confidenceLow,
      confidenceHigh,
      daysRemaining,
      currentSpend,
    }
  }

  async getModelComparison(params: { from?: string; to?: string }): Promise<Array<Record<string, unknown>>> {
    const where: string[] = []
    const args: unknown[] = []

    if (params.from) {
      where.push('timestamp >= ?')
      args.push(params.from)
    }

    if (params.to) {
      where.push('timestamp <= ?')
      args.push(params.to)
    }

    const whereSql = where.length > 0 ? `AND ${where.join(' AND ')}` : ''

    const metricRows = await this.db.all<{
      service_name: string
      model: string
      total_cost: number
      input_tokens: number
      output_tokens: number
      total_tokens: number
      request_count: number
    }>(
      `SELECT
        COALESCE(service_name, 'unknown') AS service_name,
        COALESCE(json_extract_string(attributes, '$.model'), 'unknown') AS model,
        SUM(CASE WHEN LOWER(metric_name) LIKE '%cost%' THEN value ELSE 0 END) AS total_cost,
        SUM(CASE WHEN LOWER(metric_name) LIKE '%input%' AND LOWER(metric_name) LIKE '%token%' THEN value ELSE 0 END) AS input_tokens,
        SUM(CASE WHEN LOWER(metric_name) LIKE '%output%' AND LOWER(metric_name) LIKE '%token%' THEN value ELSE 0 END) AS output_tokens,
        SUM(CASE WHEN LOWER(metric_name) LIKE '%token%' THEN value ELSE 0 END) AS total_tokens,
        SUM(CASE WHEN LOWER(metric_name) LIKE '%cost%' THEN 1 ELSE 0 END) AS request_count
      FROM otel_metrics
      WHERE 1=1 ${whereSql}
      GROUP BY service_name, model
      ORDER BY total_cost DESC`,
      args,
    )

    const latencyRows = await this.db.all<{ service_name: string; avg_latency: number }>(
      `SELECT service_name, AVG(duration_ms) AS avg_latency
       FROM otel_traces
       WHERE 1=1
       ${params.from ? 'AND start_time >= ?' : ''}
       ${params.to ? 'AND end_time <= ?' : ''}
       GROUP BY service_name`,
      [params.from, params.to].filter(Boolean),
    )

    const errorRows = await this.db.all<{ service_name: string; errors: number; total: number }>(
      `SELECT
        service_name,
        SUM(CASE WHEN UPPER(COALESCE(severity_text, '')) IN ('ERROR', 'FATAL', 'CRITICAL') THEN 1 ELSE 0 END) AS errors,
        COUNT(*) AS total
      FROM otel_logs
      WHERE 1=1
      ${params.from ? 'AND timestamp >= ?' : ''}
      ${params.to ? 'AND timestamp <= ?' : ''}
      GROUP BY service_name`,
      [params.from, params.to].filter(Boolean),
    )

    const latencyByService = new Map<string, number>()
    for (const row of latencyRows) {
      latencyByService.set(row.service_name, toNumber(row.avg_latency))
    }

    const errorRateByService = new Map<string, number>()
    for (const row of errorRows) {
      const total = toNumber(row.total)
      const errors = toNumber(row.errors)
      errorRateByService.set(row.service_name, total > 0 ? (errors / total) * 100 : 0)
    }

    return metricRows.map((row) => ({
      model: row.model,
      serviceName: row.service_name,
      totalTokens: Math.round(toNumber(row.total_tokens)),
      inputTokens: Math.round(toNumber(row.input_tokens)),
      outputTokens: Math.round(toNumber(row.output_tokens)),
      totalCost: Number(toNumber(row.total_cost).toFixed(6)),
      avgLatencyMs: Number((latencyByService.get(row.service_name) ?? 0).toFixed(2)),
      requestCount: Math.round(toNumber(row.request_count)),
      errorRate: Number((errorRateByService.get(row.service_name) ?? 0).toFixed(2)),
    }))
  }

  async listBudgets(): Promise<BudgetRecord[]> {
    const rows = await this.db.all<{
      id: string
      service: string
      period: string
      limit_usd: number
      alert_at_pct: number
      created_at: unknown
      updated_at: unknown
    }>(
      `SELECT id, service, period, limit_usd, alert_at_pct, created_at, updated_at
       FROM budgets
       ORDER BY created_at DESC`,
    )

    return rows.map((row) => ({
      id: row.id,
      service: row.service,
      period: (row.period as BudgetRecord['period']) || 'monthly',
      limitUsd: toNumber(row.limit_usd),
      alertAtPct: toNumber(row.alert_at_pct),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    }))
  }

  async createBudget(input: {
    service: string
    period: string
    limitUsd: number
    alertAtPct: number
  }): Promise<BudgetRecord> {
    const id = randomUUID()
    const now = new Date().toISOString()
    const period = input.period === 'daily' || input.period === 'weekly' || input.period === 'monthly'
      ? input.period
      : 'monthly'

    const record: BudgetRecord = {
      id,
      service: input.service || 'all',
      period,
      limitUsd: Math.max(0, Number(input.limitUsd ?? 0)),
      alertAtPct: Math.min(100, Math.max(1, Number(input.alertAtPct ?? 80))),
      createdAt: now,
      updatedAt: now,
    }

    await this.db.run(
      `INSERT INTO budgets (id, service, period, limit_usd, alert_at_pct, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [record.id, record.service, record.period, record.limitUsd, record.alertAtPct, record.createdAt, record.updatedAt],
    )

    return record
  }

  async deleteBudget(id: string): Promise<void> {
    await this.db.run('DELETE FROM budgets WHERE id = ?', [id])
  }

  async currentSpendForBudget(budget: BudgetRecord): Promise<number> {
    const start = periodStart(budget.period)
    const where: string[] = ["LOWER(metric_name) LIKE '%cost%'", 'timestamp >= ?']
    const args: unknown[] = [start.toISOString()]

    if (budget.service && budget.service !== 'all') {
      where.push('service_name = ?')
      args.push(budget.service)
    }

    const row = await this.db.get<{ spend: number }>(
      `SELECT COALESCE(SUM(value), 0) AS spend
       FROM otel_metrics
       WHERE ${where.join(' AND ')}`,
      args,
    )

    return toNumber(row?.spend)
  }

  async checkBudgetAlerts(): Promise<Array<Record<string, unknown>>> {
    const budgets = await this.listBudgets()
    const alerts: Array<Record<string, unknown>> = []

    for (const budget of budgets) {
      const currentSpend = await this.currentSpendForBudget(budget)
      const percentUsed = budget.limitUsd > 0 ? (currentSpend / budget.limitUsd) * 100 : 0

      if (percentUsed >= budget.alertAtPct) {
        alerts.push({
          budgetId: budget.id,
          service: budget.service,
          period: budget.period,
          limitUsd: budget.limitUsd,
          currentSpend,
          percentUsed,
          message: `${budget.service} ${budget.period} budget is at ${percentUsed.toFixed(1)}%`,
        })
      }
    }

    return alerts
  }

  async listDashboards(): Promise<DashboardRecord[]> {
    const rows = await this.db.all<{
      id: string
      name: string
      description: string | null
      is_default: boolean
      created_at: unknown
      updated_at: unknown
    }>(
      `SELECT id, name, description, is_default, created_at, updated_at
       FROM dashboards
       ORDER BY created_at DESC`,
    )

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description ?? undefined,
      isDefault: Boolean(row.is_default),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    }))
  }

  async getDashboard(id: string): Promise<(DashboardRecord & { widgets: WidgetRecord[] }) | null> {
    const row = await this.db.get<{
      id: string
      name: string
      description: string | null
      is_default: boolean
      created_at: unknown
      updated_at: unknown
    }>(
      `SELECT id, name, description, is_default, created_at, updated_at
       FROM dashboards
       WHERE id = ?`,
      [id],
    )

    if (!row) return null

    const widgets = await this.listWidgets(id)

    return {
      id: row.id,
      name: row.name,
      description: row.description ?? undefined,
      isDefault: Boolean(row.is_default),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
      widgets,
    }
  }

  async getDefaultDashboard(): Promise<DashboardRecord & { widgets: WidgetRecord[] }> {
    const row = await this.db.get<{ id: string }>(
      `SELECT id FROM dashboards WHERE is_default = true ORDER BY updated_at DESC LIMIT 1`,
    )

    if (row?.id) {
      const dashboard = await this.getDashboard(row.id)
      if (dashboard) return dashboard
    }

    const existing = await this.db.get<{ id: string }>(
      `SELECT id FROM dashboards ORDER BY created_at ASC LIMIT 1`,
    )

    if (existing?.id) {
      await this.setDefaultDashboard(existing.id)
      const dashboard = await this.getDashboard(existing.id)
      if (dashboard) return dashboard
    }

    const created = await this.createDashboard({
      name: 'Overview',
      description: 'Default dashboard',
      isDefault: true,
    })

    const dashboard = await this.getDashboard(created.id)
    if (!dashboard) throw new Error('failed to create default dashboard')
    return dashboard
  }

  async createDashboard(input: {
    name: string
    description?: string
    isDefault?: boolean
  }): Promise<DashboardRecord> {
    const id = randomUUID()
    const now = new Date().toISOString()

    if (input.isDefault) {
      await this.db.run('UPDATE dashboards SET is_default = false')
    }

    await this.db.run(
      `INSERT INTO dashboards (id, name, description, is_default, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, input.name, input.description ?? null, input.isDefault === true, now, now],
    )

    return {
      id,
      name: input.name,
      description: input.description,
      isDefault: input.isDefault === true,
      createdAt: now,
      updatedAt: now,
    }
  }

  async updateDashboard(id: string, input: { name?: string; description?: string }): Promise<DashboardRecord | null> {
    const existing = await this.getDashboard(id)
    if (!existing) return null

    const name = input.name ?? existing.name
    const description = input.description ?? existing.description
    const updatedAt = new Date().toISOString()

    await this.db.run(
      `UPDATE dashboards SET name = ?, description = ?, updated_at = ? WHERE id = ?`,
      [name, description ?? null, updatedAt, id],
    )

    return {
      id,
      name,
      description,
      isDefault: existing.isDefault,
      createdAt: existing.createdAt,
      updatedAt,
    }
  }

  async deleteDashboard(id: string): Promise<void> {
    await this.db.transaction(async () => {
      await this.db.run('DELETE FROM dashboard_widgets WHERE dashboard_id = ?', [id])
      await this.db.run('DELETE FROM dashboards WHERE id = ?', [id])
    })

    const defaultExists = await this.db.get<{ count: number }>('SELECT COUNT(*) AS count FROM dashboards WHERE is_default = true')
    if (Number(defaultExists?.count ?? 0) === 0) {
      const fallback = await this.db.get<{ id: string }>('SELECT id FROM dashboards ORDER BY created_at ASC LIMIT 1')
      if (fallback?.id) {
        await this.setDefaultDashboard(fallback.id)
      }
    }
  }

  async setDefaultDashboard(id: string): Promise<void> {
    await this.db.transaction(async () => {
      await this.db.run('UPDATE dashboards SET is_default = false')
      await this.db.run('UPDATE dashboards SET is_default = true, updated_at = ? WHERE id = ?', [new Date().toISOString(), id])
    })
  }

  async listWidgets(dashboardId: string): Promise<WidgetRecord[]> {
    const rows = await this.db.all<{
      id: string
      dashboard_id: string
      widget_type: string
      title: string
      grid_column: number
      grid_row: number
      col_span: number
      row_span: number
      config: unknown
      created_at: unknown
      updated_at: unknown
    }>(
      `SELECT
        id, dashboard_id, widget_type, title,
        grid_column, grid_row, col_span, row_span, config,
        created_at, updated_at
       FROM dashboard_widgets
       WHERE dashboard_id = ?
       ORDER BY grid_row ASC, grid_column ASC`,
      [dashboardId],
    )

    return rows.map((row) => ({
      id: row.id,
      dashboardId: row.dashboard_id,
      widgetType: row.widget_type,
      title: row.title,
      gridColumn: Number(row.grid_column),
      gridRow: Number(row.grid_row),
      colSpan: Number(row.col_span),
      rowSpan: Number(row.row_span),
      config: parseJsonObject(row.config),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    }))
  }

  async createWidget(
    dashboardId: string,
    input: {
      widgetType: string
      title: string
      gridColumn: number
      gridRow: number
      colSpan?: number
      rowSpan?: number
      config?: Record<string, unknown>
    },
  ): Promise<WidgetRecord> {
    const id = randomUUID()
    const now = new Date().toISOString()

    const widget: WidgetRecord = {
      id,
      dashboardId,
      widgetType: input.widgetType,
      title: input.title,
      gridColumn: Number(input.gridColumn),
      gridRow: Number(input.gridRow),
      colSpan: Number(input.colSpan ?? 1),
      rowSpan: Number(input.rowSpan ?? 1),
      config: input.config ?? {},
      createdAt: now,
      updatedAt: now,
    }

    await this.db.run(
      `INSERT INTO dashboard_widgets (
        id, dashboard_id, widget_type, title,
        grid_column, grid_row, col_span, row_span,
        config, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        widget.id,
        widget.dashboardId,
        widget.widgetType,
        widget.title,
        widget.gridColumn,
        widget.gridRow,
        widget.colSpan,
        widget.rowSpan,
        jsonString(widget.config ?? {}),
        widget.createdAt,
        widget.updatedAt,
      ],
    )

    return widget
  }

  async updateWidget(
    dashboardId: string,
    widgetId: string,
    input: Partial<{
      widgetType: string
      title: string
      gridColumn: number
      gridRow: number
      colSpan: number
      rowSpan: number
      config: Record<string, unknown>
    }>,
  ): Promise<WidgetRecord | null> {
    const existingRows = await this.listWidgets(dashboardId)
    const existing = existingRows.find((widget) => widget.id === widgetId)
    if (!existing) return null

    const updated: WidgetRecord = {
      ...existing,
      widgetType: input.widgetType ?? existing.widgetType,
      title: input.title ?? existing.title,
      gridColumn: input.gridColumn ?? existing.gridColumn,
      gridRow: input.gridRow ?? existing.gridRow,
      colSpan: input.colSpan ?? existing.colSpan,
      rowSpan: input.rowSpan ?? existing.rowSpan,
      config: input.config ?? existing.config,
      updatedAt: new Date().toISOString(),
    }

    await this.db.run(
      `UPDATE dashboard_widgets
       SET widget_type = ?, title = ?, grid_column = ?, grid_row = ?,
           col_span = ?, row_span = ?, config = ?, updated_at = ?
       WHERE id = ? AND dashboard_id = ?`,
      [
        updated.widgetType,
        updated.title,
        updated.gridColumn,
        updated.gridRow,
        updated.colSpan,
        updated.rowSpan,
        jsonString(updated.config ?? {}),
        updated.updatedAt,
        widgetId,
        dashboardId,
      ],
    )

    return updated
  }

  async deleteWidget(dashboardId: string, widgetId: string): Promise<void> {
    await this.db.run('DELETE FROM dashboard_widgets WHERE id = ? AND dashboard_id = ?', [widgetId, dashboardId])
  }

  async updateWidgetPositions(
    dashboardId: string,
    positions: Array<{ id: string; gridColumn: number; gridRow: number; colSpan: number; rowSpan: number }>,
  ): Promise<void> {
    await this.db.transaction(async () => {
      for (const position of positions) {
        await this.db.run(
          `UPDATE dashboard_widgets
           SET grid_column = ?, grid_row = ?, col_span = ?, row_span = ?, updated_at = ?
           WHERE id = ? AND dashboard_id = ?`,
          [
            position.gridColumn,
            position.gridRow,
            position.colSpan,
            position.rowSpan,
            new Date().toISOString(),
            position.id,
            dashboardId,
          ],
        )
      }
    })
  }

  async exportRows(type: 'traces' | 'logs' | 'metrics'): Promise<Array<Record<string, unknown>>> {
    if (type === 'traces') {
      return this.db.all(
        `SELECT trace_id, name, service_name, start_time, end_time, duration_ms, status_code
         FROM otel_traces
         ORDER BY start_time DESC
         LIMIT 100000`,
      )
    }

    if (type === 'logs') {
      return this.db.all(
        `SELECT timestamp, severity_text, body, service_name, trace_id
         FROM otel_logs
         ORDER BY timestamp DESC
         LIMIT 100000`,
      )
    }

    return this.db.all(
      `SELECT timestamp, metric_name, metric_type, value, service_name
       FROM otel_metrics
      ORDER BY timestamp DESC
      LIMIT 100000`,
    )
  }

  async deleteTraces(start?: string, end?: string): Promise<number> {
    return this.deleteFromTable('otel_traces', 'start_time', start, end)
  }

  async deleteLogs(start?: string, end?: string): Promise<number> {
    return this.deleteFromTable('otel_logs', 'timestamp', start, end)
  }

  async deleteMetrics(start?: string, end?: string): Promise<number> {
    return this.deleteFromTable('otel_metrics', 'timestamp', start, end)
  }

  async deleteAll(start?: string, end?: string): Promise<number> {
    const [traces, logs, metrics] = await Promise.all([
      this.deleteTraces(start, end),
      this.deleteLogs(start, end),
      this.deleteMetrics(start, end),
    ])
    return traces + logs + metrics
  }

  private async deleteFromTable(table: string, timeColumn: string, start?: string, end?: string): Promise<number> {
    const where: string[] = []
    const args: unknown[] = []

    if (start) {
      where.push(`${timeColumn} >= ?`)
      args.push(start)
    }

    if (end) {
      where.push(`${timeColumn} <= ?`)
      args.push(end)
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
    const countRow = await this.db.get<{ count: number }>(
      `SELECT COUNT(*) AS count FROM ${table} ${whereSql}`,
      args,
    )
    const total = Number(countRow?.count ?? 0)

    await this.db.run(`DELETE FROM ${table} ${whereSql}`, args)
    return total
  }
}
