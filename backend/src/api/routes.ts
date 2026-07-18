import { Router, type Request, type Response } from 'express'
import type { Logger } from '../logger.js'
import { TelemetryStore } from '../services/store.js'
import { WebSocketHub } from '../ws/hub.js'

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.length > 0) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function csvEscape(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value)
  if (raw.includes(',') || raw.includes('"') || raw.includes('\n')) {
    return `"${raw.replaceAll('"', '""')}"`
  }
  return raw
}

function rowsToCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return ''
  const headers = Object.keys(rows[0])
  const lines = [headers.join(',')]

  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header])).join(','))
  }

  return `${lines.join('\n')}\n`
}

function handleError(logger: Logger, res: Response, error: unknown, message: string): void {
  logger.error(message, { error: error instanceof Error ? error.message : String(error) })
  res.status(500).json({ error: message })
}

export function createApiRouter(store: TelemetryStore, hub: WebSocketHub, logger: Logger): Router {
  const router = Router()

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  router.get('/traces', async (req, res) => {
    try {
      const result = await store.queryTraces({
        service: asString(req.query.service),
        search: asString(req.query.search),
        from: asString(req.query.from),
        to: asString(req.query.to),
        limit: asNumber(req.query.limit),
        offset: asNumber(req.query.offset),
      })
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to query traces')
    }
  })

  router.get('/traces/recent', async (req, res) => {
    try {
      const limit = asNumber(req.query.limit) ?? 20
      const result = await store.queryRecentTraces(limit)
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to query recent traces')
    }
  })

  router.get('/traces/:traceId', async (req, res) => {
    try {
      const result = await store.getTraceSpans(req.params.traceId)
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to get trace')
    }
  })

  router.get('/traces/:traceId/spans', async (req, res) => {
    try {
      const result = await store.getTraceSpans(req.params.traceId)
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to get trace spans')
    }
  })

  router.get('/metrics', async (req, res) => {
    try {
      const result = await store.queryMetrics({
        name: asString(req.query.name),
        metricName: asString(req.query.metricName),
        service: asString(req.query.service),
        from: asString(req.query.from),
        to: asString(req.query.to),
        limit: asNumber(req.query.limit),
        offset: asNumber(req.query.offset),
      })
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to query metrics')
    }
  })

  router.get('/metrics/names', async (req, res) => {
    try {
      const names = await store.listMetricNames(asString(req.query.service))
      res.json({ names })
    } catch (error) {
      handleError(logger, res, error, 'failed to list metric names')
    }
  })

  router.get('/metrics/breakdown-values', async (req, res) => {
    try {
      const name = asString(req.query.name)
      const attribute = asString(req.query.attribute)

      if (!name || !attribute) {
        res.status(400).json({ error: 'name and attribute are required' })
        return
      }

      const values = await store.listBreakdownValues(name, attribute, asString(req.query.service))
      res.json({ values })
    } catch (error) {
      handleError(logger, res, error, 'failed to list breakdown values')
    }
  })

  router.get('/metrics/series', async (req, res) => {
    try {
      const name = asString(req.query.name)
      if (!name) {
        res.status(400).json({ error: 'name is required' })
        return
      }

      const series = await store.queryMetricSeries({
        name,
        service: asString(req.query.service),
        from: asString(req.query.from),
        to: asString(req.query.to),
        interval: asNumber(req.query.interval),
        aggregate: asString(req.query.aggregate) === 'true',
      })

      res.json({ series })
    } catch (error) {
      handleError(logger, res, error, 'failed to query metric series')
    }
  })

  router.post('/metrics/batch-series', async (req, res) => {
    try {
      const body = req.body as {
        from?: string
        to?: string
        interval?: number
        queries?: Array<{ id?: string; name: string; service?: string; aggregate?: boolean; interval?: number }>
      }

      if (!Array.isArray(body?.queries)) {
        res.status(400).json({ error: 'queries array is required' })
        return
      }

      const result = await store.queryBatchMetricSeries({
        from: body.from,
        to: body.to,
        interval: body.interval,
        queries: body.queries,
      })

      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to query batch metric series')
    }
  })

  router.get('/logs', async (req, res) => {
    try {
      const result = await store.queryLogs({
        service: asString(req.query.service),
        severity: asString(req.query.severity),
        traceId: asString(req.query.traceId),
        search: asString(req.query.search),
        from: asString(req.query.from),
        to: asString(req.query.to),
        limit: asNumber(req.query.limit),
        offset: asNumber(req.query.offset),
      })
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to query logs')
    }
  })

  router.get('/logs/levels', async (req, res) => {
    try {
      const result = await store.getLogLevels(asString(req.query.from), asString(req.query.to))
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to list log levels')
    }
  })

  router.get('/sessions', async (req, res) => {
    try {
      const result = await store.querySessions({
        service: asString(req.query.service),
        from: asString(req.query.from),
        to: asString(req.query.to),
        limit: asNumber(req.query.limit),
        offset: asNumber(req.query.offset),
      })
      res.json(result)
    } catch (error) {
      handleError(logger, res, error, 'failed to query sessions')
    }
  })

  router.get('/sessions/:sessionId/transcript', async (req, res) => {
    try {
      const transcript = await store.getSessionTranscript(req.params.sessionId)
      if (!transcript) {
        res.status(404).json({ error: 'session not found' })
        return
      }
      res.json(transcript)
    } catch (error) {
      handleError(logger, res, error, 'failed to get transcript')
    }
  })

  router.get('/services', async (_req, res) => {
    try {
      const services = await store.listServices()
      res.json({ services })
    } catch (error) {
      handleError(logger, res, error, 'failed to list services')
    }
  })

  router.get('/stats', async (_req, res) => {
    try {
      const stats = await store.getStats()
      res.json(stats)
    } catch (error) {
      handleError(logger, res, error, 'failed to get stats')
    }
  })

  router.get('/forecast', async (_req, res) => {
    try {
      const forecast = await store.getForecast()
      res.json(forecast)
    } catch (error) {
      handleError(logger, res, error, 'failed to get forecast')
    }
  })

  router.get('/models', async (req, res) => {
    try {
      const models = await store.getModelComparison({
        from: asString(req.query.from),
        to: asString(req.query.to),
      })
      res.json({ models })
    } catch (error) {
      handleError(logger, res, error, 'failed to get model comparison')
    }
  })

  router.get('/budgets', async (_req, res) => {
    try {
      const budgets = await store.listBudgets()
      res.json({ budgets })
    } catch (error) {
      handleError(logger, res, error, 'failed to list budgets')
    }
  })

  router.post('/budgets', async (req, res) => {
    try {
      const created = await store.createBudget({
        service: asString(req.body?.service) ?? 'all',
        period: asString(req.body?.period) ?? 'monthly',
        limitUsd: asNumber(req.body?.limitUsd) ?? 0,
        alertAtPct: asNumber(req.body?.alertAtPct) ?? 80,
      })
      res.status(201).json(created)
    } catch (error) {
      handleError(logger, res, error, 'failed to create budget')
    }
  })

  router.delete('/budgets/:id', async (req, res) => {
    try {
      await store.deleteBudget(req.params.id)
      res.json({ ok: true })
    } catch (error) {
      handleError(logger, res, error, 'failed to delete budget')
    }
  })

  router.get('/dashboards', async (_req, res) => {
    try {
      const dashboards = await store.listDashboards()
      res.json(dashboards)
    } catch (error) {
      handleError(logger, res, error, 'failed to list dashboards')
    }
  })

  router.get('/dashboards/default', async (_req, res) => {
    try {
      const dashboard = await store.getDefaultDashboard()
      res.json(dashboard)
    } catch (error) {
      handleError(logger, res, error, 'failed to get default dashboard')
    }
  })

  router.get('/dashboards/:dashboardId', async (req, res) => {
    try {
      const dashboard = await store.getDashboard(req.params.dashboardId)
      if (!dashboard) {
        res.status(404).json({ error: 'dashboard not found' })
        return
      }
      res.json(dashboard)
    } catch (error) {
      handleError(logger, res, error, 'failed to get dashboard')
    }
  })

  router.post('/dashboards', async (req, res) => {
    try {
      const name = asString(req.body?.name)
      if (!name) {
        res.status(400).json({ error: 'name is required' })
        return
      }

      const created = await store.createDashboard({
        name,
        description: asString(req.body?.description),
      })

      const dashboard = await store.getDashboard(created.id)
      res.status(201).json(dashboard ?? created)
    } catch (error) {
      handleError(logger, res, error, 'failed to create dashboard')
    }
  })

  router.put('/dashboards/:dashboardId', async (req, res) => {
    try {
      const updated = await store.updateDashboard(req.params.dashboardId, {
        name: asString(req.body?.name),
        description: asString(req.body?.description),
      })

      if (!updated) {
        res.status(404).json({ error: 'dashboard not found' })
        return
      }

      const dashboard = await store.getDashboard(updated.id)
      res.json(dashboard ?? updated)
    } catch (error) {
      handleError(logger, res, error, 'failed to update dashboard')
    }
  })

  router.delete('/dashboards/:dashboardId', async (req, res) => {
    try {
      await store.deleteDashboard(req.params.dashboardId)
      res.json({ ok: true })
    } catch (error) {
      handleError(logger, res, error, 'failed to delete dashboard')
    }
  })

  router.put('/dashboards/:dashboardId/default', async (req, res) => {
    try {
      await store.setDefaultDashboard(req.params.dashboardId)
      res.json({ ok: true })
    } catch (error) {
      handleError(logger, res, error, 'failed to set default dashboard')
    }
  })

  router.post('/dashboards/:dashboardId/widgets', async (req, res) => {
    try {
      const widgetType = asString(req.body?.widgetType)
      const title = asString(req.body?.title)
      const gridColumn = asNumber(req.body?.gridColumn)
      const gridRow = asNumber(req.body?.gridRow)

      if (!widgetType || !title || gridColumn === undefined || gridRow === undefined) {
        res.status(400).json({ error: 'widgetType, title, gridColumn and gridRow are required' })
        return
      }

      const widget = await store.createWidget(req.params.dashboardId, {
        widgetType,
        title,
        gridColumn,
        gridRow,
        colSpan: asNumber(req.body?.colSpan),
        rowSpan: asNumber(req.body?.rowSpan),
        config: typeof req.body?.config === 'object' ? req.body.config : {},
      })

      res.status(201).json({ id: widget.id })
    } catch (error) {
      handleError(logger, res, error, 'failed to create widget')
    }
  })

  router.put('/dashboards/:dashboardId/widgets/positions', async (req, res) => {
    try {
      const positions = Array.isArray(req.body) ? req.body : []
      await store.updateWidgetPositions(req.params.dashboardId, positions)
      res.json({ ok: true })
    } catch (error) {
      handleError(logger, res, error, 'failed to update widget positions')
    }
  })

  router.put('/dashboards/:dashboardId/widgets/:widgetId', async (req, res) => {
    try {
      const updated = await store.updateWidget(req.params.dashboardId, req.params.widgetId, {
        widgetType: asString(req.body?.widgetType),
        title: asString(req.body?.title),
        gridColumn: asNumber(req.body?.gridColumn),
        gridRow: asNumber(req.body?.gridRow),
        colSpan: asNumber(req.body?.colSpan),
        rowSpan: asNumber(req.body?.rowSpan),
        config: typeof req.body?.config === 'object' ? req.body.config : undefined,
      })

      if (!updated) {
        res.status(404).json({ error: 'widget not found' })
        return
      }

      res.json({ ok: true })
    } catch (error) {
      handleError(logger, res, error, 'failed to update widget')
    }
  })

  router.delete('/dashboards/:dashboardId/widgets/:widgetId', async (req, res) => {
    try {
      await store.deleteWidget(req.params.dashboardId, req.params.widgetId)
      res.json({ ok: true })
    } catch (error) {
      handleError(logger, res, error, 'failed to delete widget')
    }
  })

  router.get('/export', async (req, res) => {
    try {
      const format = (asString(req.query.format) ?? 'csv').toLowerCase()
      const type = ((asString(req.query.type) ?? 'traces').toLowerCase()) as 'traces' | 'logs' | 'metrics'

      if (format !== 'csv') {
        res.status(400).json({ error: 'only csv export is currently supported in the TypeScript backend' })
        return
      }

      const rows = await store.exportRows(type)
      const csv = rowsToCsv(rows)

      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="${type}-export.csv"`)
      res.send(csv)
    } catch (error) {
      handleError(logger, res, error, 'failed to export data')
    }
  })

  router.get('/ws-status', (_req, res) => {
    res.json({ clients: hub.count() })
  })

  router.use((req, res) => {
    res.status(404).json({ error: `route not found: ${req.method} ${req.path}` })
  })

  return router
}
