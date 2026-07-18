import { ModeToggle } from '@/components/mode-toggle'
import { TimeRangePicker } from '@/components/time-range-picker/TimeRangePicker'
import { CommandPalette } from '@/components/command-palette/CommandPalette'
import { BudgetAlertBanner } from '@/components/layout/BudgetAlertBanner'
import type { TimeRange } from '@/types/telemetry'

interface HeaderProps {
  timeRange: TimeRange
  onTimeRangeChange: (range: TimeRange) => void
  customFrom?: Date
  customTo?: Date
  onCustomFromChange?: (date: Date) => void
  onCustomToChange?: (date: Date) => void
}

export function Header({
  timeRange,
  onTimeRangeChange,
  customFrom,
  customTo,
  onCustomFromChange,
  onCustomToChange,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <BudgetAlertBanner />
      <div className="flex h-14 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-4 md:hidden">
          <span className="font-semibold">AI Observer</span>
        </div>
        <div className="hidden md:block" />
        <div className="flex items-center gap-2">
          <TimeRangePicker
            value={timeRange}
            onChange={onTimeRangeChange}
            customFrom={customFrom}
            customTo={customTo}
            onCustomFromChange={onCustomFromChange}
            onCustomToChange={onCustomToChange}
          />
          <CommandPalette />
          <ModeToggle />
        </div>
      </div>
    </header>
  )
}
