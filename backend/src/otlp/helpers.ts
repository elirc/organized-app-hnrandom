import type { JsonMap } from '../types.js'

export function bytesToHex(value: unknown): string {
  if (!value) return ''
  if (typeof value === 'string') {
    if (/^[0-9a-fA-F]+$/.test(value)) return value.toLowerCase()
    try {
      return Buffer.from(value, 'base64').toString('hex')
    } catch {
      return ''
    }
  }
  if (value instanceof Uint8Array) {
    return Buffer.from(value).toString('hex')
  }
  return ''
}

export function anyValueToString(value: any): string {
  if (!value) return ''

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  if (value.stringValue !== undefined) return String(value.stringValue)
  if (value.intValue !== undefined) return String(value.intValue)
  if (value.doubleValue !== undefined) return String(value.doubleValue)
  if (value.boolValue !== undefined) return String(value.boolValue)

  if (value.bytesValue !== undefined) {
    return bytesToHex(value.bytesValue)
  }

  if (value.arrayValue?.values && Array.isArray(value.arrayValue.values)) {
    return `[${value.arrayValue.values.map((entry: any) => anyValueToString(entry)).join(',')}]`
  }

  if (value.kvlistValue?.values && Array.isArray(value.kvlistValue.values)) {
    return `{${value.kvlistValue.values.map((entry: any) => `${entry.key}=${anyValueToString(entry.value)}`).join(',')}}`
  }

  if (value.value) {
    return anyValueToString(value.value)
  }

  return String(value)
}

export function keyValueListToMap(values: any[] | undefined): JsonMap {
  if (!values || values.length === 0) return {}
  const output: JsonMap = {}
  for (const item of values) {
    if (!item || !item.key) continue
    output[item.key] = anyValueToString(item.value)
  }
  return output
}

export function serviceNameFromResource(resource: any): string {
  const attrs = keyValueListToMap(resource?.attributes)
  return attrs['service.name'] || 'unknown_service'
}

export function nanoToDate(nano: unknown): Date {
  if (typeof nano === 'string') {
    const parsed = Number.parseInt(nano, 10)
    if (Number.isFinite(parsed) && parsed > 0) return new Date(Math.floor(parsed / 1_000_000))
  }
  if (typeof nano === 'number') {
    if (Number.isFinite(nano) && nano > 0) return new Date(Math.floor(nano / 1_000_000))
  }
  return new Date()
}

export function statusCodeName(code: unknown): string {
  if (typeof code === 'string') {
    if (code.includes('OK')) return 'OK'
    if (code.includes('ERROR')) return 'ERROR'
    return 'UNSET'
  }

  if (typeof code === 'number') {
    if (code === 1) return 'OK'
    if (code === 2) return 'ERROR'
  }

  return 'UNSET'
}

export function spanKindName(kind: unknown): string {
  if (typeof kind === 'string') {
    return kind.replace('SPAN_KIND_', '') || 'UNSPECIFIED'
  }

  if (typeof kind === 'number') {
    switch (kind) {
      case 1:
        return 'INTERNAL'
      case 2:
        return 'SERVER'
      case 3:
        return 'CLIENT'
      case 4:
        return 'PRODUCER'
      case 5:
        return 'CONSUMER'
      default:
        return 'UNSPECIFIED'
    }
  }

  return 'UNSPECIFIED'
}

export function parseNumberDataPointValue(dataPoint: any): number {
  if (typeof dataPoint?.asDouble === 'number') return dataPoint.asDouble
  if (typeof dataPoint?.asInt === 'number') return dataPoint.asInt
  if (typeof dataPoint?.value === 'number') return dataPoint.value
  if (typeof dataPoint?.value === 'string') {
    const n = Number.parseFloat(dataPoint.value)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

export function parseNumber(value: string | undefined): number | null {
  if (!value) return null
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}