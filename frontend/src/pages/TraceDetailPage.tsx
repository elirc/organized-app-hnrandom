import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchTraceSpans } from '@/lib/api'
import { formatDuration, getStatusColor, cn } from '@/lib/utils'
import type { Span } from '@/types/telemetry'
import { ArrowLeft } from 'lucide-react'

export default function TraceDetailPage() {
  const { traceId } = useParams<{ traceId: string }>()
  const [spans, setSpans] = useState<Span[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!traceId) return
    setLoading(true)
    fetchTraceSpans(traceId)
      .then((res) => {
        setSpans(res.spans || [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [traceId])

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  const rootSpan = spans.find((s) => !s.parentSpanId || !spans.some((p) => p.spanId === s.parentSpanId))
  const traceStart = rootSpan ? new Date(rootSpan.timestamp).getTime() : 0
  const traceDuration = rootSpan?.duration || 1

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/traces" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{rootSpan?.spanName || 'Trace'}</h1>
          <p className="text-sm text-muted-foreground font-mono">{traceId}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Waterfall View ({spans.length} spans)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {spans.map((span) => {
              const spanStart = new Date(span.timestamp).getTime() - traceStart
              const leftPct = Math.max(0, (spanStart / (traceDuration / 1_000_000)) * 100)
              const widthPct = Math.max(0.5, (span.duration / traceDuration) * 100)
              const depth = getDepth(span, spans)

              return (
                <div key={span.spanId} className="flex items-center gap-2 text-xs">
                  <div className="w-48 truncate shrink-0" style={{ paddingLeft: `${depth * 16}px` }}>
                    {span.spanName}
                  </div>
                  <div className="flex-1 h-6 bg-muted rounded relative">
                    <div
                      className={cn(
                        'absolute h-full rounded',
                        span.statusCode === 'ERROR' ? 'bg-destructive/60' : 'bg-primary/60'
                      )}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%`, minWidth: '2px' }}
                    />
                  </div>
                  <div className="w-20 text-right shrink-0 font-mono">
                    {formatDuration(span.duration)}
                  </div>
                  <Badge
                    variant={span.statusCode === 'ERROR' ? 'destructive' : 'secondary'}
                    className="text-[10px] shrink-0"
                  >
                    {span.statusCode || 'UNSET'}
                  </Badge>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Span details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {spans.slice(0, 10).map((span) => (
          <Card key={span.spanId}>
            <CardHeader className="py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">{span.spanName}</CardTitle>
                <span className={cn('text-xs', getStatusColor(span.statusCode || 'UNSET'))}>
                  {span.statusCode || 'UNSET'}
                </span>
              </div>
            </CardHeader>
            <CardContent className="py-2 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-mono">{formatDuration(span.duration)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kind</span>
                <span>{span.spanKind || 'INTERNAL'}</span>
              </div>
              {span.spanAttributes && Object.keys(span.spanAttributes).length > 0 && (
                <div className="pt-2 border-t mt-2">
                  <p className="text-muted-foreground mb-1">Attributes</p>
                  {Object.entries(span.spanAttributes).slice(0, 5).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <span className="text-muted-foreground truncate">{k}</span>
                      <span className="truncate max-w-[200px] font-mono">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function getDepth(span: Span, allSpans: Span[]): number {
  let depth = 0
  let current = span
  while (current.parentSpanId) {
    const parent = allSpans.find((s) => s.spanId === current.parentSpanId)
    if (!parent) break
    depth++
    current = parent
  }
  return depth
}
