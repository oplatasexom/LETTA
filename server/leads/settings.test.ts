import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readLeadSettings } from './settings'
import type { LeadSettings } from './settings'

const CWD = resolve('/srv/letta')
const telegramWarnings = (settings: LeadSettings) => settings.warnings.filter(warning => warning.includes('TELEGRAM'))

describe('настройки заявок', () => {
  it('режим журнала отключает даже настроенные каналы', () => {
    const settings = readLeadSettings({
      journalOnly: 'true',
      smtp: { host: 'smtp.test', from: 'a@test.site', to: 'b@test.site' },
      telegram: { botToken: 'test', chatId: '42' },
    })
    expect(settings.journalOnly).toBe(true)
    expect(settings.email).toBeUndefined()
    expect(settings.telegram).toBeUndefined()
    expect(readLeadSettings({}).journalOnly).toBe(false)
  })

  it('без настроек: журнал в .data/leads, 30 дней, оба канала пропущены с предупреждением', () => {
    const settings = readLeadSettings({}, CWD)

    expect(settings.dir).toBe(resolve(CWD, '.data/leads'))
    expect(settings.retentionDays).toBe(30)
    expect(settings.email).toBeUndefined()
    expect(settings.telegram).toBeUndefined()
    expect(settings.warnings).toEqual([
      'почта не настроена, канал пропускается: не задано NUXT_LEADS_SMTP_HOST, NUXT_LEADS_SMTP_TO, NUXT_LEADS_SMTP_FROM',
      'Telegram не настроен, канал пропускается: не задано NUXT_LEADS_TELEGRAM_BOT_TOKEN, NUXT_LEADS_TELEGRAM_CHAT_ID',
    ])
  })

  it('разбирает почту: получатели списком, отправитель по умолчанию — логин, TLS по порту', () => {
    const settings = readLeadSettings({
      dir: '/data/leads',
      retentionDays: 14,
      smtp: { host: 'smtp.yandex.ru', port: 587, tls: '', user: 'site@letta.ru', password: 123456, to: 'sales@letta.ru; boss@letta.ru,' },
    }, CWD)

    expect(settings.dir).toBe(resolve('/data/leads'))
    expect(settings.retentionDays).toBe(14)
    expect(settings.email).toEqual({
      host: 'smtp.yandex.ru',
      port: 587,
      tls: 'starttls',
      user: 'site@letta.ru',
      password: '123456',
      from: 'site@letta.ru',
      to: ['sales@letta.ru', 'boss@letta.ru'],
    })

    expect(readLeadSettings({ smtp: { host: 'h', from: 'f', to: 't' } }).email).toMatchObject({ port: 465, tls: 'tls' })
    expect(readLeadSettings({ smtp: { host: 'h', port: 1025, tls: 'NONE', from: 'f', to: 't' } }).email?.tls).toBe('none')
  })

  it('неполные или кривые настройки не ломают сервер, а дают предупреждение', () => {
    const settings = readLeadSettings({
      retentionDays: 'неделя',
      smtp: { host: 'smtp.example.com', user: 'site@letta.ru', to: 'sales@letta.ru' },
      telegram: { botToken: '1:token' },
    })

    expect(settings.retentionDays).toBe(30)
    expect(settings.email).toBeUndefined()
    expect(settings.telegram).toBeUndefined()
    expect(settings.warnings).toEqual([
      expect.stringContaining('NUXT_LEADS_RETENTION_DAYS'),
      expect.stringContaining('NUXT_LEADS_SMTP_PASSWORD'),
      expect.stringContaining('NUXT_LEADS_TELEGRAM_CHAT_ID'),
    ])

    const unknownTls = readLeadSettings({ smtp: { host: 'h', port: 465, tls: 'ssl', from: 'f', to: 't' } })
    expect(unknownTls.email?.tls).toBe('tls')
    expect(unknownTls.warnings[0]).toContain('NUXT_LEADS_SMTP_TLS="ssl"')
  })

  it('Telegram: chat id из env может прийти числом, адрес API — без хвостового слеша', () => {
    expect(readLeadSettings({ telegram: { botToken: '1:token', chatId: -1001234567890 } }).telegram).toEqual({
      botToken: '1:token',
      chatId: '-1001234567890',
      apiBase: 'https://api.telegram.org',
      polling: true,
      reminder: { afterMinutes: 30, hours: { from: 9 * 60, to: 21 * 60 } },
    })

    expect(readLeadSettings({ telegram: { botToken: '1:token', chatId: '42', apiBase: 'https://tg-proxy.example/' } }).telegram?.apiBase)
      .toBe('https://tg-proxy.example')
  })

  it('бот: приём обновлений и напоминания настраиваются, пустое значение — по умолчанию', () => {
    const telegram = (values: Record<string, unknown>) => {
      const settings = readLeadSettings({ telegram: { botToken: '1:token', chatId: '-100', ...values } })
      return { ...settings.telegram, warnings: telegramWarnings(settings) }
    }

    expect(telegram({ polling: false })).toMatchObject({ polling: false, warnings: [] })
    expect(telegram({ polling: false }).reminder).toBeUndefined()
    expect(telegram({ polling: 'off' }).polling).toBe(false)
    expect(telegram({ polling: '' }).polling).toBe(true)

    expect(telegram({ remindAfterMinutes: 0 }).reminder).toBeUndefined()
    expect(telegram({ remindAfterMinutes: '15', remindHours: '9:30-18:00' }).reminder)
      .toEqual({ afterMinutes: 15, hours: { from: 9 * 60 + 30, to: 18 * 60 } })
    expect(telegram({ remindHours: '0-24' }).reminder).toEqual({ afterMinutes: 30 })
    expect(telegram({ remindAfterMinutes: '', remindHours: '' }).reminder).toEqual({ afterMinutes: 30, hours: { from: 540, to: 1260 } })
  })

  it('бот: кривые значения дают предупреждение и значение по умолчанию', () => {
    const settings = readLeadSettings({
      telegram: { botToken: '1:token', chatId: '-100', polling: 'может быть', remindAfterMinutes: 'полчаса', remindHours: '21-9' },
    })

    expect(settings.telegram).toMatchObject({ polling: true, reminder: { afterMinutes: 30, hours: { from: 540, to: 1260 } } })
    expect(telegramWarnings(settings)).toEqual([
      expect.stringContaining('NUXT_LEADS_TELEGRAM_POLLING'),
      expect.stringContaining('NUXT_LEADS_TELEGRAM_REMIND_AFTER_MINUTES'),
      expect.stringContaining('NUXT_LEADS_TELEGRAM_REMIND_HOURS="21-9"'),
    ])
  })

  it('бот: chat id не числом — заявки уходят, а кнопка и команды выключены', () => {
    const settings = readLeadSettings({ telegram: { botToken: '1:token', chatId: '@letta_managers' } })

    expect(settings.telegram).toMatchObject({ chatId: '@letta_managers', polling: false })
    expect(settings.telegram?.reminder).toBeUndefined()
    expect(telegramWarnings(settings)).toEqual([expect.stringContaining('pnpm leads:telegram-chat')])
  })
})
