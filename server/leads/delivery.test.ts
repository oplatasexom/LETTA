import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SendMailOptions } from 'nodemailer'
import { createEmailChannel, createTelegramChannel } from './channels'
import { RETRY_DELAYS_MS, createLeadDelivery } from './delivery'
import { createLeadRecord } from './record'
import { createBotApi, createManagersChat } from './telegram'
import { apiReply as reply, memoryJournal, silent } from './testing'
import type { ChannelName, LeadRecord } from './types'

const DAY_MS = 24 * 60 * 60 * 1000
const settle = () => vi.advanceTimersByTimeAsync(0)

function fakeTelegram() {
  const api = { up: true, retryAfter: 0 }
  const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => {
    if (!api.up) throw new TypeError('fetch failed', { cause: new Error('connect ECONNREFUSED 127.0.0.1:8081') })
    if (api.retryAfter) return reply(429, { ok: false, description: 'Too Many Requests', parameters: { retry_after: api.retryAfter } })
    return reply(200, { ok: true, result: { message_id: 1 } })
  })
  const botApi = createBotApi({ botToken: '1:token', apiBase: 'http://telegram.test' }, fetchImpl as unknown as typeof fetch)
  const channel = createTelegramChannel(createManagersChat(botApi, '-100', silent), { takeButton: false })
  return { api, fetchImpl, channel }
}

function fakeMail() {
  const server = { up: true }
  const sendMail = vi.fn(async (_mail: SendMailOptions) => {
    if (!server.up) throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:1025'), { code: 'ESOCKET' })
    return { messageId: '<1@letta.test>' }
  })
  const channel = createEmailChannel(
    { host: '127.0.0.1', port: 1025, tls: 'none', from: 'site@letta.test', to: ['sales@letta.test'] },
    () => ({ sendMail }),
  )
  return { server, sendMail, channel }
}

