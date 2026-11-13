import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRIVATE_TEXT, createLeadBot } from './bot'
import type { LeadBot } from './bot'
import { createTelegramChannel } from './channels'
import { createLeadDelivery } from './delivery'
import { createLeadRecord } from './record'
import { createBotApi, createManagersChat } from './telegram'
import type { ReminderSettings, TgChat, TgUpdate, TgUser } from './telegram'
import { BOT_USER, apiReply, fakeBotApi, memoryJournal, spyLogger } from './testing'
import type { LeadRecord } from './types'

const MANAGERS: TgChat = { id: -1001234567890, type: 'supergroup', title: 'Менеджеры LETTA' }
const STRANGERS: TgChat = { id: -1005555555555, type: 'supergroup', title: 'Чужая группа' }
const IVAN: TgUser = { id: 501, first_name: 'Иван', last_name: 'Петров', username: 'ivan' }
const MARIA: TgUser = { id: 502, first_name: 'Мария' }
const REMINDER: ReminderSettings = { afterMinutes: 30, hours: { from: 9 * 60, to: 21 * 60 } }
const MINUTE = 60_000

const stops: (() => void)[] = []

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  vi.useRealTimers()
})

let sequence = 0
function lead() {
  sequence += 1
  return createLeadRecord({
    id: `lead-${sequence}`,
    createdAt: new Date().toISOString(),
    request: { type: 'callback', name: 'Анна', phone: '+79535770304', consent: true },
    siteUrl: 'https://letta.ru',
    channels: ['telegram'],
  })
}

function setup({ reminder, journal = [], chatId = MANAGERS.id }: { reminder?: ReminderSettings, journal?: LeadRecord[], chatId?: number } = {}) {
  const telegram = fakeBotApi()
  const log = spyLogger()
  const api = createBotApi({ botToken: '123456:secret-token', apiBase: 'http://telegram.test' }, telegram.fetch)
  const chat = createManagersChat(api, String(chatId), log)
  const memory = memoryJournal(journal)

  const wiring: { bot?: LeadBot } = {}
  const delivery = createLeadDelivery({
    journal: memory.journal,
    channels: [createTelegramChannel(chat, { takeButton: true })],
    log,
    onSent: record => wiring.bot?.track(record),
  })
  const bot = createLeadBot({ api, chat, leads: delivery, reminder, log })
  wiring.bot = bot
  stops.push(() => {
    bot.stop()
    delivery.stop()
  })

  return {
    telegram,
    log,
    files: memory.files,
    write: memory.write,
    chat,
    bot,

    /** Бот запущен и ждёт обновлений */
    async start() {
      const polled = telegram.nextPoll()
      await bot.start()
      await polled
    },

    /** Заявка с сайта: журнал, затем чат менеджеров */
    async submit(record = lead()) {
      await delivery.submit(record)
      await vi.waitFor(() => expect(memory.files.get(record.id)?.delivery.telegram.status).toBe('sent'))
      return memory.files.get(record.id)!
    },

    sentTo: (chatId: number | string) => telegram.called('sendMessage').filter(params => String(params.chat_id) === String(chatId)),
    answers: () => telegram.called('answerCallbackQuery').map(params => params.text),
  }
}

function press(record: LeadRecord, from: TgUser, messageId = record.delivery.telegram.messageId!): Omit<TgUpdate, 'update_id'> {
  return {
    callback_query: {
      id: `q-${from.id}-${messageId}`,
      from,
      message: { message_id: messageId, chat: MANAGERS },
      data: `take:${record.id}`,
    },
  }
}

const text = (chat: TgChat, body: string, from: TgUser = IVAN): Omit<TgUpdate, 'update_id'> =>
  ({ message: { message_id: 1, chat, from, text: body } })

const joined = (chat: TgChat, before = 'left', after = 'member'): Omit<TgUpdate, 'update_id'> =>
  ({ my_chat_member: { chat, from: IVAN, old_chat_member: { status: before }, new_chat_member: { status: after } } })

