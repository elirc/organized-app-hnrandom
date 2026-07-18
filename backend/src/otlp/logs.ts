import type { JsonMap, StoredLog, StoredMetric } from '../types.js'
import {
  anyValueToString,
  bytesToHex,
  keyValueListToMap,
  nanoToDate,
  parseNumber,
  serviceNameFromResource,
} from './helpers.js'

function cloneMap(input: JsonMap): JsonMap {
  return { ...input }
}

function metricFromLog(
  timestamp: string,
  serviceName: string,
  baseAttrs: JsonMap,
  metricName: string,
  metricUnit: string,
  metricType: string,
  value: number,
): StoredMetric {
  return {
    timestamp,
    metricName,
    metricDescription: '',
    metricUnit,
    metricType,
    value,
    attributes: cloneMap(baseAttrs),
    resourceAttributes: {},
    serviceName,
  }
}

function derivedMetricsFromLog(log: StoredLog): StoredMetric[] {
  const attrs = log.attributes ?? {}
  const model = attrs['gen_ai.response.model'] || attrs.model || attrs['llm.model'] || 'unknown'

  const baseAttrs: JsonMap = {
    model,
    'service.name': log.serviceName,
  }

  const timestamp = log.timestamp
  const metrics: StoredMetric[] = []

  const input =
    parseNumber(attrs['gen_ai.usage.input_tokens']) ??
    parseNumber(attrs['llm.token_count.prompt']) ??
    parseNumber(attrs['input_tokens']) ??
    parseNumber(attrs['tokens_in'])

  const output =
    parseNumber(attrs['gen_ai.usage.output_tokens']) ??
    parseNumber(attrs['llm.token_count.completion']) ??
    parseNumber(attrs['output_tokens']) ??
    parseNumber(attrs['tokens_out'])

  const cost =
    parseNumber(attrs['gen_ai.usage.cost']) ??
    parseNumber(attrs['cost_usd']) ??
    parseNumber(attrs['cost'])

  if (input !== null) {
    metrics.push(metricFromLog(timestamp, log.serviceName, baseAttrs, 'gen_ai.usage.input_tokens', 'tokens', 'sum', input))
  }

  if (output !== null) {
    metrics.push(metricFromLog(timestamp, log.serviceName, baseAttrs, 'gen_ai.usage.output_tokens', 'tokens', 'sum', output))
  }

  if (cost !== null) {
    metrics.push(metricFromLog(timestamp, log.serviceName, baseAttrs, 'gen_ai.usage.cost', 'usd', 'sum', cost))
    metrics.push(metricFromLog(timestamp, log.serviceName, baseAttrs, 'claude_code.cost.usage', 'usd', 'sum', cost))
  }

  const tokenTotal = (input ?? 0) + (output ?? 0)
  if (tokenTotal > 0) {
    metrics.push(metricFromLog(timestamp, log.serviceName, baseAttrs, 'claude_code.token.usage', 'tokens', 'sum', tokenTotal))
  }

  return metrics
}

export function convertLogsRequestToRecords(request: any): { logs: StoredLog[]; derivedMetrics: StoredMetric[] } {
  const logs: StoredLog[] = []
  const derivedMetrics: StoredMetric[] = []

  for (const resourceLog of request?.resourceLogs ?? []) {
    const serviceName = serviceNameFromResource(resourceLog.resource)
    const resourceAttributes = keyValueListToMap(resourceLog.resource?.attributes)

    for (const scopeLog of resourceLog.scopeLogs ?? []) {
      for (const logRecord of scopeLog.logRecords ?? []) {
        const timestamp = nanoToDate(logRecord.timeUnixNano).toISOString()
        const observedTimestamp = logRecord.observedTimeUnixNano
          ? nanoToDate(logRecord.observedTimeUnixNano).toISOString()
          : timestamp

        const entry: StoredLog = {
          timestamp,
          observedTimestamp,
          traceId: bytesToHex(logRecord.traceId) || undefined,
          spanId: bytesToHex(logRecord.spanId) || undefined,
          severityText: logRecord.severityText ?? '',
          severityNumber: Number(logRecord.severityNumber ?? 0),
          body: anyValueToString(logRecord.body),
          serviceName,
          attributes: keyValueListToMap(logRecord.attributes),
          resourceAttributes,
        }

        logs.push(entry)
        derivedMetrics.push(...derivedMetricsFromLog(entry))
      }
    }
  }

  return { logs, derivedMetrics }
}