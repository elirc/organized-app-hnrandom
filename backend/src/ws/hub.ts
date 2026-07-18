import { IncomingMessage } from 'node:http'
import { Duplex } from 'node:stream'
import { WebSocketServer, type RawData } from 'ws'
import type { Logger } from '../logger.js'

export class WebSocketHub {
  private readonly wss: WebSocketServer
  private readonly logger: Logger

  constructor(logger: Logger) {
    this.logger = logger
    this.wss = new WebSocketServer({ noServer: true })
    this.wss.on('connection', (socket) => {
      this.logger.debug('websocket client connected', { clients: this.wss.clients.size })
      socket.on('message', (_data: RawData) => {
        // Client messages are currently ignored.
      })
      socket.on('close', () => {
        this.logger.debug('websocket client disconnected', { clients: this.wss.clients.size })
      })
    })
  }

  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
    this.wss.handleUpgrade(request, socket, head, (ws) => {
      this.wss.emit('connection', ws, request)
    })
  }

  broadcast(data: unknown): void {
    const payload = JSON.stringify(data)
    for (const client of this.wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload)
      }
    }
  }

  count(): number {
    return this.wss.clients.size
  }
}