describe('кнопка «Взял в работу»', () => {
  it('заявка с сайта приходит в чат менеджеров; нажатие отмечает её в журнале и обновляет сообщение у всех', async () => {
    const t = setup()
    await t.start()
    const record = await t.submit()
    const messageId = record.delivery.telegram.messageId

    expect(t.sentTo(MANAGERS.id)).toEqual([expect.objectContaining({
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: 'Взял в работу', callback_data: `take:${record.id}` }]] },
    })])
    expect(messageId).toBe(100)

    await t.telegram.deliver(press(record, IVAN))

    expect(t.files.get(record.id)!.taken).toEqual({ at: expect.any(String), by: { id: 501, name: 'Иван Петров', username: 'ivan' } })
    expect(t.telegram.called('answerCallbackQuery')).toEqual([{ callback_query_id: 'q-501-100', text: 'Заявка за вами' }])

    const [edit] = t.telegram.called('editMessageText')
    expect(edit).toMatchObject({
      chat_id: String(MANAGERS.id),
      message_id: 100,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [] },
    })
    expect(edit!.text).toContain('<b>Имя:</b> Анна')
    expect(edit!.text).toContain('✅ <b>В работе:</b> Иван Петров (@ivan)')
  })

  it('кто нажал вторым, узнаёт, у кого заявка; отметка не меняется', async () => {
    const t = setup()
    await t.start()
    const record = await t.submit()

    await t.telegram.deliver(press(record, IVAN), press(record, MARIA), press(record, IVAN))

    expect(t.files.get(record.id)!.taken?.by.name).toBe('Иван Петров')
    expect(t.answers()).toEqual(['Заявка за вами', 'Заявка уже в работе: Иван Петров', 'Заявка уже за вами'])
  })

  it('заявки уже нет в журнале — говорит об этом и убирает кнопку', async () => {
    const t = setup()
    await t.start()

    await t.telegram.deliver({ callback_query: { id: 'q', from: IVAN, message: { message_id: 55, chat: MANAGERS }, data: 'take:lead-gone' } })

    expect(t.answers()).toEqual(['Этой заявки уже нет в журнале'])
    expect(t.telegram.called('editMessageReplyMarkup')).toEqual([
      { chat_id: String(MANAGERS.id), message_id: 55, reply_markup: { inline_keyboard: [] } },
    ])
  })

  it('отметка не записалась в журнал — просит нажать ещё раз', async () => {
    const t = setup()
    await t.start()
    const record = await t.submit()
    t.write.mockRejectedValueOnce(new Error('ENOSPC: no space left on device'))

    await t.telegram.deliver(press(record, IVAN))

    expect(t.files.get(record.id)!.taken).toBeUndefined()
    expect(t.answers()).toEqual(['Не получилось сохранить отметку, попробуйте ещё раз'])
    expect(t.telegram.called('editMessageText')).toEqual([])
    expect(t.log.error).toHaveBeenCalledWith(expect.stringContaining('ENOSPC'))
  })
})

