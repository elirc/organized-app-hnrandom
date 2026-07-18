export function nowIso(): string {
  return new Date().toISOString()
}

export function toIso(value: Date | string | number | null | undefined): string {
  if (value === null || value === undefined) return new Date(0).toISOString()
  if (value instanceof Date) return value.toISOString()
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString()
}

export function toMillis(value: Date | string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (value instanceof Date) return value.getTime()
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

export function parseNanoTimestamp(raw: unknown): Date {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return new Date()
    return new Date(Math.floor(raw / 1_000_000))
  }

  if (typeof raw === 'string') {
    const asInt = Number.parseInt(raw, 10)
    if (Number.isFinite(asInt) && asInt > 0) {
      return new Date(Math.floor(asInt / 1_000_000))
    }
  }

  return new Date()
}

export function periodStart(period: string): Date {
  const now = new Date()
  if (period === 'daily') {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0))
  }

  if (period === 'weekly') {
    const day = now.getUTCDay()
    const diff = day === 0 ? 6 : day - 1
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diff, 0, 0, 0, 0))
    return monday
  }

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0))
}

export function daysRemainingInMonth(): number {
  const now = new Date()
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0))
  return Math.max(0, end.getUTCDate() - now.getUTCDate())
}