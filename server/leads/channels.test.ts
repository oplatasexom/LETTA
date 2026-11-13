import { describe, expect, it, vi } from 'vitest'
import type { SMTPTransportOptions, SendMailOptions } from 'nodemailer'
import { createEmailChannel, createTelegramChannel } from './channels'
import type { EmailSettings } from './channels'
import { createLeadRecord } from './record'
import { createBotApi, createManagersChat } from './telegram'
import { silent, spyLogger } from './testing'
import { DeliveryError } from './types'
import type { Logger } from './types'

const TOKEN = '123456:secret-token'

const record = createLeadRecord({
  id: 'lead-1',
  createdAt: '2026-11-13T10:45:00.000Z',
  request: { type: 'callback', name: 'Анна <script>', phone: '+79535770304', email: 'anna@example.com', consent: true },
  siteUrl: 'https://letta.ru',
  channels: ['email', 'telegram'],
})

function telegram(fetchImpl: (url: string, init: RequestInit) => Promise<Response>, takeButton = false, log: Logger = silent) {
  const api = createBotApi({ botToken: TOKEN, apiBase: 'http://telegram.test' }, fetchImpl as typeof fetch)
  return createTelegramChannel(createManagersChat(api, '-1001234567890', log), { takeButton })
}

describe('Telegram', () => {
  it('отправляет sendMessage с HTML-разметкой и экранированным вводом, возвращает id сообщения', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ok: true, result: { message_id: 41 } }))
    await expect(telegram(fetchMock).send(record)).resolves.toEqual({ messageId: 41 })

    const [url, init] = fetchMock.mock.calls[0]!
    const body = JSON.parse(String(init.body))

    expect(url).toBe(`http://telegram.test/bot${TOKEN}/sendMessage`)
    expect(init.method).toBe('POST')
    expect(body).toMatchObject({
      chat_id: '-1001234567890',
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    })
    expect(body.text).toContain('<b>Имя:</b> Анна &lt;script&gt;')
    expect(body).not.toHaveProperty('reply_markup')
  })

  it('когда бот принимает обновления, под заявкой кнопка «Взял в работу» с id заявки', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ok: true, result: { message_id: 42 } }))
    await telegram(fetchMock, true).send(record)

    expect(JSON.parse(String(fetchMock.mock.calls[0]![1].body)).reply_markup).toEqual({
      inline_keyboard: [[{ text: 'Взял в работу', callback_data: 'take:lead-1' }]],
    })
  })

  it('группу преобразовали в супергруппу — переходит на новый chat id и отправляет туда', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => JSON.parse(String(init.body)).chat_id === '-1001234567890'
      ? Response.json({
          ok: false,
          error_code: 400,
          description: 'Bad Request: group chat was upgraded to a supergroup chat',
          parameters: { migrate_to_chat_id: -1009876543210 },
        }, { status: 400 })
      : Response.json({ ok: true, result: { message_id: 7 } }))
    const log = spyLogger()

    const channel = telegram(fetchMock, false, log)
    await expect(channel.send(record)).resolves.toEqual({ messageId: 7 })
    await channel.send(record)

    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)).chat_id)).toEqual(['-1001234567890', '-1009876543210', '-1009876543210'])
    expect(log.error).toHaveBeenCalledOnce()
    expect(log.error.mock.calls[0]![0]).toContain('NUXT_LEADS_TELEGRAM_CHAT_ID=-1009876543210')
  })

  it('429 превращается в ошибку с паузой из retry_after', async () => {
    const channel = telegram(async () => Response.json(
      { ok: false, error_code: 429, description: 'Too Many Requests: retry after 30', parameters: { retry_after: 30 } },
      { status: 429 },
    ))

    const error = await channel.send(record).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(DeliveryError)
    expect((error as DeliveryError).retryAfterMs).toBe(30_000)
    expect((error as DeliveryError).message).toBe('Bot API ответил 429: Too Many Requests: retry after 30')
  })

  it('ответ ok: false считается ошибкой, токен в текст ошибки не попадает', async () => {
    const rejected = telegram(async () => Response.json({ ok: false, description: 'Bad Request: chat not found' }, { status: 400 }))
    await expect(rejected.send(record)).rejects.toThrow('Bot API ответил 400: Bad Request: chat not found')

    const offline = telegram(async (url) => {
      throw new TypeError('fetch failed', { cause: new Error(`connect ECONNREFUSED for ${url}`) })
    })
    const error: unknown = await offline.send(record).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(DeliveryError)
    expect((error as Error).message).toContain('Bot API недоступен: fetch failed')
    expect((error as Error).message).not.toContain(TOKEN)
  })
})

describe('почта', () => {
  const settings: EmailSettings = {
    host: 'smtp.example.com',
    port: 465,
    tls: 'tls',
    user: 'site@letta.ru',
    password: 'app-password',
    from: 'Сайт LETTA <site@letta.ru>',
    to: ['sales@letta.ru', 'boss@letta.ru'],
  }

  function fakeTransport() {
    const sendMail = vi.fn(async (_mail: SendMailOptions) => ({ messageId: '<1@letta.ru>' }))
    const makeTransport = vi.fn((_options: SMTPTransportOptions) => ({ sendMail }))
    return { sendMail, makeTransport }
  }

  it('шлёт письмо всем получателям, «Ответить» ведёт на почту клиента', async () => {
    const { sendMail, makeTransport } = fakeTransport()
    const channel = createEmailChannel(settings, makeTransport)

    await channel.send(record)
    await channel.send(record)

    expect(makeTransport).toHaveBeenCalledTimes(1)
    expect(makeTransport.mock.calls[0]![0]).toMatchObject({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      requireTLS: false,
      auth: { user: 'site@letta.ru', pass: 'app-password' },
    })

    const mail = sendMail.mock.calls[0]![0]
    expect(mail).toMatchObject({
      from: 'Сайт LETTA <site@letta.ru>',
      to: ['sales@letta.ru', 'boss@letta.ru'],
      subject: 'Заявка с сайта: обратный звонок — Анна <script>, +7 953 577 03 04',
      replyTo: { name: 'Анна <script>', address: 'anna@example.com' },
    })
    expect(mail.text).toContain('Имя: Анна <script>')
  })

  it('режим TLS берётся из настроек: STARTTLS для 587, без шифрования для перехватчика', async () => {
    const starttls = fakeTransport()
    await createEmailChannel({ ...settings, port: 587, tls: 'starttls' }, starttls.makeTransport).send(record)
    expect(starttls.makeTransport.mock.calls[0]![0]).toMatchObject({ port: 587, secure: false, requireTLS: true })

    const local = fakeTransport()
    await createEmailChannel({ ...settings, port: 1025, tls: 'none', user: undefined, password: undefined }, local.makeTransport).send(record)
    expect(local.makeTransport.mock.calls[0]![0]).toMatchObject({ port: 1025, secure: false, ignoreTLS: true, auth: undefined })
  })

  it('ошибка SMTP доходит до вызывающего', async () => {
    const { sendMail, makeTransport } = fakeTransport()
    sendMail.mockRejectedValueOnce(Object.assign(new Error('Invalid login: 535 5.7.8 authentication failed'), { code: 'EAUTH' }))

    await expect(createEmailChannel(settings, makeTransport).send(record)).rejects.toThrow('535')
  })
})