describe('только чат менеджеров', () => {
  it('из чужой группы выходит и пишет её id в лог', async () => {
    const t = setup()
    await t.start()

    await t.telegram.deliver(joined(STRANGERS))

    expect(t.telegram.called('leaveChat')).toEqual([{ chat_id: STRANGERS.id }])
    expect(t.log.warn).toHaveBeenCalledWith(expect.stringContaining(`NUXT_LEADS_TELEGRAM_CHAT_ID=${STRANGERS.id}`))
  })

  it('нажатия и команды из чужого чата не работают', async () => {
    const t = setup()
    await t.start()
    const record = await t.submit()

    await t.telegram.deliver(
      { callback_query: { id: 'q', from: MARIA, message: { message_id: 9, chat: STRANGERS }, data: `take:${record.id}` } },
      text(STRANGERS, '/help'),
    )

    expect(t.answers()).toEqual(['Кнопка работает только в чате менеджеров LETTA'])
    expect(t.files.get(record.id)!.taken).toBeUndefined()
    expect(t.sentTo(STRANGERS.id)).toEqual([])
    expect(t.telegram.called('leaveChat')).toEqual([{ chat_id: STRANGERS.id }])
  })

  it('в личке отвечает одной фразой и не чаще раза в минуту', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const t = setup()
    await t.start()
    const dm: TgChat = { id: IVAN.id, type: 'private' }

    await t.telegram.deliver(text(dm, '/start'), text(dm, 'Здравствуйте, где мой заказ?'))
    expect(t.sentTo(dm.id)).toEqual([{ chat_id: dm.id, text: PRIVATE_TEXT }])

    vi.setSystemTime(Date.now() + MINUTE)
    await t.telegram.deliver(text(dm, 'Алло'))
    expect(t.sentTo(dm.id)).toHaveLength(2)
    expect(t.telegram.called('leaveChat')).toEqual([])
  })

  it('чат менеджеров стал супергруппой — бот переходит на её id, а не выходит из неё', async () => {
    const OLD = -4001234567
    const t = setup({ chatId: OLD })
    t.telegram.on('getChat', params => params.chat_id === String(OLD)
      ? apiReply(400, { ok: false, description: 'Bad Request: group chat was upgraded to a supergroup chat', parameters: { migrate_to_chat_id: MANAGERS.id } })
      : undefined)
    await t.start()

    await t.telegram.deliver(joined(MANAGERS, 'member', 'administrator'))

    expect(t.telegram.called('leaveChat')).toEqual([])
    expect(t.chat.id).toBe(String(MANAGERS.id))
    expect(t.log.error).toHaveBeenCalledWith(expect.stringContaining(`NUXT_LEADS_TELEGRAM_CHAT_ID=${MANAGERS.id}`))
  })

  it('служебное сообщение о переходе в супергруппу тоже переключает chat id', async () => {
    const OLD = -4001234567
    const t = setup({ chatId: OLD })
    await t.start()

    await t.telegram.deliver({ message: { message_id: 3, chat: { id: OLD, type: 'group' }, migrate_to_chat_id: MANAGERS.id } })

    expect(t.chat.id).toBe(String(MANAGERS.id))
    await t.submit()
    expect(t.sentTo(MANAGERS.id)).toHaveLength(1)
  })
})

describe('команды', () => {
  it('/start и /help в чате менеджеров — справка; команды другим ботам и обычные сообщения — мимо', async () => {
    const t = setup({ reminder: REMINDER })
    await t.start()

    await t.telegram.deliver(
      text(MANAGERS, '/help'),
      text(MANAGERS, '/help@other_bot'),
      text(MANAGERS, `/start@${BOT_USER.username}`),
      text(MANAGERS, 'Кто возьмёт вчерашнюю заявку?'),
    )

    const help = t.sentTo(MANAGERS.id)
    expect(help).toHaveLength(2)
    expect(help[0]!.text).toContain('«Взял в работу»')
    expect(help[0]!.text).toContain('Если заявку 30 минут никто не взял, бот напомнит о ней. Считается только время с 9:00 до 21:00 по Москве')
  })

  it('бота добавили в чат менеджеров — здоровается справкой, меню команд — только там', async () => {
    const t = setup()
    await t.start()

    expect(t.telegram.called('setMyCommands')).toEqual([{
      commands: [{ command: 'help', description: 'Что умеет бот' }],
      scope: { type: 'chat', chat_id: String(MANAGERS.id) },
    }])

    await t.telegram.deliver(joined(MANAGERS))

    const [help] = t.sentTo(MANAGERS.id)
    expect(help!.text).toContain('Бот заявок с сайта LETTA')
    expect(help!.text).not.toContain('напомнит')
  })

  it('бота удалили из чата менеджеров — ошибка в логе', async () => {
    const t = setup()
    await t.start()

    await t.telegram.deliver(joined(MANAGERS, 'member', 'kicked'))

    expect(t.log.error).toHaveBeenCalledWith(expect.stringContaining('удалили из чата менеджеров'))
    expect(t.telegram.called('leaveChat')).toEqual([])
  })
})

