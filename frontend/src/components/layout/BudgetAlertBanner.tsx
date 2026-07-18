import { AlertTriangle, X } from 'lucide-react'
import { useTelemetryStore } from '@/stores/telemetryStore'
import { formatCost } from '@/lib/utils'

export function BudgetAlertBanner() {
  const alerts = useTelemetryStore((s) => s.budgetAlerts)
  const dismiss = useTelemetryStore((s) => s.dismissBudgetAlert)

  if (alerts.length === 0) return null

  return (
    <div className="space-y-0">
      {alerts.map((alert) => (
        <div
          key={alert.budgetId}
          className="flex items-center justify-between bg-destructive/10 border-b border-destructive/20 px-4 py-2 text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span>
              <strong>{alert.service}</strong> {alert.period} budget: {formatCost(alert.currentSpend)} of{' '}
              {formatCost(alert.limitUsd)} ({alert.percentUsed.toFixed(0)}% used)
            </span>
          </div>
          <button onClick={() => dismiss(alert.budgetId)} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
