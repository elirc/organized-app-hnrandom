import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { fetchModelComparison } from '@/lib/api'
import { getTimeRangeParams } from '@/lib/timeUtils'
import { formatNumber, formatCost } from '@/lib/utils'
import type { ModelComparisonEntry, TimeRange } from '@/types/telemetry'

interface OutletContext {
  timeRange: TimeRange
}

export default function ModelsPage() {
  const { timeRange } = useOutletContext<OutletContext>()
  const [models, setModels] = useState<ModelComparisonEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const { from, to } = getTimeRangeParams(timeRange)
    setLoading(true)
    fetchModelComparison({ from, to })
      .then((res) => {
        setModels(res.models || [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [timeRange])

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Model Comparison</h1>
        <span className="text-sm text-muted-foreground">{models.length} models</span>
      </div>

      {models.length === 0 ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            No model data available for this time range
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {models.map((model) => (
            <Card key={`${model.model}-${model.serviceName}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{model.model}</CardTitle>
                  <Badge variant="outline" className="text-xs">{model.serviceName}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Cost</span>
                  <span className="font-medium">{formatCost(model.totalCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Tokens</span>
                  <span className="font-mono">{formatNumber(model.totalTokens)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Input / Output</span>
                  <span className="font-mono">
                    {formatNumber(model.inputTokens)} / {formatNumber(model.outputTokens)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Requests</span>
                  <span>{formatNumber(model.requestCount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Latency</span>
                  <span className="font-mono">{model.avgLatencyMs.toFixed(0)}ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Error Rate</span>
                  <span className={model.errorRate > 5 ? 'text-destructive' : ''}>
                    {model.errorRate.toFixed(1)}%
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
