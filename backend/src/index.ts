import { createServer } from 'node:http'
import path from 'node:path'
import { existsSync } from 'node:fs'
import express from 'express'
import cors from 'cors'

import { createApiRouter } from './api/routes.js'
import { loadConfig } from './config.js'
import { DuckDBClient } from './db/client.js'
import { createLogger } from './logger.js'
import { createOtlpRouter } from './otlp/routes.js'
import { TelemetryStore } from './services/store.js'
import { WebSocketHub } from './ws/hub.js'

async function main(): Promise<void> {
  const config = loadConfig()
  const logger = createLogger(config)

  const db = new DuckDBClient(config.databasePath)
  await db.init()
  const store = new TelemetryStore(db)
  const hub = new WebSocketHub(logger)

  const apiApp = express()
  apiApp.disable('x-powered-by')
  apiApp.use(cors({
    origin: [config.frontendUrl, /http:\/\/localhost:.*/, /https:\/\/localhost:.*/],
    credentials: true,
  }))
  apiApp.use(express.json({ limit: '10mb' }))

  const apiRouter = createApiRouter(store, hub, logger)
  apiApp.use('/api', apiRouter)
  apiApp.use('/api/v1', apiRouter)

  const publicDir = path.resolve(process.cwd(), 'public')
  if (existsSync(publicDir)) {
    apiApp.use(express.static(publicDir))
    apiApp.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next()
        return
      }
      res.sendFile(path.join(publicDir, 'index.html'))
    })
  } else {
    apiApp.get('/', (_req, res) => {
      res.status(200).send('AI Observer backend is running. Build frontend to serve UI.')
    })
  }

  const otlpApp = express()
  otlpApp.disable('x-powered-by')
  otlpApp.use(express.raw({ type: '*/*', limit: '20mb' }))
  otlpApp.use(createOtlpRouter(store, hub, logger))

  const apiServer = createServer(apiApp)
  const otlpServer = createServer(otlpApp)

  apiServer.on('upgrade', (request, socket, head) => {
    if (!request.url || !request.url.startsWith('/ws')) {
      socket.destroy()
      return
    }
    hub.handleUpgrade(request, socket, head)
  })

  const budgetInterval = setInterval(async () => {
    try {
      const alerts = await store.checkBudgetAlerts()
      for (const alert of alerts) {
        hub.broadcast({ type: 'budget_alert', data: alert })
      }
    } catch (error) {
      logger.error('budget check failed', { error: error instanceof Error ? error.message : String(error) })
    }
  }, config.budgetCheckIntervalMs)

  await new Promise<void>((resolve, reject) => {
    apiServer.listen(config.apiPort, () => {
      logger.info('api server listening', { port: config.apiPort })
      resolve()
    })
    apiServer.on('error', reject)
  })

  await new Promise<void>((resolve, reject) => {
    otlpServer.listen(config.otlpPort, () => {
      logger.info('otlp server listening', { port: config.otlpPort })
      resolve()
    })
    otlpServer.on('error', reject)
  })

  const shutdown = async (): Promise<void> => {
    clearInterval(budgetInterval)

    await new Promise<void>((resolve) => {
      apiServer.close(() => resolve())
    })

    await new Promise<void>((resolve) => {
      otlpServer.close(() => resolve())
    })

    await db.close()
    logger.info('shutdown complete')
    process.exit(0)
  }

  process.on('SIGINT', () => {
    void shutdown()
  })
  process.on('SIGTERM', () => {
    void shutdown()
  })
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error)
  process.exit(1)
})