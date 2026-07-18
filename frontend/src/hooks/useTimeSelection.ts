import { useState, useCallback, useMemo } from 'react'
import type { TimeRange } from '@/types/telemetry'
import { getTimeRangeParams, getIntervalForRange } from '@/lib/timeUtils'

const STORAGE_KEY = 'ai-observer-time-range'

function getStoredRange(): TimeRange {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && ['1h', '6h', '24h', '7d', '30d', 'custom'].includes(stored)) {
      return stored as TimeRange
    }
  } catch {
    // ignore
  }
  return '24h'
}

export function useTimeSelection() {
  const [timeRange, setTimeRangeState] = useState<TimeRange>(getStoredRange)
  const [customFrom, setCustomFrom] = useState<Date>()
  const [customTo, setCustomTo] = useState<Date>()

  const setTimeRange = useCallback((range: TimeRange) => {
    setTimeRangeState(range)
    try {
      localStorage.setItem(STORAGE_KEY, range)
    } catch {
      // ignore
    }
  }, [])

  const timeParams = useMemo(
    () => getTimeRangeParams(timeRange, customFrom, customTo),
    [timeRange, customFrom, customTo]
  )

  const interval = useMemo(() => getIntervalForRange(timeRange), [timeRange])

  return {
    timeRange,
    setTimeRange,
    customFrom,
    setCustomFrom,
    customTo,
    setCustomTo,
    timeParams,
    interval,
  }
}
