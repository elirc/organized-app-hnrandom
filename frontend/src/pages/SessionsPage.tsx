import { useEffect, useState } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchSessions, fetchServices } from '@/lib/api'
import { getTimeRangeParams } from '@/lib/timeUtils'
import { usePagination } from '@/hooks/usePagination'
import { Button } from '@/components/ui/button'
import type { Session, TimeRange } from '@/types/telemetry'
import { ChevronLeft, ChevronRight, MessageSquare } from 'lucide-react'

interface OutletContext {
  timeRange: TimeRange
}

export default function SessionsPage() {
  const { timeRange } = useOutletContext<OutletContext>()
  const [sessions, setSessions] = useState<Session[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [serviceFilter, setServiceFilter] = useState('')
  const [services, setServices] = useState<string[]>([])
  const { page, pageSize, offset, setPage } = usePagination()

  useEffect(() => {
    fetchServices().then((res) => setServices(res.services || []))
  }, [])

  useEffect(() => {
    const { from, to } = getTimeRangeParams(timeRange)
    setLoading(true)
    fetchSessions({ service: serviceFilter, from, to, limit: pageSize, offset })
      .then((res) => {
        setSessions(res.sessions || [])
        setTotal(res.total)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [timeRange, serviceFilter, pageSize, offset])

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sessions</h1>
        <div className="flex items-center gap-2">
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
          <span className="text-sm text-muted-foreground">{total} total</span>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-16" />)}
            </div>
          ) : sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <MessageSquare className="h-8 w-8 mb-2" />
              <p>No sessions found</p>
            </div>
          ) : (
            <div className="divide-y">
              {sessions.map((session) => (
                <Link
                  key={session.sessionId}
                  to={`/sessions/${session.sessionId}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm truncate">{session.sessionId}</span>
                      <Badge variant="outline" className="text-xs shrink-0">{session.serviceName}</Badge>
                      {session.model && <Badge variant="secondary" className="text-xs shrink-0">{session.model}</Badge>}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>{new Date(session.startTime).toLocaleString()}</span>
                      <span>{session.messageCount} messages</span>
                    </div>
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
          <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
