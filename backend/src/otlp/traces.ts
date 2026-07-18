import type { StoredSpan } from '../types.js'
import {
  bytesToHex,
  keyValueListToMap,
  nanoToDate,
  serviceNameFromResource,
  spanKindName,
  statusCodeName,
} from './helpers.js'

function normalizeStatusCode(status: any): string {
  if (!status) return 'UNSET'
  return statusCodeName(status.code)
}

export function convertTraceRequestToSpans(request: any): StoredSpan[] {
  const spans: StoredSpan[] = []

  for (const resourceSpan of request?.resourceSpans ?? []) {
    const serviceName = serviceNameFromResource(resourceSpan.resource)
    const resourceAttributes = keyValueListToMap(resourceSpan.resource?.attributes)

    for (const scopeSpan of resourceSpan.scopeSpans ?? []) {
      for (const span of scopeSpan.spans ?? []) {
        const start = nanoToDate(span.startTimeUnixNano)
        const end = nanoToDate(span.endTimeUnixNano)
        const durationMs = Math.max(0, end.getTime() - start.getTime())

        const events = (span.events ?? []).map((event: any) => ({
          name: event.name ?? '',
          timestamp: nanoToDate(event.timeUnixNano).toISOString(),
          attributes: keyValueListToMap(event.attributes),
        }))

        const links = (span.links ?? []).map((link: any) => ({
          traceId: bytesToHex(link.traceId),
          spanId: bytesToHex(link.spanId),
          attributes: keyValueListToMap(link.attributes),
        }))

        spans.push({
          traceId: bytesToHex(span.traceId),
          spanId: bytesToHex(span.spanId),
          parentSpanId: bytesToHex(span.parentSpanId) || undefined,
          name: span.name ?? 'unknown_span',
          serviceName,
          kind: spanKindName(span.kind),
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          durationMs,
          statusCode: normalizeStatusCode(span.status),
          attributes: keyValueListToMap(span.attributes),
          events,
          links,
          resourceAttributes,
        })
      }
    }
  }

  return spans
}