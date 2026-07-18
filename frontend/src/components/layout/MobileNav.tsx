import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Activity, BarChart3, FileText, MessageSquare } from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/traces', icon: Activity, label: 'Traces' },
  { to: '/metrics', icon: BarChart3, label: 'Metrics' },
  { to: '/logs', icon: FileText, label: 'Logs' },
  { to: '/sessions', icon: MessageSquare, label: 'Sessions' },
]

export function MobileNav() {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t bg-background">
      <div className="flex items-center justify-around py-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-1 px-3 py-1 text-xs',
                isActive ? 'text-primary font-medium' : 'text-muted-foreground'
              )
            }
          >
            <item.icon className="h-5 w-5" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
