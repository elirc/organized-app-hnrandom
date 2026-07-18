import { Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatTimeRangeLabel } from '@/lib/timeUtils'
import type { TimeRange } from '@/types/telemetry'

const ranges: TimeRange[] = ['1h', '6h', '24h', '7d', '30d']

interface TimeRangePickerProps {
  value: TimeRange
  onChange: (range: TimeRange) => void
  customFrom?: Date
  customTo?: Date
  onCustomFromChange?: (date: Date) => void
  onCustomToChange?: (date: Date) => void
}

export function TimeRangePicker({ value, onChange }: TimeRangePickerProps) {
  return (
    <div className="flex items-center gap-1">
      <Clock className="h-4 w-4 text-muted-foreground mr-1" />
      {ranges.map((range) => (
        <Button
          key={range}
          variant={value === range ? 'default' : 'ghost'}
          size="sm"
          className={cn('h-7 px-2 text-xs', value === range && 'pointer-events-none')}
          onClick={() => onChange(range)}
        >
          {formatTimeRangeLabel(range).replace('Last ', '')}
        </Button>
      ))}
    </div>
  )
}
