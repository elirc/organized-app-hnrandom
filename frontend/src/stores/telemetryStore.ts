import { create } from 'zustand'
import type { Span, LogRecord, MetricDataPoint, BudgetAlert } from '@/types/telemetry'

interface TelemetryState {
  recentTraces: Span[]
  recentLogs: LogRecord[]
  recentMetrics: MetricDataPoint[]
  budgetAlerts: BudgetAlert[]
  isConnected: boolean

  addTraces: (traces: Span[]) => void
  addLogs: (logs: LogRecord[]) => void
  addMetrics: (metrics: MetricDataPoint[]) => void
  addBudgetAlert: (alert: BudgetAlert) => void
  dismissBudgetAlert: (budgetId: string) => void
  setConnected: (connected: boolean) => void
  clearAll: () => void
}

const MAX_BUFFER = 500

export const useTelemetryStore = create<TelemetryState>((set) => ({
  recentTraces: [],
  recentLogs: [],
  recentMetrics: [],
  budgetAlerts: [],
  isConnected: false,

  addTraces: (traces) =>
    set((state) => ({
      recentTraces: [...traces, ...state.recentTraces].slice(0, MAX_BUFFER),
    })),

  addLogs: (logs) =>
    set((state) => ({
      recentLogs: [...logs, ...state.recentLogs].slice(0, MAX_BUFFER),
    })),

  addMetrics: (metrics) =>
    set((state) => ({
      recentMetrics: [...metrics, ...state.recentMetrics].slice(0, MAX_BUFFER),
    })),

  addBudgetAlert: (alert) =>
    set((state) => ({
      budgetAlerts: [alert, ...state.budgetAlerts.filter((a) => a.budgetId !== alert.budgetId)],
    })),

  dismissBudgetAlert: (budgetId) =>
    set((state) => ({
      budgetAlerts: state.budgetAlerts.filter((a) => a.budgetId !== budgetId),
    })),

  setConnected: (connected) => set({ isConnected: connected }),

  clearAll: () =>
    set({
      recentTraces: [],
      recentLogs: [],
      recentMetrics: [],
      budgetAlerts: [],
    }),
}))
