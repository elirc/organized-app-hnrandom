import { useEffect, useState } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchTraces, fetchServices } from '@/lib/api'
import { getTimeRangeParams } from '@/lib/timeUtils'
import { formatDuration, getStatusColor, cn } from '@/lib/utils'
import { usePagination } from '@/hooks/usePagination'
import type { TraceOverview, TimeRange } from '@/types/telemetry'
import { Search, ChevronLeft, ChevronRight } from 'lucide-react'

interface OutletContext {
  timeRange: TimeRange
}

export default function TracesPage() {
  const { timeRange } = useOutletContext<OutletContext>()
  const [traces, setTraces] = useState<TraceOverview[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [services, setServices] = useState<string[]>([])
  const { page, pageSize, offset, setPage } = usePagination()

  useEffect(() => {
    fetchServices().then((res) => setServices(res.services || []))
  }, [])

  useEffect(() => {
    const { from, to } = getTimeRangeParams(timeRange)
    setLoading(true)
    fetchTraces({ service: serviceFilter, search, from, to, limit: pageSize, offset })
      .then((res) => {
        setTraces(res.traces || [])
        setTotal(res.total)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [timeRange, serviceFilter, search, pageSize, offset])

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Traces</h1>
        <span className="text-sm text-muted-foreground">{total} total</span>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search traces..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="pl-9"
          />
        </div>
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
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : traces.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              No traces found
            </div>
          ) : (
            <div className="divide-y">
              {traces.map((trace) => (
                <Link
                  key={trace.traceId}
                  to={`/traces/${trace.traceId}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{trace.rootSpan}</span>
                      <Badge variant="outline" className="text-xs shrink-0">{trace.serviceName}</Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>{new Date(trace.startTime).toLocaleString()}</span>
                      <span>{trace.spanCount} spans</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-4">
                    <span className="text-sm font-mono">{formatDuration(trace.duration)}</span>
                    <span className={cn('text-xs font-medium', getStatusColor(trace.status))}>
                      {trace.status}
                    </span>
                  </div>
                </Link>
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
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
