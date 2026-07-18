import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { MobileNav } from './MobileNav'
import { useTimeSelection } from '@/hooks/useTimeSelection'
import { useWebSocket } from '@/hooks/useWebSocket'

export function Layout() {
  useWebSocket()
  const { timeRange, setTimeRange, customFrom, setCustomFrom, customTo, setCustomTo } = useTimeSelection()

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
          customFrom={customFrom}
          customTo={customTo}
          onCustomFromChange={setCustomFrom}
          onCustomToChange={setCustomTo}
        />
        <main className="flex-1 overflow-auto p-4 md:p-6">
          <Outlet context={{ timeRange, customFrom, customTo }} />
        </main>
        <MobileNav />
      </div>
    </div>
  )
}
