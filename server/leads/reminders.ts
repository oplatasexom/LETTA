import { RETRY_DELAYS_MS, formatDelay } from './delivery'
import { renderReminder, takeKeyboard } from './message'
import type { ManagersChat, ReminderSettings, TgMessage, WorkHours } from './telegram'
import { DeliveryError, errorMessage } from './types'
import type { LeadRecord, LeadStore, Logger } from './types'

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
// Москва — UTC+3 без перехода на летнее время с 2014 года
const MOSCOW_OFFSET_MS = 3 * 60 * MINUTE_MS
/** Напоминание, опоздавшее больше чем на сутки (например, сервер лежал), уже не отправляем */
const STALE_MS = DAY_MS

/** «9-21», «9:30-18:00» → минуты от полуночи; undefined — формат не распознан */
export function parseWorkHours(value: string): WorkHours | undefined {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*[-–—]\s*(\d{1,2})(?::(\d{2}))?$/.exec(value.trim())
  if (!match) return undefined
  const [fromMinutes, toMinutes] = [Number(match[2] ?? 0), Number(match[4] ?? 0)]
  const from = Number(match[1]) * 60 + fromMinutes
  const to = Number(match[3]) * 60 + toMinutes
  return fromMinutes < 60 && toMinutes < 60 && from < to && to <= 24 * 60 ? { from, to } : undefined
}

export function formatWorkHours({ from, to }: WorkHours): string {
  const time = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
  return `с ${time(from)} до ${time(to)}`
}

function moscowDayStart(time: number): number {
  return Math.floor((time + MOSCOW_OFFSET_MS) / DAY_MS) * DAY_MS - MOSCOW_OFFSET_MS
}

/** Ближайший момент не раньше time, когда можно напоминать */
export function withinHours(time: number, hours?: WorkHours): number {
  if (!hours) return time
  const day = moscowDayStart(time)
  if (time < day + hours.from * MINUTE_MS) return day + hours.from * MINUTE_MS
  if (time < day + hours.to * MINUTE_MS) return time
  return day + DAY_MS + hours.from * MINUTE_MS
}

/** Когда напомнить: заявка пролежала без отметки afterMinutes, считая только часы напоминаний */
export function reminderDue(sentAt: number, { afterMinutes, hours }: ReminderSettings): number {
  let left = afterMinutes * MINUTE_MS
  if (!hours) return sentAt + left

  let time = sentAt
  for (;;) {
    time = withinHours(time, hours)
    const close = moscowDayStart(time) + hours.to * MINUTE_MS
    if (time + left <= close) return time + left
    left -= close - time
    time = close
  }
}

export interface LeadReminders {
  /** Заявка пришла в чат менеджеров: напомнить, если её не возьмут */
  track: (record: LeadRecord) => void
  /** После перезапуска: напоминания по журналу */
  restore: () => Promise<void>
  /** Заявку взяли: таймер не нужен, напоминание из чата убираем */
  dismiss: (record: LeadRecord) => Promise<void>
  stop: () => void
}

export interface LeadRemindersOptions {
  chat: ManagersChat
  leads: LeadStore
  settings: ReminderSettings
  log?: Logger
}

export function createLeadReminders({ chat, leads, settings, log = console }: LeadRemindersOptions): LeadReminders {
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let stopped = false

  const dueOf = (record: LeadRecord) => {
    const { status, sentAt, messageId } = record.delivery.telegram
    if (status !== 'sent' || !sentAt || messageId === undefined || record.taken || record.reminder) return undefined
    const due = reminderDue(Date.parse(sentAt), settings)
    return Date.now() - due > STALE_MS ? undefined : due
  }

  function cancel(id: string) {
    clearTimeout(timers.get(id))
    timers.delete(id)
  }

  function schedule(id: string, at: number, attempt = 0) {
    cancel(id)
    if (stopped) return
    const timer = setTimeout(() => {
      timers.delete(id)
      void remind(id, attempt)
    }, Math.max(0, at - Date.now()))
    timer.unref?.()
    timers.set(id, timer)
  }

  async function remove(messageId: number) {
    await chat.call('deleteMessage', { message_id: messageId }).catch(() => {})
  }

  async function remind(id: string, attempt: number) {
    let sent: TgMessage
    try {
      const record = await leads.find(id)
      if (!record || dueOf(record) === undefined) return
      sent = await chat.call<TgMessage>('sendMessage', {
        ...renderReminder(record),
        reply_parameters: { message_id: record.delivery.telegram.messageId, allow_sending_without_reply: true },
        reply_markup: takeKeyboard(id),
      })
    } catch (error) {
      const backoff = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]!
      const delay = Math.max(backoff, error instanceof DeliveryError ? error.retryAfterMs ?? 0 : 0)
      log.warn(`[leads] telegram: напоминание о заявке ${id} не отправлено: ${errorMessage(error)}. Повтор через ${formatDelay(delay)}`)
      schedule(id, withinHours(Date.now() + delay, settings.hours), attempt + 1)
      return
    }

    log.info(`[leads] telegram: напомнил о заявке ${id}`)
    try {
      const saved = await leads.update(id, (lead) => {
        lead.reminder = { at: new Date().toISOString(), messageId: sent.message_id }
        return true
      })
      // Заявку взяли, пока уходило напоминание
      if (saved?.taken) await remove(sent.message_id)
    } catch (error) {
      log.error(`[leads] заявка ${id}: напоминание отправлено, но не записано в журнал: ${errorMessage(error)}`)
    }
  }

  function track(record: LeadRecord) {
    const due = stopped ? undefined : dueOf(record)
    if (due !== undefined) schedule(record.id, withinHours(Math.max(due, Date.now()), settings.hours))
  }

  return {
    track,

    async restore() {
      try {
        for (const record of await leads.list()) track(record)
      } catch (error) {
        log.error(`[leads] telegram: напоминания по журналу не запланированы: ${errorMessage(error)}`)
      }
    },

    async dismiss(record) {
      cancel(record.id)
      if (record.reminder) await remove(record.reminder.messageId)
    },

    stop() {
      stopped = true
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    },
  }
}
