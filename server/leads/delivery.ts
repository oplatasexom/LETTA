import type { LeadJournal } from './journal'
import { DeliveryError, errorMessage } from './types'
import type { ChannelName, LeadChannel, LeadRecord, LeadStore, Logger } from './types'

export const RETRY_DELAYS_MS = [15_000, 60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000, 60 * 60_000]

const DAY_MS = 24 * 60 * 60 * 1000

export interface LeadDeliveryOptions {
  journal: LeadJournal
  channels: LeadChannel[]
  retryDelaysMs?: number[]
  log?: Logger
  /** Заявка дошла до канала, статус записан в журнал */
  onSent?: (record: LeadRecord, channel: ChannelName) => void
}

export interface LeadDelivery extends LeadStore {
  /** Пишет заявку в журнал и ставит отправку в очередь. false — заявка не сохранена и отправлять её некуда */
  submit: (record: LeadRecord) => Promise<boolean>
  /** Подхватывает из журнала недоставленные заявки, возвращает их число */
  resume: () => Promise<number>
  purge: (retentionDays: number, now?: Date) => Promise<number>
  overdue: (now?: number) => number
  stop: () => void
}

export function formatDelay(ms: number): string {
  return ms < 60_000 ? `${Math.round(ms / 1000)} с` : `${Math.round(ms / 60_000)} мин`
}

