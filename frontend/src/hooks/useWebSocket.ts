import { useEffect, useRef, useCallback } from 'react'
import { useTelemetryStore } from '@/stores/telemetryStore'

type WSMessage = {
  type: 'traces' | 'metrics' | 'logs' | 'budget_alert'
  data: unknown
}

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const addTraces = useTelemetryStore((s) => s.addTraces)
  const addMetrics = useTelemetryStore((s) => s.addMetrics)
  const addLogs = useTelemetryStore((s) => s.addLogs)
  const addBudgetAlert = useTelemetryStore((s) => s.addBudgetAlert)

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const ws = new WebSocket(`${protocol}//${host}/ws`)

    ws.onopen = () => {
      console.log('[WS] Connected')
    }

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data)
        switch (msg.type) {
          case 'traces':
            addTraces(msg.data as never[])
            break
          case 'metrics':
            addMetrics(msg.data as never[])
            break
          case 'logs':
            addLogs(msg.data as never[])
            break
          case 'budget_alert':
            addBudgetAlert(msg.data as never)
            break
        }
      } catch (e) {
        console.error('[WS] Parse error:', e)
      }
    }

    ws.onclose = () => {
      console.log('[WS] Disconnected, reconnecting in 3s...')
      reconnectTimeoutRef.current = setTimeout(connect, 3000)
    }

    ws.onerror = (err) => {
      console.error('[WS] Error:', err)
      ws.close()
    }

    wsRef.current = ws
  }, [addTraces, addMetrics, addLogs, addBudgetAlert])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(reconnectTimeoutRef.current)
      wsRef.current?.close()
    }
  }, [connect])

  return wsRef
}
