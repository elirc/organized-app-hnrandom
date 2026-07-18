import { create } from 'zustand'
import type { Dashboard, Widget, DashboardPreset } from '@/types/dashboard'
import * as api from '@/lib/api'

interface DashboardState {
  dashboards: Dashboard[]
  currentDashboard: Dashboard | null
  isLoading: boolean
  error: string | null

  fetchDashboards: () => Promise<void>
  fetchDefaultDashboard: () => Promise<void>
  fetchDashboard: (id: string) => Promise<void>
  createDashboard: (name: string, description?: string) => Promise<Dashboard>
  deleteDashboard: (id: string) => Promise<void>
  setDefault: (id: string) => Promise<void>
  addWidget: (dashboardId: string, widget: Omit<Widget, 'id' | 'dashboardId' | 'createdAt' | 'updatedAt'>) => Promise<void>
  removeWidget: (dashboardId: string, widgetId: string) => Promise<void>
  applyPreset: (dashboardId: string, preset: DashboardPreset) => Promise<void>
}

const OVERVIEW_WIDGETS = [
  { widgetType: 'metric_chart', title: 'Cost Trend', gridColumn: 1, gridRow: 1, colSpan: 2, rowSpan: 1, config: { metricName: 'claude_code.cost.usage', chartType: 'line' } },
  { widgetType: 'metric_value', title: 'Total Tokens', gridColumn: 3, gridRow: 1, colSpan: 1, rowSpan: 1, config: { metricName: 'claude_code.token.usage', aggregate: true } },
  { widgetType: 'stats', title: 'Session Count', gridColumn: 4, gridRow: 1, colSpan: 1, rowSpan: 1, config: {} },
  { widgetType: 'metric_chart', title: 'Token Usage', gridColumn: 1, gridRow: 2, colSpan: 2, rowSpan: 1, config: { metricName: 'claude_code.token.usage', chartType: 'bar' } },
  { widgetType: 'recent_traces', title: 'Recent Traces', gridColumn: 3, gridRow: 2, colSpan: 2, rowSpan: 1, config: {} },
]

const PERFORMANCE_WIDGETS = [
  { widgetType: 'metric_chart', title: 'API Latency P50/P95', gridColumn: 1, gridRow: 1, colSpan: 2, rowSpan: 1, config: { metricName: 'api.request.latency', chartType: 'line' } },
  { widgetType: 'metric_chart', title: 'Tool Execution Time', gridColumn: 3, gridRow: 1, colSpan: 2, rowSpan: 1, config: { metricName: 'tool.call.latency', chartType: 'line' } },
  { widgetType: 'metric_chart', title: 'Startup Duration', gridColumn: 1, gridRow: 2, colSpan: 2, rowSpan: 1, config: { metricName: 'startup.duration', chartType: 'bar' } },
  { widgetType: 'metric_value', title: 'Avg Response Time', gridColumn: 3, gridRow: 2, colSpan: 1, rowSpan: 1, config: { metricName: 'api.request.latency', aggregate: true } },
]

const DEBUG_WIDGETS = [
  { widgetType: 'metric_chart', title: 'Error Rate', gridColumn: 1, gridRow: 1, colSpan: 2, rowSpan: 1, config: { metricName: 'error.count', chartType: 'line' } },
  { widgetType: 'recent_traces', title: 'Failed Traces', gridColumn: 3, gridRow: 1, colSpan: 2, rowSpan: 1, config: { statusFilter: 'ERROR' } },
  { widgetType: 'active_services', title: 'Active Services', gridColumn: 1, gridRow: 2, colSpan: 1, rowSpan: 1, config: {} },
]

export const useDashboardStore = create<DashboardState>((set, get) => ({
  dashboards: [],
  currentDashboard: null,
  isLoading: false,
  error: null,

  fetchDashboards: async () => {
    set({ isLoading: true, error: null })
    try {
      const dashboards = await api.fetchDashboards()
      set({ dashboards, isLoading: false })
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false })
    }
  },

  fetchDefaultDashboard: async () => {
    set({ isLoading: true, error: null })
    try {
      const dashboard = await api.fetchDefaultDashboard()
      set({ currentDashboard: dashboard, isLoading: false })
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false })
    }
  },

  fetchDashboard: async (id: string) => {
    set({ isLoading: true, error: null })
    try {
      const dashboard = await api.fetchDashboard(id)
      set({ currentDashboard: dashboard, isLoading: false })
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false })
    }
  },

  createDashboard: async (name: string, description?: string) => {
    const dashboard = await api.createDashboard({ name, description })
    set((state) => ({ dashboards: [...state.dashboards, dashboard] }))
    return dashboard
  },

  deleteDashboard: async (id: string) => {
    await api.deleteDashboard(id)
    set((state) => ({
      dashboards: state.dashboards.filter((d) => d.id !== id),
      currentDashboard: state.currentDashboard?.id === id ? null : state.currentDashboard,
    }))
  },

  setDefault: async (id: string) => {
    await api.setDefaultDashboard(id)
    set((state) => ({
      dashboards: state.dashboards.map((d) => ({ ...d, isDefault: d.id === id })),
    }))
  },

  addWidget: async (dashboardId, widget) => {
    await api.createWidget(dashboardId, {
      widgetType: widget.widgetType,
      title: widget.title,
      gridColumn: widget.gridColumn,
      gridRow: widget.gridRow,
      colSpan: widget.colSpan,
      rowSpan: widget.rowSpan,
      config: widget.config,
    })
    await get().fetchDashboard(dashboardId)
  },

  removeWidget: async (dashboardId, widgetId) => {
    await api.deleteWidget(dashboardId, widgetId)
    set((state) => ({
      currentDashboard: state.currentDashboard
        ? {
            ...state.currentDashboard,
            widgets: state.currentDashboard.widgets?.filter((w) => w.id !== widgetId),
          }
        : null,
    }))
  },

  applyPreset: async (dashboardId, preset) => {
    const widgets = preset === 'overview' ? OVERVIEW_WIDGETS : preset === 'performance' ? PERFORMANCE_WIDGETS : DEBUG_WIDGETS
    for (const widget of widgets) {
      await api.createWidget(dashboardId, widget)
    }
    await get().fetchDashboard(dashboardId)
  },
}))
