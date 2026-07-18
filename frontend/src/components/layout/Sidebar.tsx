import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Activity,
  BarChart3,
  FileText,
  MessageSquare,
  Layers,
  Settings,
  DollarSign,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/traces', icon: Activity, label: 'Traces' },
  { to: '/metrics', icon: BarChart3, label: 'Metrics' },
  { to: '/logs', icon: FileText, label: 'Logs' },
  { to: '/sessions', icon: MessageSquare, label: 'Sessions' },
  { to: '/models', icon: Layers, label: 'Models' },
  { to: '/budgets', icon: DollarSign, label: 'Budgets' },
]

interface SidebarProps {
  collapsed?: boolean
}

export function Sidebar({ collapsed }: SidebarProps) {
  return (
    <aside
      className={cn(
        'hidden md:flex flex-col border-r bg-sidebar-background transition-all duration-300',
        collapsed ? 'w-16' : 'w-56'
      )}
    >
      <div className="flex h-14 items-center border-b px-4">
        {!collapsed && (
          <span className="font-semibold text-sidebar-foreground">AI Observer</span>
        )}
        {collapsed && (
          <Settings className="h-5 w-5 text-sidebar-foreground mx-auto" />
        )}
      </div>
      <ScrollArea className="flex-1 py-2">
        <nav className="flex flex-col gap-1 px-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </ScrollArea>
    </aside>
  )
}
