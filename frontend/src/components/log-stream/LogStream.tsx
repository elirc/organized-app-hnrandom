import { useEffect, useRef, useState } from 'react'
import { useTelemetryStore } from '@/stores/telemetryStore'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Pause, Play, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function LogStream() {
  const logs = useTelemetryStore((s) => s.recentLogs)
  const [paused, setPaused] = useState(false)
  const [filter, setFilter] = useState('')
  const [severityFilter, setSeverityFilter] = useState<string>('')
  const bottomRef = useRef<HTMLDivElement>(null)

  const filteredLogs = logs.filter((log) => {
    if (severityFilter && log.severityText !== severityFilter) return false
    if (filter) {
      const searchStr = `${log.body} ${log.serviceName} ${log.scopeName}`.toLowerCase()
      if (!searchStr.includes(filter.toLowerCase())) return false
    }
    return true
  })

  const displayLogs = paused ? filteredLogs : filteredLogs.slice(0, 200)

  useEffect(() => {
    if (!paused) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [displayLogs.length, paused])

  const getSeverityColor = (severity?: string) => {
    switch (severity?.toUpperCase()) {
      case 'ERROR': return 'destructive'
      case 'WARN': case 'WARNING': return 'outline'
      case 'INFO': return 'secondary'
      default: return 'secondary' as const
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-2 border-b">
        <Input
          placeholder="Filter logs..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-8 text-xs"
        />
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="h-8 rounded-md border bg-transparent px-2 text-xs"
        >
          <option value="">All severities</option>
          <option value="ERROR">ERROR</option>
          <option value="WARN">WARN</option>
          <option value="INFO">INFO</option>
          <option value="DEBUG">DEBUG</option>
        </select>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPaused(!paused)}>
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => useTelemetryStore.getState().clearAll()}>
          <Trash2 className="h-3 w-3" />
        </Button>
        <span className="text-xs text-muted-foreground whitespace-nowrap">{filteredLogs.length} logs</span>
      </div>
      <ScrollArea className="flex-1">
        <div className="font-mono text-xs p-2 space-y-0.5">
          {displayLogs.map((log, i) => (
            <div
              key={i}
              className={cn(
                'flex gap-2 py-0.5 px-1 rounded hover:bg-muted/50',
                log.severityText === 'ERROR' && 'bg-destructive/5'
              )}
            >
              <span className="text-muted-foreground shrink-0">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <Badge variant={getSeverityColor(log.severityText)} className="h-4 text-[10px] shrink-0">
                {log.severityText || 'UNSET'}
              </Badge>
              <span className="text-blue-500 shrink-0">[{log.serviceName}]</span>
              <span className="truncate">{log.body}</span>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>
    </div>
  )
}
