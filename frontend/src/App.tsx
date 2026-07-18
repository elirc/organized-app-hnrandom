import { Routes, Route } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { lazy, Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

const Dashboard = lazy(() => import('@/pages/Dashboard'))
const TracesPage = lazy(() => import('@/pages/TracesPage'))
const TraceDetailPage = lazy(() => import('@/pages/TraceDetailPage'))
const MetricsPage = lazy(() => import('@/pages/MetricsPage'))
const LogsPage = lazy(() => import('@/pages/LogsPage'))
const SessionsPage = lazy(() => import('@/pages/SessionsPage'))
const SessionTranscriptPage = lazy(() => import('@/pages/SessionTranscriptPage'))
const ModelsPage = lazy(() => import('@/pages/ModelsPage'))
const BudgetsPage = lazy(() => import('@/pages/BudgetsPage'))

function PageLoader() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/traces" element={<TracesPage />} />
            <Route path="/traces/:traceId" element={<TraceDetailPage />} />
            <Route path="/metrics" element={<MetricsPage />} />
            <Route path="/logs" element={<LogsPage />} />
            <Route path="/sessions" element={<SessionsPage />} />
            <Route path="/sessions/:sessionId" element={<SessionTranscriptPage />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/budgets" element={<BudgetsPage />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
