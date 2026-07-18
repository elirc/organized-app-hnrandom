import type { JsonMap, StoredMetric } from '../types.js'
import {
  keyValueListToMap,
  nanoToDate,
  parseNumberDataPointValue,
  serviceNameFromResource,
} from './helpers.js'

function isCumulative(temporality: unknown): boolean {
  if (typeof temporality === 'string') return temporality.includes('CUMULATIVE')
  return temporality === 2
}

function isMonotonic(metric: any): boolean {
  return metric?.isMonotonic === true
}

function stateKey(metricName: string, serviceName: string, attributes: JsonMap): string {
  const entries = Object.entries(attributes).sort(([a], [b]) => a.localeCompare(b))
  return `${metricName}|${serviceName}|${entries.map(([k, v]) => `${k}=${v}`).join('|')}`
}

export class CumulativeMetricState {
  private readonly values = new Map<string, number>()

  toDelta(metricName: string, serviceName: string, attributes: JsonMap, current: number): number {
    const key = stateKey(metricName, serviceName, attributes)
    const previous = this.values.get(key)
    this.values.set(key, current)

    if (previous === undefined) return 0
    if (current < previous) return current
    return current - previous
  }
}

function buildMetricBase(metric: any, serviceName: string, resourceAttributes: JsonMap): Omit<StoredMetric, 'timestamp' | 'value' | 'attributes'> {
  return {
    metricName: metric.name ?? 'unknown_metric',
    metricDescription: metric.description ?? '',
    metricUnit: metric.unit ?? '',
    metricType: 'gauge',
    serviceName,
    resourceAttributes,
  }
}

export function convertMetricsRequestToPoints(request: any, cumulativeState: CumulativeMetricState): StoredMetric[] {
  const metrics: StoredMetric[] = []

  for (const resourceMetric of request?.resourceMetrics ?? []) {
    const serviceName = serviceNameFromResource(resourceMetric.resource)
    const resourceAttributes = keyValueListToMap(resourceMetric.resource?.attributes)

    for (const scopeMetric of resourceMetric.scopeMetrics ?? []) {
      for (const metric of scopeMetric.metrics ?? []) {
        const base = buildMetricBase(metric, serviceName, resourceAttributes)

        if (metric.gauge?.dataPoints) {
          for (const dataPoint of metric.gauge.dataPoints) {
            metrics.push({
              ...base,
              metricType: 'gauge',
              timestamp: nanoToDate(dataPoint.timeUnixNano).toISOString(),
              value: parseNumberDataPointValue(dataPoint),
              attributes: keyValueListToMap(dataPoint.attributes),
            })
          }
        }

        if (metric.sum?.dataPoints) {
          for (const dataPoint of metric.sum.dataPoints) {
            const attributes = keyValueListToMap(dataPoint.attributes)
            let value = parseNumberDataPointValue(dataPoint)
            if (isCumulative(metric.sum.aggregationTemporality) && isMonotonic(metric.sum)) {
              value = cumulativeState.toDelta(base.metricName, serviceName, attributes, value)
            }

            metrics.push({
              ...base,
              metricType: 'sum',
              timestamp: nanoToDate(dataPoint.timeUnixNano).toISOString(),
              value,
              attributes,
            })
          }
        }

        if (metric.histogram?.dataPoints) {
          for (const dataPoint of metric.histogram.dataPoints) {
            metrics.push({
              ...base,
              metricType: 'histogram',
              timestamp: nanoToDate(dataPoint.timeUnixNano).toISOString(),
              value: Number(dataPoint.sum ?? 0),
              attributes: keyValueListToMap(dataPoint.attributes),
            })
          }
        }

        if (metric.exponentialHistogram?.dataPoints) {
          for (const dataPoint of metric.exponentialHistogram.dataPoints) {
            metrics.push({
              ...base,
              metricType: 'exponential_histogram',
              timestamp: nanoToDate(dataPoint.timeUnixNano).toISOString(),
              value: Number(dataPoint.sum ?? 0),
              attributes: keyValueListToMap(dataPoint.attributes),
            })
          }
        }

        if (metric.summary?.dataPoints) {
          for (const dataPoint of metric.summary.dataPoints) {
            metrics.push({
              ...base,
              metricType: 'summary',
              timestamp: nanoToDate(dataPoint.timeUnixNano).toISOString(),
              value: Number(dataPoint.sum ?? 0),
              attributes: keyValueListToMap(dataPoint.attributes),
            })
          }
        }
      }
    }
  }

  return metrics
}