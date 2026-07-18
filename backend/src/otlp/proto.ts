import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const otlpRoot = require('@opentelemetry/otlp-transformer/build/src/generated/root.js')

const traceRequestType = otlpRoot.opentelemetry.proto.collector.trace.v1.ExportTraceServiceRequest
const metricsRequestType = otlpRoot.opentelemetry.proto.collector.metrics.v1.ExportMetricsServiceRequest
const logsRequestType = otlpRoot.opentelemetry.proto.collector.logs.v1.ExportLogsServiceRequest

function isJsonPayload(payload: Buffer, contentType?: string): boolean {
  if (contentType && contentType.toLowerCase().includes('json')) return true
  const trimmed = payload.toString('utf8', 0, Math.min(payload.length, 32)).trimStart()
  return trimmed.startsWith('{') || trimmed.startsWith('[')
}

function parseJson(payload: Buffer): unknown {
  return JSON.parse(payload.toString('utf8'))
}

export function decodeTraceRequest(payload: Buffer, contentType?: string): any {
  if (isJsonPayload(payload, contentType)) {
    return traceRequestType.fromObject(parseJson(payload))
  }
  return traceRequestType.decode(payload)
}

export function decodeMetricsRequest(payload: Buffer, contentType?: string): any {
  if (isJsonPayload(payload, contentType)) {
    return metricsRequestType.fromObject(parseJson(payload))
  }
  return metricsRequestType.decode(payload)
}

export function decodeLogsRequest(payload: Buffer, contentType?: string): any {
  if (isJsonPayload(payload, contentType)) {
    return logsRequestType.fromObject(parseJson(payload))
  }
  return logsRequestType.decode(payload)
}