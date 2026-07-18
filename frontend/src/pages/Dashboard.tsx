import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { MetricLineChart, MetricBarChart } from '@/components/charts'
import { fetchStats, fetchForecast, fetchBatchMetricSeries } from '@/lib/api'
import { getTimeRangeParams, getIntervalForRange } from '@/lib/timeUtils'
import { formatNumber, formatCost } from '@/lib/utils'
import type { StatsResponse, TimeSeriesResponse, ForecastResponse, TimeRange } from '@/types/telemetry'
import { Activity, BarChart3, FileText, DollarSign, TrendingUp } from 'lucide-react'
import type { DashboardPreset } from '@/types/dashboard'

interface OutletContext {
  timeRange: TimeRange
  customFrom?: Date
  customTo?: Date
}

export default function Dashboard() {
  const { timeRange } = useOutletContext<OutletContext>()
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [costSeries, setCostSeries] = useState<TimeSeriesResponse | null>(null)
  const [tokenSeries, setTokenSeries] = useState<TimeSeriesResponse | null>(null)
  const [forecast, setForecast] = useState<ForecastResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [activePreset, setActivePreset] = useState<DashboardPreset>('overview')

  useEffect(() => {
    const { from, to } = getTimeRangeParams(timeRange)
    const interval = getIntervalForRange(timeRange)

    setLoading(true)
    Promise.all([
      fetchStats(),
      fetchBatchMetricSeries({
        from,
        to,
        interval,
        queries: [
          { id: 'cost', name: 'claude_code.cost.usage' },
          { id: 'tokens', name: 'claude_code.token.usage' },
        ],
      }),
      fetchForecast().catch(() => null),
    ]).then(([statsData, batchData, forecastData]) => {
      setStats(statsData)
      const costResult = batchData.results.find((r) => r.id === 'cost')
      const tokenResult = batchData.results.find((r) => r.id === 'tokens')
      if (costResult?.success) setCostSeries({ series: costResult.series || [] })
      if (tokenResult?.success) setTokenSeries({ series: tokenResult.series || [] })
      setForecast(forecastData)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [timeRange])

  const presets: { id: DashboardPreset; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'performance', label: 'Performance' },
    { id: 'debug', label: 'Debug' },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex gap-1">
          {presets.map((p) => (
            <Button
              key={p.id}
              variant={activePreset === p.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActivePreset(p.id)}
            >
              {p.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Traces</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(stats?.traceCount || 0)}</div>
            <p className="text-xs text-muted-foreground">{stats?.spanCount || 0} spans</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Metrics</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(stats?.metricCount || 0)}</div>
            <p className="text-xs text-muted-foreground">{stats?.serviceCount || 0} services</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Logs</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(stats?.logCount || 0)}</div>
            <p className="text-xs text-muted-foreground">{(stats?.errorRate || 0).toFixed(1)}% error rate</p>
          </CardContent>
        </Card>
        {forecast ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Projected Cost</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCost(forecast.projectedTotal)}</div>
              <p className="text-xs text-muted-foreground">
                {formatCost(forecast.dailyAverage)}/day avg, {forecast.daysRemaining}d left
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Services</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.serviceCount || 0}</div>
              <p className="text-xs text-muted-foreground">{stats?.services?.join(', ') || 'None'}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cost Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <MetricLineChart series={costSeries?.series || []} height={250} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Token Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <MetricBarChart series={tokenSeries?.series || []} height={250} stacked />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
