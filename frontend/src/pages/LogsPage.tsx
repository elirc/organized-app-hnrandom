import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LogStream } from '@/components/log-stream/LogStream'
import { fetchLogs, fetchServices } from '@/lib/api'
import { getTimeRangeParams } from '@/lib/timeUtils'
import { usePagination } from '@/hooks/usePagination'
import type { LogRecord, TimeRange } from '@/types/telemetry'
import { Search, ChevronLeft, ChevronRight } from 'lucide-react'

interface OutletContext {
  timeRange: TimeRange
}

export default function LogsPage() {
  const { timeRange } = useOutletContext<OutletContext>()
  const [logs, setLogs] = useState<LogRecord[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [services, setServices] = useState<string[]>([])
  const { page, pageSize, offset, setPage } = usePagination()

  useEffect(() => {
    fetchServices().then((res) => setServices(res.services || []))
  }, [])

  useEffect(() => {
    const { from, to } = getTimeRangeParams(timeRange)
    setLoading(true)
    fetchLogs({
      service: serviceFilter,
      severity: severityFilter,
      search,
      from,
      to,
      limit: pageSize,
      offset,
    })
      .then((res) => {
        setLogs(res.logs || [])
        setTotal(res.total)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [timeRange, serviceFilter, severityFilter, search, pageSize, offset])

  const totalPages = Math.ceil(total / pageSize)

  const getSeverityVariant = (severity?: string) => {
    switch (severity?.toUpperCase()) {
      case 'ERROR': return 'destructive' as const
      case 'WARN': case 'WARNING': return 'outline' as const
      default: return 'secondary' as const
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Logs</h1>
        <span className="text-sm text-muted-foreground">{total} total</span>
      </div>

      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="live">Live Stream</TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search logs..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="pl-9"
              />
            </div>
            <select
              value={severityFilter}
              onChange={(e) => { setSeverityFilter(e.target.value); setPage(1) }}
              className="h-9 rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="">All severities</option>
              <option value="ERROR">ERROR</option>
              <option value="WARN">WARN</option>
              <option value="INFO">INFO</option>
              <option value="DEBUG">DEBUG</option>
            </select>
            <select
              value={serviceFilter}
              onChange={(e) => { setServiceFilter(e.target.value); setPage(1) }}
              className="h-9 rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="">All services</option>
              {services.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="space-y-2 p-4">
                  {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10" />)}
                </div>
              ) : logs.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground">No logs found</div>
              ) : (
                <div className="divide-y">
                  {logs.map((log, i) => (
                    <div key={i} className="px-4 py-2 text-sm hover:bg-muted/50">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-muted-foreground">{new Date(log.timestamp).toLocaleString()}</span>
                        <Badge variant={getSeverityVariant(log.severityText)} className="text-[10px]">
                          {log.severityText || 'UNSET'}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">{log.serviceName}</Badge>
                        {log.scopeName && <span className="text-xs text-muted-foreground">{log.scopeName}</span>}
                      </div>
                      <p className="text-xs font-mono whitespace-pre-wrap break-all">{log.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="live">
          <Card className="h-[600px]">
            <LogStream />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
