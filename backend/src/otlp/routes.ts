import { gunzipSync } from 'node:zlib'
import { Router, type Request, type Response } from 'express'
import type { Logger } from '../logger.js'
import { TelemetryStore } from '../services/store.js'
import { WebSocketHub } from '../ws/hub.js'
import { convertLogsRequestToRecords } from './logs.js'
import { CumulativeMetricState, convertMetricsRequestToPoints } from './metrics.js'
import { decodeLogsRequest, decodeMetricsRequest, decodeTraceRequest } from './proto.js'
import { convertTraceRequestToSpans } from './traces.js'

function readPayload(req: Request): Buffer {
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.from([])
  const contentEncoding = req.header('content-encoding')?.toLowerCase()

  if (contentEncoding === 'gzip') {
    return gunzipSync(body)
  }

  return body
}

function respondError(logger: Logger, res: Response, error: unknown, message: string): void {
  logger.error(message, { error: error instanceof Error ? error.message : String(error) })
  res.status(400).json({ error: message })
}

export function createOtlpRouter(store: TelemetryStore, hub: WebSocketHub, logger: Logger): Router {
  const router = Router()
  const cumulativeState = new CumulativeMetricState()

  router.get('/', (_req, res) => {
    res.json({
      name: 'ai-observer-ts',
      status: 'ok',
      endpoints: ['/v1/traces', '/v1/metrics', '/v1/logs'],
    })
  })

  router.post('/v1/traces', async (req, res) => {
    try {
      const payload = readPayload(req)
      const request = decodeTraceRequest(payload, req.header('content-type'))
      const spans = convertTraceRequestToSpans(request)

      if (spans.length > 0) {
        await store.insertSpans(spans)
        hub.broadcast({ type: 'traces', data: spans.slice(0, 200) })
      }

      res.json({ partialSuccess: { rejectedSpans: 0 } })
    } catch (error) {
      respondError(logger, res, error, 'failed to ingest traces')
    }
  })

  router.post('/v1/metrics', async (req, res) => {
    try {
      const payload = readPayload(req)
      const request = decodeMetricsRequest(payload, req.header('content-type'))
      const metrics = convertMetricsRequestToPoints(request, cumulativeState)

      if (metrics.length > 0) {
        await store.insertMetrics(metrics)
        hub.broadcast({ type: 'metrics', data: metrics.slice(0, 200) })
      }

      res.json({ partialSuccess: { rejectedDataPoints: 0 } })
    } catch (error) {
      respondError(logger, res, error, 'failed to ingest metrics')
    }
  })

  router.post('/v1/logs', async (req, res) => {
    try {
      const payload = readPayload(req)
      const request = decodeLogsRequest(payload, req.header('content-type'))
      const { logs, derivedMetrics } = convertLogsRequestToRecords(request)

      if (logs.length > 0) {
        await store.insertLogs(logs)
        hub.broadcast({ type: 'logs', data: logs.slice(0, 200) })
      }

      if (derivedMetrics.length > 0) {
        await store.insertMetrics(derivedMetrics)
        hub.broadcast({ type: 'metrics', data: derivedMetrics.slice(0, 200) })
      }

      res.json({ partialSuccess: { rejectedLogRecords: 0 } })
    } catch (error) {
      respondError(logger, res, error, 'failed to ingest logs')
    }
  })

  return router
}