export function createLeadDelivery({
  journal,
  channels,
  retryDelaysMs = RETRY_DELAYS_MS,
  log = console,
  onSent,
}: LeadDeliveryOptions): LeadDelivery {
  const active = new Map<string, LeadRecord>()
  const queues = new Map<ChannelName, Promise<void>>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const writes = new Map<string, Promise<boolean>>()
  const updates = new Map<string, Promise<unknown>>()
  let stopped = false

  const pendingChannels = (record: LeadRecord) =>
    channels.filter(channel => record.delivery[channel.name]?.status === 'pending')

  const isDelivered = (record: LeadRecord) =>
    Object.values(record.delivery).every(state => state.status !== 'pending')

  function persist(record: LeadRecord): Promise<boolean> {
    const write = (writes.get(record.id) ?? Promise.resolve(true))
      .then(() => journal.write(record))
      .then(() => true, (error) => {
        log.error(`[leads] заявка ${record.id} не записана в журнал: ${errorMessage(error)}`)
        return false
      })
    writes.set(record.id, write)
    void write.then(() => {
      if (writes.get(record.id) === write) writes.delete(record.id)
    })
    return write
  }

  function schedule(record: LeadRecord, channel: LeadChannel, delayMs: number) {
    const key = `${channel.name}:${record.id}`
    clearTimeout(timers.get(key))
    timers.delete(key)

    if (stopped) return
    if (delayMs <= 0) {
      void enqueue(record, channel)
      return
    }

    const timer = setTimeout(() => {
      timers.delete(key)
      void enqueue(record, channel)
    }, delayMs)
    timer.unref?.()
    timers.set(key, timer)
  }

  function enqueue(record: LeadRecord, channel: LeadChannel): Promise<void> {
    const run = (queues.get(channel.name) ?? Promise.resolve()).then(() => attempt(record, channel))
    queues.set(channel.name, run.catch(() => {}))
    return run
  }

  // Канал ответил — значит, снова работает: заявки, ждущие повтора, отправляем сразу
  function flush(channel: LeadChannel) {
    for (const record of active.values()) {
      if (record.delivery[channel.name]?.status === 'pending' && timers.has(`${channel.name}:${record.id}`)) {
        schedule(record, channel, 0)
      }
    }
  }

  async function attempt(record: LeadRecord, channel: LeadChannel) {
    const state = record.delivery[channel.name]
    if (stopped || active.get(record.id) !== record || state?.status !== 'pending') return

    state.attempts += 1
    state.lastAttemptAt = new Date().toISOString()
    let sent = false

    try {
      const result = await channel.send(record)
      sent = true
      state.status = 'sent'
      state.sentAt = new Date().toISOString()
      if (result?.messageId !== undefined) state.messageId = result.messageId
      delete state.lastError
      log.info(`[leads] ${channel.name}: заявка ${record.id} доставлена`)
      flush(channel)
    } catch (error) {
      state.lastError = errorMessage(error)
      const backoff = retryDelaysMs[Math.min(state.attempts, retryDelaysMs.length) - 1] ?? 0
      const delay = Math.max(backoff, error instanceof DeliveryError ? error.retryAfterMs ?? 0 : 0)
      log.warn(`[leads] ${channel.name}: заявка ${record.id} не доставлена (попытка ${state.attempts}): ${state.lastError}. Повтор через ${formatDelay(delay)}`)
      schedule(record, channel, delay)
    }

    if (isDelivered(record)) active.delete(record.id)
    await persist(record)

    if (sent && onSent) {
      try {
        onSent(record, channel.name)
      } catch (error) {
        log.error(`[leads] ${channel.name}: обработчик доставки заявки ${record.id} упал: ${errorMessage(error)}`)
      }
    }
  }

  /** Заявка в памяти, если ещё доставляется, иначе — из журнала, после всех начатых записей */
  async function load(id: string): Promise<LeadRecord | undefined> {
    await writes.get(id)
    return active.get(id) ?? await journal.read(id)
  }

  return {
    async submit(record) {
      active.set(record.id, record)
      for (const [name, state] of Object.entries(record.delivery)) {
        if (state.status === 'skipped') log.warn(`[leads] ${name}: канал не настроен, заявка ${record.id} туда не отправляется`)
      }

      const stored = await persist(record)
      const pending = pendingChannels(record)
      for (const channel of pending) schedule(record, channel, 0)
      if (!pending.length) active.delete(record.id)

      return stored || pending.length > 0
    },

    async resume() {
      let resumed = 0
      const waiting = new Map<ChannelName, number>()

      for (const record of await journal.list()) {
        if (active.has(record.id) || isDelivered(record)) continue

        const pending = pendingChannels(record)
        for (const [name, state] of Object.entries(record.delivery) as [ChannelName, LeadRecord['delivery'][ChannelName]][]) {
          if (state.status === 'pending' && !pending.some(channel => channel.name === name)) {
            waiting.set(name, (waiting.get(name) ?? 0) + 1)
          }
        }
        if (!pending.length) continue

        active.set(record.id, record)
        for (const channel of pending) schedule(record, channel, 0)
        resumed += 1
      }

      for (const [name, count] of waiting) {
        log.warn(`[leads] ${name}: канал не настроен, а недоставленных туда заявок в журнале — ${count}`)
      }
      return resumed
    },

    async purge(retentionDays, now = new Date()) {
      const removed = await journal.purge(new Date(now.getTime() - retentionDays * DAY_MS))
      for (const id of removed) {
        const record = active.get(id)
        if (!record) continue
        active.delete(id)
        log.warn(`[leads] заявка ${id} удалена по сроку хранения, так и не дойдя до: ${pendingChannels(record).map(channel => channel.name).join(', ')}`)
      }
      if (removed.length) log.info(`[leads] удалено из журнала по сроку хранения (${retentionDays} дн.): ${removed.length}`)
      return removed.length
    },

    async list() {
      return (await journal.list()).map(record => active.get(record.id) ?? record)
    },

    find: load,

    update(id, change) {
      const run = (updates.get(id) ?? Promise.resolve()).then(async () => {
        const record = await load(id)
        if (!record || !change(record)) return record
        if (!(await persist(record))) throw new Error(`заявка ${id} не записана в журнал`)
        return record
      })
      const tail = run.catch(() => {})
      updates.set(id, tail)
      void tail.then(() => {
        if (updates.get(id) === tail) updates.delete(id)
      })
      return run
    },

    overdue(now = Date.now()) {
      let count = 0
      for (const record of active.values()) {
        if (now - Date.parse(record.createdAt) >= 5 * 60_000 && pendingChannels(record).length) count++
      }
      return count
    },

    stop() {
      stopped = true
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    },
  }
}
