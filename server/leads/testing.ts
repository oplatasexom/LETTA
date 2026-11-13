// Заготовки для тестов заявок: журнал в памяти и подменённый Bot API
import { vi } from 'vitest'
import type { LeadJournal } from './journal'
import type { TgUpdate, TgUser } from './telegram'
import type { LeadRecord, Logger } from './types'

export const silent: Logger = { info: () => {}, warn: () => {}, error: () => {} }

export function spyLogger() {
  return { info: vi.fn<(message: string) => void>(), warn: vi.fn<(message: string) => void>(), error: vi.fn<(message: string) => void>() }
}

export function memoryJournal(initial: LeadRecord[] = []) {
  const files = new Map(initial.map(record => [record.id, structuredClone(record)]))
  const write = vi.fn(async (record: LeadRecord) => {
    files.set(record.id, structuredClone(record))
  })

  const journal: LeadJournal = {
    dir: 'memory',
    ensureDir: async () => {},
    write,
    list: async () => [...files.values()].map(record => structuredClone(record)),
    read: async (id) => {
      const record = files.get(id)
      return record && structuredClone(record)
    },
    purge: async (before) => {
      const removed = [...files.values()].filter(record => new Date(record.createdAt) < before).map(record => record.id)
      for (const id of removed) files.delete(id)
      return removed
    },
  }
  return { journal, files, write }
}

export function apiReply(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

export const BOT_USER: TgUser = { id: 7000, is_bot: true, first_name: 'LETTA — заявки', username: 'letta_leads_bot' }

export interface BotApiCall {
  method: string
  params: Record<string, unknown>
}

export function fakeBotApi() {
  const calls: BotApiCall[] = []
  const handlers = new Map<string, (params: Record<string, unknown>) => Response | undefined>()
  const wake: (() => void)[] = []
  const polls: (() => void)[] = []
  let pending: TgUpdate[] = []
  let messageId = 100
  let updateId = 1

  const ok = (result: unknown) => apiReply(200, { ok: true, result })

  async function getUpdates(offset: number, signal: AbortSignal | null | undefined) {
    pending = pending.filter(update => update.update_id >= offset)
    for (const resolve of polls.splice(0)) resolve()
    while (!pending.length) {
      await new Promise<void>((resolve, reject) => {
        wake.push(resolve)
        signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
      })
    }
    return [...pending]
  }

  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const method = String(url).slice(String(url).lastIndexOf('/') + 1)
    const params = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    calls.push({ method, params })

    const custom = handlers.get(method)?.(params)
    if (custom) return custom

    switch (method) {
      case 'getMe':
        return ok(BOT_USER)
      case 'sendMessage':
        return ok({ message_id: messageId++, chat: { id: Number(params.chat_id), type: 'supergroup' } })
      case 'getUpdates':
        return ok(await getUpdates(Number(params.offset ?? 0), init?.signal))
      default:
        return ok(true)
    }
  })

  const nextPoll = () => new Promise<void>(resolve => polls.push(resolve))

  return {
    fetch: fetchMock as unknown as typeof fetch,
    calls,
    /** Параметры всех вызовов метода */
    called: (method: string) => calls.filter(call => call.method === method).map(call => call.params),
    on(method: string, handler: (params: Record<string, unknown>) => Response | undefined) {
      handlers.set(method, handler)
    },
    nextPoll,
    async deliver(...updates: Omit<TgUpdate, 'update_id'>[]) {
      const polled = nextPoll()
      pending.push(...updates.map(update => ({ update_id: updateId++, ...update })))
      for (const resolve of wake.splice(0)) resolve()
      await polled
    },
  }
}