let sequence = 0
function lead(options: { createdAt?: string, channels?: ChannelName[] } = {}) {
  sequence += 1
  return createLeadRecord({
    id: `lead-${sequence}`,
    createdAt: options.createdAt ?? new Date().toISOString(),
    request: { type: 'dealer', name: 'Анна', phone: '+79535770304', consent: true },
    siteUrl: 'https://letta.ru',
    channels: options.channels ?? ['email', 'telegram'],
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-13T10:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('отправка заявки', () => {
  it('показывает задержку после пяти минут и сбрасывает ее после доставки', async () => {
    const { journal } = memoryJournal()
    const { api, channel } = fakeTelegram()
    api.up = false
    const delivery = createLeadDelivery({ journal, channels: [channel], log: silent })
    await delivery.submit(lead({ channels: ['telegram'] }))
    await settle()
    expect(delivery.overdue()).toBe(0)
    await vi.advanceTimersByTimeAsync(300_000)
    expect(delivery.overdue()).toBe(1)
    api.up = true
    await vi.advanceTimersByTimeAsync(300_000)
    expect(delivery.overdue()).toBe(0)
    delivery.stop()
  })

  it('сначала пишет заявку в журнал, потом отправляет и записывает статус', async () => {
    const { journal, write } = memoryJournal()
    const telegram = fakeTelegram()
    const order: string[] = []
    write.mockImplementation(async (record) => {
      order.push(`журнал: ${record.delivery.telegram.status}`)
    })
    telegram.fetchImpl.mockImplementation(async () => {
      order.push('отправка')
      return reply(200, { ok: true })
    })

    const delivery = createLeadDelivery({ journal, channels: [telegram.channel], log: silent })
    await expect(delivery.submit(lead({ channels: ['telegram'] }))).resolves.toBe(true)
    await settle()

    expect(order).toEqual(['журнал: pending', 'отправка', 'журнал: sent'])
  })

  it('при сбое канала повторяет с нарастающей паузой, другой канал не ждёт', async () => {
    const { journal, files } = memoryJournal()
    const mail = fakeMail()
    const telegram = fakeTelegram()
    telegram.api.up = false

    const record = lead()
    const delivery = createLeadDelivery({ journal, channels: [mail.channel, telegram.channel], log: silent })
    await delivery.submit(record)
    await settle()

    expect(files.get(record.id)!.delivery).toMatchObject({
      email: { status: 'sent', attempts: 1 },
      telegram: { status: 'pending', attempts: 1, lastError: expect.stringContaining('ECONNREFUSED') },
    })

    const [first, second, third] = RETRY_DELAYS_MS as [number, number, number]
    expect(second).toBeGreaterThan(first)
    expect(third).toBeGreaterThan(second)

    await vi.advanceTimersByTimeAsync(first - 1)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(second)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(3)

    telegram.api.up = true
    await vi.advanceTimersByTimeAsync(third - 1)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(1)

    expect(telegram.fetchImpl).toHaveBeenCalledTimes(4)
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    expect(files.get(record.id)!.delivery.telegram).toMatchObject({ status: 'sent', attempts: 4 })
    expect(files.get(record.id)!.delivery.telegram.lastError).toBeUndefined()
  })

  it('пауза растёт до потолка и дальше не увеличивается', async () => {
    const { journal } = memoryJournal()
    const mail = fakeMail()
    mail.server.up = false

    const delivery = createLeadDelivery({ journal, channels: [mail.channel], log: silent })
    await delivery.submit(lead({ channels: ['email'] }))
    await settle()

    for (const delay of RETRY_DELAYS_MS) await vi.advanceTimersByTimeAsync(delay)
    const attempts = mail.sendMail.mock.calls.length
    expect(attempts).toBe(RETRY_DELAYS_MS.length + 1)

    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS.at(-1)!)
    expect(mail.sendMail).toHaveBeenCalledTimes(attempts + 1)
  })

  it('ждёт столько, сколько попросил Telegram в retry_after', async () => {
    const { journal, files } = memoryJournal()
    const telegram = fakeTelegram()
    telegram.api.retryAfter = 90

    const record = lead({ channels: ['telegram'] })
    const delivery = createLeadDelivery({ journal, channels: [telegram.channel], log: silent })
    await delivery.submit(record)
    await settle()
    telegram.api.retryAfter = 0

    await vi.advanceTimersByTimeAsync(90_000 - 1)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(2)
    expect(files.get(record.id)!.delivery.telegram.status).toBe('sent')
  })

  it('канал ожил на новой заявке — ждущие повтора уходят сразу', async () => {
    const { journal, files } = memoryJournal()
    const telegram = fakeTelegram()
    telegram.api.up = false

    const delivery = createLeadDelivery({ journal, channels: [telegram.channel], log: silent })
    const stuck = lead({ channels: ['telegram'] })
    await delivery.submit(stuck)
    await settle()

    telegram.api.up = true
    const next = lead({ channels: ['telegram'] })
    await delivery.submit(next)
    await settle()

    expect(telegram.fetchImpl).toHaveBeenCalledTimes(3)
    expect(files.get(next.id)!.delivery.telegram.status).toBe('sent')
    expect(files.get(stuck.id)!.delivery.telegram).toMatchObject({ status: 'sent', attempts: 2 })
  })

  it('канал без настроек пропускает', async () => {
    const { journal, files } = memoryJournal()
    const mail = fakeMail()

    const record = lead({ channels: ['email'] })
    const delivery = createLeadDelivery({ journal, channels: [mail.channel], log: silent })
    await delivery.submit(record)
    await settle()

    expect(files.get(record.id)!.delivery).toMatchObject({
      email: { status: 'sent' },
      telegram: { status: 'skipped', attempts: 0 },
    })
  })

  it('журнал не пишется — заявка всё равно уходит; если и каналов нет, submit отвечает false', async () => {
    const { journal, write } = memoryJournal()
    write.mockRejectedValue(new Error('EACCES: permission denied'))
    const mail = fakeMail()

    const withChannel = createLeadDelivery({ journal, channels: [mail.channel], log: silent })
    await expect(withChannel.submit(lead({ channels: ['email'] }))).resolves.toBe(true)
    await settle()
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    const nowhere = createLeadDelivery({ journal, channels: [], log: silent })
    await expect(nowhere.submit(lead({ channels: [] }))).resolves.toBe(false)
  })
})

describe('журнал при старте', () => {
  it('дотягивает недоставленное и не трогает доставленное', async () => {
    const stuck = lead()
    stuck.delivery.email = { status: 'sent', attempts: 1, sentAt: '2026-11-13T09:00:00.000Z' }
    stuck.delivery.telegram = { status: 'pending', attempts: 3, lastError: 'Bot API недоступен' }
    const done = lead()
    done.delivery.email.status = 'sent'
    done.delivery.telegram.status = 'sent'

    const { journal, files } = memoryJournal([stuck, done])
    const mail = fakeMail()
    const telegram = fakeTelegram()
    const delivery = createLeadDelivery({ journal, channels: [mail.channel, telegram.channel], log: silent })

    await expect(delivery.resume()).resolves.toBe(1)
    await settle()

    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(1)
    expect(files.get(stuck.id)!.delivery.telegram).toMatchObject({ status: 'sent', attempts: 4 })
  })

  it('не отправляет повторно заявку, которая уже в работе', async () => {
    const { journal } = memoryJournal()
    const telegram = fakeTelegram()
    telegram.api.up = false

    const delivery = createLeadDelivery({ journal, channels: [telegram.channel], log: silent })
    await delivery.submit(lead({ channels: ['telegram'] }))
    await settle()
    await expect(delivery.resume()).resolves.toBe(0)

    telegram.api.up = true
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]!)
    expect(telegram.fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('заявки для канала, который убрали из настроек, оставляет в журнале и предупреждает', async () => {
    const waiting = lead({ channels: ['telegram'] })
    const { journal, files } = memoryJournal([waiting])
    const log = { ...silent, warn: vi.fn() }

    const delivery = createLeadDelivery({ journal, channels: [fakeMail().channel], log })
    await expect(delivery.resume()).resolves.toBe(0)

    expect(files.get(waiting.id)!.delivery.telegram.status).toBe('pending')
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('telegram'))
  })
})

describe('срок хранения', () => {
  it('удаляет заявки старше N дней и перестаёт их отправлять', async () => {
    const telegram = fakeTelegram()
    telegram.api.up = false
    const { journal, files } = memoryJournal()
    const delivery = createLeadDelivery({ journal, channels: [telegram.channel], log: silent })

    const old = lead({ channels: ['telegram'], createdAt: new Date(Date.now() - 31 * DAY_MS).toISOString() })
    const fresh = lead({ channels: ['telegram'], createdAt: new Date(Date.now() - 29 * DAY_MS).toISOString() })
    await delivery.submit(old)
    await delivery.submit(fresh)
    await settle()

    await expect(delivery.purge(30)).resolves.toBe(1)
    expect([...files.keys()]).toEqual([fresh.id])

    telegram.api.up = true
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]!)
    const sentBodies = telegram.fetchImpl.mock.calls.slice(2).map(([, init]) => String(init.body))
    expect(sentBodies).toHaveLength(1)
    expect(sentBodies[0]).toContain(fresh.id)
  })
})

