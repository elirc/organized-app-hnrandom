export interface Dashboard {
  id: string
  name: string
  description?: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
  widgets?: Widget[]
}

export interface Widget {
  id: string
  dashboardId: string
  widgetType: string
  title: string
  gridColumn: number
  gridRow: number
  colSpan: number
  rowSpan: number
  config?: WidgetConfig
  createdAt: string
  updatedAt: string
}

export interface WidgetConfig {
  metricName?: string
  service?: string
  aggregate?: boolean
  interval?: number
  chartType?: string
  breakdownAttribute?: string
  breakdownValues?: string[]
  [key: string]: unknown
}

export interface CreateDashboardRequest {
  name: string
  description?: string
}

export interface CreateWidgetRequest {
  widgetType: string
  title: string
  gridColumn: number
  gridRow: number
  colSpan?: number
  rowSpan?: number
  config?: WidgetConfig
}

export interface UpdateWidgetPositionRequest {
  id: string
  gridColumn: number
  gridRow: number
  colSpan: number
  rowSpan: number
}

export type DashboardPreset = 'overview' | 'performance' | 'debug'
