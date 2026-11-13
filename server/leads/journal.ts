import { randomBytes } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { LeadRecord, Logger } from './types'

// <время создания>_<id>.json: имена сортируются по времени, очистке не нужно читать файлы с персональными данными
const FILE_NAME = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z)_([\w-]+)\.json(\.[\da-f]+\.tmp)?$/

function stampOf(date: Date | string): string {
  return (typeof date === 'string' ? date : date.toISOString()).replace(/[:.]/g, '-')
}

function isLeadRecord(value: unknown): value is LeadRecord {
  const record = value as Partial<LeadRecord> | null
  return typeof record?.id === 'string' && typeof record.createdAt === 'string'
    && typeof record.lead === 'object' && typeof record.delivery === 'object'
}

async function listNames(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).sort()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export interface LeadJournal {
  readonly dir: string
  ensureDir: () => Promise<void>
  write: (record: LeadRecord) => Promise<void>
  list: () => Promise<LeadRecord[]>
  read: (id: string) => Promise<LeadRecord | undefined>
  /** Удаляет заявки, созданные раньше `before`; возвращает их id */
  purge: (before: Date) => Promise<string[]>
}

export function createLeadJournal(dir: string, log: Logger = console): LeadJournal {
  async function ensureDir() {
    await mkdir(dir, { recursive: true, mode: 0o700 })
  }

  return {
    dir,
    ensureDir,

    async write(record) {
      await ensureDir()
      const file = join(dir, `${stampOf(record.createdAt)}_${record.id}.json`)
      const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`
      await writeFile(temp, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 })
      try {
        await rename(temp, file)
      } catch (error) {
        await rm(temp, { force: true })
        throw error
      }
    },

    async list() {
      const records: LeadRecord[] = []
      for (const name of await listNames(dir)) {
        const match = FILE_NAME.exec(name)
        if (!match || match[3]) continue
        try {
          const record: unknown = JSON.parse(await readFile(join(dir, name), 'utf8'))
          if (isLeadRecord(record)) records.push(record)
          else log.warn(`[leads] ${name}: не похоже на заявку, пропускаю`)
        } catch (error) {
          log.warn(`[leads] ${name}: не читается (${(error as Error).message}), пропускаю`)
        }
      }
      return records
    },

    async read(id) {
      const name = (await listNames(dir)).find((name) => {
        const match = FILE_NAME.exec(name)
        return match?.[2] === id && !match[3]
      })
      if (!name) return undefined
      let text: string
      try {
        text = await readFile(join(dir, name), 'utf8')
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
        throw error
      }
      const record: unknown = JSON.parse(text)
      return isLeadRecord(record) ? record : undefined
    },

    async purge(before) {
      const cutoff = stampOf(before)
      const removed: string[] = []
      for (const name of await listNames(dir)) {
        const match = FILE_NAME.exec(name)
        if (!match || match[1]! >= cutoff) continue
        await rm(join(dir, name), { force: true })
        if (!match[3]) removed.push(match[2]!)
      }
      return removed
    },
  }
}
