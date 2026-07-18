import type { AppConfig } from './config.js'

const levels = ['debug', 'info', 'warn', 'error'] as const

type Level = (typeof levels)[number]

export class Logger {
  private readonly minLevelIndex: number

  constructor(level: Level) {
    this.minLevelIndex = levels.indexOf(level)
  }

  private shouldLog(level: Level): boolean {
    return levels.indexOf(level) >= this.minLevelIndex
  }

  private write(level: Level, message: string, extra?: Record<string, unknown>): void {
    if (!this.shouldLog(level)) return
    const payload: Record<string, unknown> = {
      level,
      time: new Date().toISOString(),
      message,
      ...extra,
    }
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(payload))
  }

  debug(message: string, extra?: Record<string, unknown>): void {
    this.write('debug', message, extra)
  }

  info(message: string, extra?: Record<string, unknown>): void {
    this.write('info', message, extra)
  }

  warn(message: string, extra?: Record<string, unknown>): void {
    this.write('warn', message, extra)
  }

  error(message: string, extra?: Record<string, unknown>): void {
    this.write('error', message, extra)
  }
}

export function createLogger(config: AppConfig): Logger {
  return new Logger(config.logLevel)
}