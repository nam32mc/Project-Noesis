import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, appendFileSync } from 'fs'

class Logger {
  private logPath: string | null = null

  private getLogPath(): string {
    if (!this.logPath) {
      const logsDir = join(app.getPath('userData'), 'logs')
      if (!existsSync(logsDir)) {
        mkdirSync(logsDir, { recursive: true })
      }
      this.logPath = join(logsDir, 'app.log')
    }
    return this.logPath
  }

  private write(level: string, msg: string, err?: unknown): void {
    const time = new Date().toISOString()
    const errMsg =
      err instanceof Error
        ? ` | Error: ${err.message}\n${err.stack}`
        : err
          ? ` | Error: ${String(err)}`
          : ''
    const line = `[${time}] [${level}] ${msg}${errMsg}\n`

    try {
      appendFileSync(this.getLogPath(), line, 'utf-8')
    } catch {
      // fallback
    }

    if (process.env.NODE_ENV !== 'production') {
      if (level === 'ERROR') {
        console.error(line.trim())
      } else if (level === 'WARN') {
        console.warn(line.trim())
      } else {
        console.log(line.trim())
      }
    }
  }

  info(msg: string): void {
    this.write('INFO', msg)
  }

  warn(msg: string, err?: unknown): void {
    this.write('WARN', msg, err)
  }

  error(msg: string, err?: unknown): void {
    this.write('ERROR', msg, err)
  }
}

export const logger = new Logger()
