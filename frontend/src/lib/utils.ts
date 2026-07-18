import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(nanoseconds: number): string {
  if (nanoseconds < 1000) return `${nanoseconds}ns`
  if (nanoseconds < 1_000_000) return `${(nanoseconds / 1000).toFixed(1)}us`
  if (nanoseconds < 1_000_000_000) return `${(nanoseconds / 1_000_000).toFixed(1)}ms`
  return `${(nanoseconds / 1_000_000_000).toFixed(2)}s`
}

export function formatCost(usd: number): string {
  if (usd < 0.01) return `$${usd.toFixed(4)}`
  if (usd < 1) return `$${usd.toFixed(3)}`
  return `$${usd.toFixed(2)}`
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toLocaleString()
}

export function formatTimestamp(ts: string): string {
  return new Date(ts).toLocaleString()
}

export function getServiceColor(service: string): string {
  const colors: Record<string, string> = {
    'claude-code': 'hsl(262, 83%, 58%)',
    'gemini-cli': 'hsl(210, 100%, 50%)',
    'codex_cli_rs': 'hsl(142, 76%, 36%)',
  }
  return colors[service] || 'hsl(0, 0%, 50%)'
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'OK': return 'text-green-600 dark:text-green-400'
    case 'ERROR': return 'text-red-600 dark:text-red-400'
    default: return 'text-muted-foreground'
  }
}
