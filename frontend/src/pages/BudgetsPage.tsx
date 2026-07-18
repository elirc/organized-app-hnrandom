import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchBudgets, createBudget, deleteBudget } from '@/lib/api'
import { formatCost } from '@/lib/utils'
import type { Budget } from '@/types/telemetry'
import { Plus, Trash2, DollarSign } from 'lucide-react'

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [newBudget, setNewBudget] = useState({
    service: 'all',
    period: 'monthly',
    limitUsd: 50,
    alertAtPct: 80,
  })

  const loadBudgets = () => {
    setLoading(true)
    fetchBudgets()
      .then((res) => {
        setBudgets(res.budgets || [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }

  useEffect(() => {
    loadBudgets()
  }, [])

  const handleCreate = async () => {
    await createBudget(newBudget)
    setShowForm(false)
    loadBudgets()
  }

  const handleDelete = async (id: string) => {
    await deleteBudget(id)
    loadBudgets()
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Budget Alerts</h1>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Budget
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Service</label>
                <select
                  value={newBudget.service}
                  onChange={(e) => setNewBudget({ ...newBudget, service: e.target.value })}
                  className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                >
                  <option value="all">All Services</option>
                  <option value="claude-code">Claude Code</option>
                  <option value="gemini-cli">Gemini CLI</option>
                  <option value="codex_cli_rs">Codex CLI</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Period</label>
                <select
                  value={newBudget.period}
                  onChange={(e) => setNewBudget({ ...newBudget, period: e.target.value })}
                  className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Limit (USD)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={newBudget.limitUsd}
                  onChange={(e) => setNewBudget({ ...newBudget, limitUsd: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Alert at %</label>
                <Input
                  type="number"
                  value={newBudget.alertAtPct}
                  onChange={(e) => setNewBudget({ ...newBudget, alertAtPct: parseInt(e.target.value) || 80 })}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={handleCreate}>Create Budget</Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {budgets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <DollarSign className="h-8 w-8 mb-2" />
            <p>No budgets configured</p>
            <p className="text-xs mt-1">Create a budget to get alerts when AI costs cross thresholds</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgets.map((budget) => (
            <Card key={budget.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base capitalize">{budget.service}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs capitalize">{budget.period}</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(budget.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Limit</span>
                  <span className="font-medium">{formatCost(budget.limitUsd)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Alert at</span>
                  <span>{budget.alertAtPct}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="text-xs">{new Date(budget.createdAt).toLocaleDateString()}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
