import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { MetricLineChart } from '@/components/charts'
import { fetchMetricNames, fetchMetricSeries, fetchServices } from '@/lib/api'
import { getTimeRangeParams, getIntervalForRange } from '@/lib/timeUtils'
import type { TimeSeries, TimeRange } from '@/types/telemetry'

interface OutletContext {
  timeRange: TimeRange
}

export default function MetricsPage() {
  const { timeRange } = useOutletContext<OutletContext>()
  const [metricNames, setMetricNames] = useState<string[]>([])
  const [selectedMetric, setSelectedMetric] = useState('')
  const [series, setSeries] = useState<TimeSeries[]>([])
  const [services, setServices] = useState<string[]>([])
  const [serviceFilter, setServiceFilter] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([fetchMetricNames(), fetchServices()]).then(([names, svc]) => {
      setMetricNames(names.names || [])
      setServices(svc.services || [])
      if (names.names?.length > 0 && !selectedMetric) {
        setSelectedMetric(names.names[0])
      }
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!selectedMetric) return
    const { from, to } = getTimeRangeParams(timeRange)
    const interval = getIntervalForRange(timeRange)

    fetchMetricSeries({ name: selectedMetric, service: serviceFilter, from, to, interval })
      .then((res) => setSeries(res.series || []))
  }, [selectedMetric, serviceFilter, timeRange])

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
        <h1 className="text-2xl font-bold">Metrics</h1>
      </div>

      <div className="flex gap-2 flex-wrap">
        <select
          value={selectedMetric}
          onChange={(e) => setSelectedMetric(e.target.value)}
          className="h-9 rounded-md border bg-transparent px-3 text-sm min-w-[250px]"
        >
          {metricNames.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="h-9 rounded-md border bg-transparent px-3 text-sm"
        >
          <option value="">All services</option>
          {services.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{selectedMetric}</CardTitle>
        </CardHeader>
        <CardContent>
          <MetricLineChart series={series} height={400} />
        </CardContent>
      </Card>

      {/* Metric names list */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Available Metrics ({metricNames.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1">
            {metricNames.map((name) => (
              <button
                key={name}
                onClick={() => setSelectedMetric(name)}
                className={`text-left px-3 py-2 rounded text-sm hover:bg-muted transition-colors ${
                  name === selectedMetric ? 'bg-muted font-medium' : ''
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
