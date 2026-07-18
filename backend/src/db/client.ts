import duckdb from 'duckdb'
import { schemaStatements } from './schema.js'

function normalizeParams(params?: unknown[]): unknown[] {
  if (!params || params.length === 0) return []
  return params.map((value) => {
    if (value instanceof Date) return value.toISOString()
    return value
  })
}

export class DuckDBClient {
  private readonly db: duckdb.Database

  constructor(path: string) {
    this.db = new duckdb.Database(path)
  }

  async init(): Promise<void> {
    for (const statement of schemaStatements) {
      await this.exec(statement)
    }
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err)
        else resolve()
      })
    })
  }

  async exec(sql: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.db.exec(sql, (err) => {
        if (err) reject(err)
        else resolve()
      })
    })
  }

  async run(sql: string, params?: unknown[]): Promise<void> {
    const normalized = normalizeParams(params)
    await new Promise<void>((resolve, reject) => {
      this.db.run(sql, ...normalized, (err: Error | null) => {
        if (err) reject(err)
        else resolve()
      })
    })
  }

  async all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
    const normalized = normalizeParams(params)
    return new Promise<T[]>((resolve, reject) => {
      this.db.all(sql, ...normalized, (err: Error | null, rows: unknown) => {
        if (err) reject(err)
        else resolve(((rows as T[]) ?? []))
      })
    })
  }

  async get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
    const rows = await this.all<T>(sql, params)
    return rows.length > 0 ? rows[0] : null
  }

  async transaction<T>(work: () => Promise<T>): Promise<T> {
    await this.exec('BEGIN TRANSACTION')
    try {
      const result = await work()
      await this.exec('COMMIT')
      return result
    } catch (error) {
      await this.exec('ROLLBACK')
      throw error
    }
  }
}
