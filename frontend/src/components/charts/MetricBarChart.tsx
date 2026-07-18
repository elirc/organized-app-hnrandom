import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import type { TimeSeries } from '@/types/telemetry'
import { formatNumber } from '@/lib/utils'

const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00C49F', '#FFBB28', '#FF8042', '#a4de6c']

interface MetricBarChartProps {
  series: TimeSeries[]
  height?: number
  stacked?: boolean
}

export function MetricBarChart({ series, height = 300, stacked = false }: MetricBarChartProps) {
  if (!series.length) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        No data available
      </div>
    )
  }

  const dataMap = new Map<number, Record<string, number>>()
  series.forEach((s) => {
    const key = s.labels?.type || s.labels?.service || s.name
    s.datapoints.forEach(([ts, value]) => {
      const existing = dataMap.get(ts) || { timestamp: ts }
      existing[key] = value
      dataMap.set(ts, existing)
    })
  })

  const data = Array.from(dataMap.values()).sort((a, b) => (a.timestamp as number) - (b.timestamp as number))
  const keys = series.map((s) => s.labels?.type || s.labels?.service || s.name)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
        <XAxis
          dataKey="timestamp"
          tickFormatter={(ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          className="text-xs"
        />
        <YAxis tickFormatter={formatNumber} className="text-xs" />
        <Tooltip
          labelFormatter={(ts) => new Date(ts as number).toLocaleString()}
          formatter={(value: number) => [formatNumber(value), '']}
          contentStyle={{ backgroundColor: 'var(--color-popover)', border: '1px solid var(--color-border)' }}
        />
        <Legend />
        {keys.map((key, i) => (
          <Bar
            key={key}
            dataKey={key}
            fill={COLORS[i % COLORS.length]}
            stackId={stacked ? 'stack' : undefined}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
