import type { TimeRange } from '@/types/telemetry'

export function getTimeRangeParams(range: TimeRange, customFrom?: Date, customTo?: Date): { from: string; to: string } {
  const now = new Date()
  let from: Date

  switch (range) {
    case '1h':
      from = new Date(now.getTime() - 60 * 60 * 1000)
      break
    case '6h':
      from = new Date(now.getTime() - 6 * 60 * 60 * 1000)
      break
    case '24h':
      from = new Date(now.getTime() - 24 * 60 * 60 * 1000)
      break
    case '7d':
      from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      break
    case '30d':
      from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      break
    case 'custom':
      from = customFrom || new Date(now.getTime() - 24 * 60 * 60 * 1000)
      return {
        from: from.toISOString(),
        to: (customTo || now).toISOString(),
      }
    default:
      from = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  }

  return {
    from: from.toISOString(),
    to: now.toISOString(),
  }
}

export function getIntervalForRange(range: TimeRange): number {
  switch (range) {
    case '1h': return 60        // 1 minute
    case '6h': return 300       // 5 minutes
    case '24h': return 900      // 15 minutes
    case '7d': return 3600      // 1 hour
    case '30d': return 86400    // 1 day
    default: return 900
  }
}

export function formatTimeRangeLabel(range: TimeRange): string {
  switch (range) {
    case '1h': return 'Last 1 hour'
    case '6h': return 'Last 6 hours'
    case '24h': return 'Last 24 hours'
    case '7d': return 'Last 7 days'
    case '30d': return 'Last 30 days'
    case 'custom': return 'Custom range'
    default: return 'Last 24 hours'
  }
}
