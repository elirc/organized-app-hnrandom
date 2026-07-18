import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchSessionTranscript } from '@/lib/api'
import { formatCost } from '@/lib/utils'
import type { TranscriptResponse } from '@/types/telemetry'
import { ArrowLeft, User, Bot, Wrench } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function SessionTranscriptPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const [transcript, setTranscript] = useState<TranscriptResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!sessionId) return
    setLoading(true)
    fetchSessionTranscript(sessionId)
      .then(setTranscript)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sessionId])

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  if (!transcript) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        Session not found
      </div>
    )
  }

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'user': return <User className="h-4 w-4" />
      case 'assistant': return <Bot className="h-4 w-4" />
      case 'tool_use': case 'tool_result': return <Wrench className="h-4 w-4" />
      default: return null
    }
  }

  const getRoleBg = (role: string) => {
    switch (role) {
      case 'user': return 'bg-blue-500/10 border-blue-500/20'
      case 'assistant': return 'bg-purple-500/10 border-purple-500/20'
      case 'tool_use': case 'tool_result': return 'bg-orange-500/10 border-orange-500/20'
      default: return 'bg-muted'
    }
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <Link to="/sessions" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold">Session Transcript</h1>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline">{transcript.serviceName}</Badge>
            <span className="text-xs text-muted-foreground font-mono">{transcript.sessionId}</span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {transcript.messages.map((msg, i) => (
          <Card key={i} className={cn('border', getRoleBg(msg.role))}>
            <CardHeader className="py-2 px-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getRoleIcon(msg.role)}
                  <span className="text-sm font-medium capitalize">{msg.role}</span>
                  {msg.toolName && <Badge variant="secondary" className="text-xs">{msg.toolName}</Badge>}
                  {msg.model && <span className="text-xs text-muted-foreground">{msg.model}</span>}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {(msg.costUsd ?? 0) > 0 && <span>{formatCost(msg.costUsd ?? 0)}</span>}
                  {(msg.durationMs ?? 0) > 0 && <span>{msg.durationMs}ms</span>}
                  <span>{new Date(msg.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="py-2 px-4">
              <div className="text-sm whitespace-pre-wrap break-words">{msg.content}</div>
              {msg.toolInput && (
                <details className="mt-2">
                  <summary className="text-xs text-muted-foreground cursor-pointer">Tool Input</summary>
                  <pre className="mt-1 text-xs bg-muted p-2 rounded overflow-x-auto">{msg.toolInput}</pre>
                </details>
              )}
              {msg.toolOutput && (
                <details className="mt-2">
                  <summary className="text-xs text-muted-foreground cursor-pointer">Tool Output</summary>
                  <pre className="mt-1 text-xs bg-muted p-2 rounded overflow-x-auto max-h-48 overflow-y-auto">{msg.toolOutput}</pre>
                </details>
              )}
              {((msg.inputTokens ?? 0) > 0 || (msg.outputTokens ?? 0) > 0) && (
                <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                  {(msg.inputTokens ?? 0) > 0 && <span>In: {msg.inputTokens}</span>}
                  {(msg.outputTokens ?? 0) > 0 && <span>Out: {msg.outputTokens}</span>}
                  {(msg.cacheRead ?? 0) > 0 && <span>Cache R: {msg.cacheRead}</span>}
                  {(msg.cacheWrite ?? 0) > 0 && <span>Cache W: {msg.cacheWrite}</span>}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
