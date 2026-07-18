import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface CommandItem {
  id: string
  label: string
  shortcut?: string
  action: () => void
}

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  const items: CommandItem[] = [
    { id: 'dashboard', label: 'Go to Dashboard', shortcut: 'G D', action: () => navigate('/') },
    { id: 'traces', label: 'Go to Traces', shortcut: 'G T', action: () => navigate('/traces') },
    { id: 'metrics', label: 'Go to Metrics', shortcut: 'G M', action: () => navigate('/metrics') },
    { id: 'logs', label: 'Go to Logs', shortcut: 'G L', action: () => navigate('/logs') },
    { id: 'sessions', label: 'Go to Sessions', shortcut: 'G S', action: () => navigate('/sessions') },
    { id: 'models', label: 'Go to Models', shortcut: 'G O', action: () => navigate('/models') },
    { id: 'budgets', label: 'Go to Budgets', shortcut: 'G B', action: () => navigate('/budgets') },
  ]

  const filteredItems = items.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase())
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
      if (e.key === 'Escape') {
        setOpen(false)
      }
    },
    []
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const handleSelect = (item: CommandItem) => {
    item.action()
    setOpen(false)
    setSearch('')
  }

  return (
    <>
      <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" onClick={() => setOpen(true)}>
        <Command className="h-3 w-3" />
        <span className="hidden sm:inline">Command</span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
          <span className="text-xs">Ctrl</span>K
        </kbd>
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            className="fixed left-1/2 top-1/4 z-50 w-full max-w-lg -translate-x-1/2 rounded-xl border bg-popover p-0 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              placeholder="Type a command or search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border-b bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredItems.length > 0) {
                  handleSelect(filteredItems[0])
                }
              }}
            />
            <div className="max-h-64 overflow-y-auto p-2">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-accent"
                >
                  <span>{item.label}</span>
                  {item.shortcut && (
                    <kbd className="text-xs text-muted-foreground">{item.shortcut}</kbd>
                  )}
                </button>
              ))}
              {filteredItems.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">No results found.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