describe('long polling', () => {
  it('спрашивает обновления по очереди и подтверждает обработанные', async () => {
    const t = setup()
    await t.start()

    await t.telegram.deliver(text(MANAGERS, 'раз'), text(MANAGERS, 'два'))
    await t.telegram.deliver(text(MANAGERS, 'три'))

    const polls = t.telegram.called('getUpdates')
    expect(polls[0]).toEqual({ timeout: 25, allowed_updates: ['message', 'callback_query', 'my_chat_member'] })
    expect(polls.map(params => params.offset)).toEqual([undefined, 3, 4])
    expect(t.telegram.called('getMe')).toHaveLength(1)
  })

  it('Telegram недоступен — повторяет с растущей паузой, пишет в лог один раз и сообщает, когда связь вернулась', async () => {
    vi.useFakeTimers()
    const t = setup()
    let down = true
    t.telegram.on('getUpdates', () => {
      if (down) throw new TypeError('fetch failed', { cause: new Error('connect ETIMEDOUT 149.154.167.220:443') })
      return undefined
    })

    await t.bot.start()
    await vi.advanceTimersByTimeAsync(0)
    const polls = () => t.telegram.called('getUpdates').length
    expect(polls()).toBe(1)

    await vi.advanceTimersByTimeAsync(999)
    expect(polls()).toBe(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(polls()).toBe(2)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(polls()).toBe(3)

    expect(t.log.warn).toHaveBeenCalledOnce()
    expect(t.log.warn.mock.calls[0]![0]).toContain('ETIMEDOUT')
    expect(t.log.warn.mock.calls[0]![0]).not.toContain('secret-token')

    down = false
    await vi.advanceTimersByTimeAsync(15_000)
    await t.telegram.deliver(text(MANAGERS, '/help'))
    expect(t.log.info).toHaveBeenCalledWith('[leads] telegram: связь с Bot API восстановлена')
  })

  it('мешает webhook — снимает его и продолжает', async () => {
    const t = setup()
    let webhook = true
    t.telegram.on('getUpdates', () => webhook
      ? apiReply(409, { ok: false, description: 'Conflict: can\'t use getUpdates method while webhook is active; use deleteWebhook to delete the webhook first' })
      : undefined)
    t.telegram.on('deleteWebhook', () => {
      webhook = false
      return undefined
    })

    await t.start()

    expect(t.telegram.called('deleteWebhook')).toHaveLength(1)
    expect(t.log.warn).toHaveBeenCalledWith(expect.stringContaining('webhook'))
  })

  it('бота опрашивает второй процесс — в логе подсказка про отдельного бота для разработки', async () => {
    vi.useFakeTimers()
    const t = setup()
    t.telegram.on('getUpdates', () => apiReply(409, {
      ok: false,
      description: 'Conflict: terminated by other getUpdates request; make sure that only one bot instance is running',
    }))

    await t.bot.start()
    await vi.advanceTimersByTimeAsync(0)

    expect(t.log.warn).toHaveBeenCalledWith(expect.stringContaining('NUXT_LEADS_TELEGRAM_POLLING'))
  })

  it('stop() обрывает ожидание обновлений без ошибок в логе', async () => {
    const t = setup()
    await t.start()

    t.bot.stop()
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(t.telegram.called('getUpdates')).toHaveLength(1)
    expect(t.log.warn).not.toHaveBeenCalled()
    expect(t.log.error).not.toHaveBeenCalled()
  })
})

describe('напоминания', () => {
  const remindersOf = (t: ReturnType<typeof setup>) =>
    t.sentTo(MANAGERS.id).filter(params => String(params.text).includes('Заявку пока никто не взял'))

  async function untilDue(record: LeadRecord, minutes: number, before = 0) {
    const due = Date.parse(record.delivery.telegram.sentAt!) + minutes * MINUTE
    await vi.advanceTimersByTimeAsync(due - Date.now() - before)
  }

  it('заявку 30 минут никто не взял — напоминает ответом на неё, с кнопкой, один раз', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T07:00:00Z'))
    const t = setup({ reminder: REMINDER })
    const record = await t.submit()

    await untilDue(record, 30, 1)
    expect(remindersOf(t)).toEqual([])
    await vi.advanceTimersByTimeAsync(1)

    expect(remindersOf(t)).toEqual([{
      chat_id: String(MANAGERS.id),
      text: expect.stringContaining('Заявка с сайта: обратный звонок — Анна, +7 953 577 03 04'),
      parse_mode: 'HTML',
      reply_parameters: { message_id: 100, allow_sending_without_reply: true },
      reply_markup: { inline_keyboard: [[{ text: 'Взял в работу', callback_data: `take:${record.id}` }]] },
    }])
    await vi.waitFor(() => expect(t.files.get(record.id)!.reminder).toEqual({ at: expect.any(String), messageId: 101 }))

    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE)
    expect(remindersOf(t)).toHaveLength(1)
  })

  it('заявку взяли вовремя — не напоминает', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T07:00:00Z'))
    const t = setup({ reminder: REMINDER })
    const record = await t.submit()

    await vi.advanceTimersByTimeAsync(10 * MINUTE)
    await t.bot.handleUpdate({ update_id: 1, ...press(record, MARIA) })
    await vi.advanceTimersByTimeAsync(60 * MINUTE)

    expect(remindersOf(t)).toEqual([])
  })

  it('взяли кнопкой из напоминания — обновляется сама заявка, а напоминание удаляется', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T07:00:00Z'))
    const t = setup({ reminder: REMINDER })
    const record = await t.submit()
    await untilDue(record, 30)
    await vi.waitFor(() => expect(t.files.get(record.id)!.reminder?.messageId).toBe(101))

    await t.bot.handleUpdate({ update_id: 1, ...press(record, IVAN, 101) })

    expect(t.telegram.called('editMessageText')).toEqual([expect.objectContaining({ message_id: 100 })])
    expect(t.telegram.called('deleteMessage')).toEqual([{ chat_id: String(MANAGERS.id), message_id: 101 }])
  })

  it('заявка пришла ночью — напоминает утром, считая только часы напоминаний', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T20:10:00Z'))
    const t = setup({ reminder: REMINDER })
    await t.submit()

    await vi.advanceTimersByTimeAsync(Date.parse('2026-11-14T06:30:00Z') - Date.now() - 1)
    expect(remindersOf(t)).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(remindersOf(t)).toHaveLength(1)
  })

  it('напоминание не ушло — повторяет позже', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T07:00:00Z'))
    const t = setup({ reminder: REMINDER })
    let failures = 1
    t.telegram.on('sendMessage', (params) => {
      if (!params.reply_parameters || !failures) return undefined
      failures -= 1
      throw new TypeError('fetch failed')
    })
    const record = await t.submit()

    await untilDue(record, 30)
    expect(remindersOf(t)).toHaveLength(1)
    expect(t.log.warn).toHaveBeenCalledWith(expect.stringContaining('Повтор через 15 с'))
    expect(t.files.get(record.id)!.reminder).toBeUndefined()

    await vi.advanceTimersByTimeAsync(15_000)
    expect(remindersOf(t)).toHaveLength(2)
    await vi.waitFor(() => expect(t.files.get(record.id)!.reminder?.messageId).toBe(101))
  })

  it('после перезапуска напоминает по журналу: только о невзятых, без повторов и без сильно опоздавших', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T07:40:00Z'))
    const sent = (record: LeadRecord, sentAt: string, messageId: number) => {
      record.delivery.telegram = { status: 'sent', attempts: 1, sentAt, messageId }
      return record
    }
    const waiting = sent(lead(), '2026-11-13T07:00:00Z', 10)
    const later = sent(lead(), '2026-11-13T07:30:00Z', 11)
    const reminded = { ...sent(lead(), '2026-11-13T07:00:00Z', 12), reminder: { at: '2026-11-13T07:30:00Z', messageId: 13 } }
    const taken = { ...sent(lead(), '2026-11-13T07:00:00Z', 14), taken: { at: '2026-11-13T07:05:00Z', by: { id: 501, name: 'Иван Петров' } } }
    const stale = sent(lead(), '2026-11-10T07:00:00Z', 15)
    const t = setup({ reminder: REMINDER, journal: [waiting, later, reminded, taken, stale] })

    await t.bot.start()
    await vi.advanceTimersByTimeAsync(0)
    await vi.waitFor(() => expect(remindersOf(t)).toHaveLength(1))
    expect(remindersOf(t)[0]).toMatchObject({ reply_parameters: { message_id: 10 } })

    await vi.advanceTimersByTimeAsync(20 * MINUTE)
    expect(remindersOf(t).map(params => (params.reply_parameters as { message_id: number }).message_id)).toEqual([10, 11])
  })
})