describe('заявки для бота', () => {
  const taker = (name: string) => (record: LeadRecord) => {
    if (record.taken) return false
    record.taken = { at: new Date().toISOString(), by: { id: name.length, name } }
    return true
  }

  it('после отправки в Telegram запоминает id сообщения и сообщает о доставке', async () => {
    const { journal, files } = memoryJournal()
    const telegram = fakeTelegram()
    const onSent = vi.fn()

    const record = lead({ channels: ['telegram'] })
    const delivery = createLeadDelivery({ journal, channels: [telegram.channel], log: silent, onSent })
    await delivery.submit(record)
    await settle()

    expect(files.get(record.id)!.delivery.telegram).toMatchObject({ status: 'sent', messageId: 1 })
    expect(onSent).toHaveBeenCalledOnce()
    expect(onSent).toHaveBeenCalledWith(expect.objectContaining({ id: record.id }), 'telegram')
  })

  it('отметку на заявке, которая ещё доставляется, не затирает следующая запись статуса', async () => {
    const { journal, files } = memoryJournal()
    const mail = fakeMail()
    mail.server.up = false

    const record = lead()
    const delivery = createLeadDelivery({ journal, channels: [mail.channel, fakeTelegram().channel], log: silent })
    await delivery.submit(record)
    await settle()

    await delivery.update(record.id, taker('Иван'))
    expect(files.get(record.id)!.taken?.by.name).toBe('Иван')

    mail.server.up = true
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]!)
    expect(files.get(record.id)!.delivery.email.status).toBe('sent')
    expect(files.get(record.id)!.taken?.by.name).toBe('Иван')
  })

  it('доставленную заявку берёт из журнала, одновременные изменения применяет по очереди', async () => {
    const done = lead()
    done.delivery.email.status = 'sent'
    done.delivery.telegram.status = 'sent'
    const { journal, files } = memoryJournal([done])
    const delivery = createLeadDelivery({ journal, channels: [], log: silent })

    const [first, second] = await Promise.all([delivery.update(done.id, taker('Иван')), delivery.update(done.id, taker('Мария'))])

    expect(first?.taken?.by.name).toBe('Иван')
    expect(second?.taken?.by.name).toBe('Иван')
    expect(files.get(done.id)!.taken?.by.name).toBe('Иван')
    await expect(delivery.find(done.id)).resolves.toMatchObject({ taken: { by: { name: 'Иван' } } })
    await expect(delivery.update('net-takoy', taker('Иван'))).resolves.toBeUndefined()
  })

  it('изменение не записалось в журнал — вызывающий узнаёт об ошибке', async () => {
    const done = lead()
    const { journal, write } = memoryJournal([done])
    write.mockRejectedValue(new Error('ENOSPC: no space left on device'))
    const delivery = createLeadDelivery({ journal, channels: [], log: silent })

    await expect(delivery.update(done.id, taker('Иван'))).rejects.toThrow('не записана в журнал')
  })
})
