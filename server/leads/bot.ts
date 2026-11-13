import { withPlural } from '#shared/utils/plural'
import { formatDelay } from './delivery'
import { TAKE_BUTTON, parseTakeAction, telegramLeadMessage } from './message'
import { createLeadReminders, formatWorkHours } from './reminders'
import { BotApiError, managerOf } from './telegram'
import type { BotApi, ManagersChat, ReminderSettings, TgCallbackQuery, TgChat, TgChatMemberUpdated, TgMessage, TgUpdate, TgUser } from './telegram'
import { errorMessage } from './types'
import type { LeadRecord, LeadStore, Logger } from './types'

const POLL_TIMEOUT_S = 25
const POLL_RETRY_MS = [1_000, 5_000, 15_000, 30_000, 60_000]
const ALLOWED_UPDATES = ['message', 'callback_query', 'my_chat_member']
const IN_CHAT = new Set(['creator', 'administrator', 'member', 'restricted'])
const PRIVATE_REPLY_INTERVAL_MS = 60_000
const MINUTE_FORMS = ['минуту', 'минуты', 'минут'] as const

export const PRIVATE_TEXT = 'Это служебный бот LETTA: он присылает заявки с сайта в чат менеджеров. '
  + 'Оставить заявку можно через форму на сайте.'

export interface LeadBotOptions {
  api: BotApi
  chat: ManagersChat
  leads: LeadStore
  /** Без настроек или с нулём минут — без напоминаний */
  reminder?: ReminderSettings
  log?: Logger
}

export interface LeadBot {
  /** Long polling: getUpdates в цикле до stop() */
  start: () => Promise<void>
  stop: () => void
  handleUpdate: (update: TgUpdate) => Promise<void>
  /** Заявка дошла до чата менеджеров */
  track: (record: LeadRecord) => void
}

const sleep = (ms: number) => new Promise<void>((resolve) => {
  setTimeout(resolve, ms).unref?.()
})

function pollingHint(error: unknown): string {
  if (!(error instanceof BotApiError)) return ''
  if (error.status === 409) {
    return 'Этого бота опрашивает ещё один процесс — второй сервер или pnpm dev с тем же токеном. '
      + 'Обновления бота достаются кому-то одному: для разработки заведите отдельного бота '
      + 'или выключите NUXT_LEADS_TELEGRAM_POLLING. '
  }
  if (error.status === 401 || error.status === 404) return 'Проверьте NUXT_LEADS_TELEGRAM_BOT_TOKEN. '
  return ''
}

export function createLeadBot({ api, chat, leads, reminder, log = console }: LeadBotOptions): LeadBot {
  const reminders = reminder?.afterMinutes ? createLeadReminders({ chat, leads, settings: reminder, log }) : undefined
  const left = new Set<number>()
  const privateReplies = new Map<number, number>()
  let me: TgUser | undefined
  let controller: AbortController | undefined

  function helpText(): string {
    const lines = [
      '<b>Бот заявок с сайта LETTA</b>',
      '',
      `Сюда приходят заявки с форм сайта. Кто берёт заявку, нажимает под ней «${TAKE_BUTTON}»: `
      + 'сообщение обновится у всех, а в журнал заявок запишется, кто и когда её взял.',
    ]
    if (reminders && reminder) {
      const hours = reminder.hours
        ? ` Считается только время ${formatWorkHours(reminder.hours)} по Москве: о заявке, пришедшей ночью, бот напомнит утром.`
        : ''
      lines.push('', `Если заявку ${withPlural(reminder.afterMinutes, MINUTE_FORMS)} никто не взял, бот напомнит о ней.${hours}`)
    }
    lines.push('', '/help — эта справка')
    return lines.join('\n')
  }

  async function sendHelp() {
    try {
      await chat.call('sendMessage', { text: helpText(), parse_mode: 'HTML' })
    } catch (error) {
      log.warn(`[leads] telegram: справка не отправлена: ${errorMessage(error)}`)
    }
  }

  // Ответ на устаревшее нажатие (например, после перезапуска) Telegram отклоняет — это не ошибка
  const answer = (query: TgCallbackQuery, text?: string) =>
    api('answerCallbackQuery', { callback_query_id: query.id, ...(text ? { text } : {}) }).catch(() => {})

  function commandOf(text: string | undefined): string | undefined {
    const match = /^\/(\w+)(?:@(\w+))?(?:\s|$)/.exec(text ?? '')
    if (!match || (match[2] && match[2].toLowerCase() !== me?.username?.toLowerCase())) return undefined
    return match[1]!.toLowerCase()
  }

  async function leave(foreign: TgChat) {
    if (foreign.type === 'private' || left.has(foreign.id)) return

    // «Чужим» может оказаться чат менеджеров, который преобразовали в супергруппу
    try {
      await api('getChat', { chat_id: chat.id })
    } catch (error) {
      if (!(error instanceof BotApiError) || error.status === undefined) return
      if (error.migrateToChatId === foreign.id) return chat.migrate(foreign.id)
    }

    log.warn(`[leads] telegram: бот в чужом чате «${foreign.title ?? ''}» (${foreign.id}) — выхожу. `
      + `Если это новый чат менеджеров, впишите NUXT_LEADS_TELEGRAM_CHAT_ID=${foreign.id}`)
    try {
      await api('leaveChat', { chat_id: foreign.id })
      left.add(foreign.id)
    } catch (error) {
      log.warn(`[leads] telegram: не удалось выйти из чата ${foreign.id}: ${errorMessage(error)}`)
    }
  }

  async function replyPrivately(chatId: number) {
    const now = Date.now()
    const last = privateReplies.get(chatId)
    if (last !== undefined && now - last < PRIVATE_REPLY_INTERVAL_MS) return
    for (const [id, at] of privateReplies) {
      if (now - at >= PRIVATE_REPLY_INTERVAL_MS) privateReplies.delete(id)
    }
    privateReplies.set(chatId, now)
    await api('sendMessage', { chat_id: chatId, text: PRIVATE_TEXT }).catch(() => {})
  }

  async function showTaken(record: LeadRecord, messageId: number) {
    try {
      await chat.call('editMessageText', {
        ...telegramLeadMessage(record, false),
        message_id: messageId,
        reply_markup: { inline_keyboard: [] },
      })
    } catch (error) {
      if (error instanceof BotApiError && /not modified/i.test(error.description)) return
      log.warn(`[leads] telegram: сообщение о заявке ${record.id} не обновлено: ${errorMessage(error)}`)
    }
  }

  async function take(query: TgCallbackQuery, id: string) {
    const by = managerOf(query.from)
    const mark = { at: new Date().toISOString(), by }
    let record: LeadRecord | undefined
    try {
      record = await leads.update(id, (lead) => {
        if (lead.taken) return false
        lead.taken = mark
        return true
      })
    } catch (error) {
      log.error(`[leads] заявка ${id}: отметка «${TAKE_BUTTON}» не записана: ${errorMessage(error)}`)
      await answer(query, 'Не получилось сохранить отметку, попробуйте ещё раз')
      return
    }

    if (!record?.taken) {
      await answer(query, 'Этой заявки уже нет в журнале')
      if (query.message) {
        await chat.call('editMessageReplyMarkup', { message_id: query.message.message_id, reply_markup: { inline_keyboard: [] } })
          .catch(() => {})
      }
      return
    }

    const { taken } = record
    const mine = taken === mark
    if (mine) log.info(`[leads] заявка ${id} в работе: ${taken.by.name}`)
    await answer(query, mine ? 'Заявка за вами' : taken.by.id === by.id ? 'Заявка уже за вами' : `Заявка уже в работе: ${taken.by.name}`)

    const messageId = record.delivery.telegram.messageId ?? query.message?.message_id
    if (messageId !== undefined) await showTaken(record, messageId)
    await reminders?.dismiss(record)
  }

  async function onCallback(query: TgCallbackQuery) {
    const source = query.message?.chat
    if (!source || !chat.is(source.id)) {
      await answer(query, 'Кнопка работает только в чате менеджеров LETTA')
      if (source) await leave(source)
      return
    }

    const id = parseTakeAction(query.data)
    if (id) await take(query, id)
    else await answer(query)
  }

  async function onMembership({ chat: source, old_chat_member: before, new_chat_member: after }: TgChatMemberUpdated) {
    if (source.type === 'private') return
    if (!IN_CHAT.has(after.status)) {
      if (chat.is(source.id)) log.error('[leads] telegram: бота удалили из чата менеджеров — заявки туда не дойдут, пока его не вернут')
      return
    }
    if (!chat.is(source.id)) return leave(source)
    if (IN_CHAT.has(before.status)) return
    log.info('[leads] telegram: бота добавили в чат менеджеров')
    await sendHelp()
  }

  async function onMessage(message: TgMessage) {
    const source = message.chat
    if (chat.is(source.id)) {
      if (message.migrate_to_chat_id) return chat.migrate(message.migrate_to_chat_id)
      const command = commandOf(message.text)
      if (command === 'start' || command === 'help') await sendHelp()
      return
    }
    if (message.migrate_from_chat_id !== undefined && chat.is(message.migrate_from_chat_id)) return chat.migrate(source.id)
    if (source.type === 'private') return replyPrivately(source.id)
    await leave(source)
  }

  async function handleUpdate(update: TgUpdate) {
    if (update.callback_query) await onCallback(update.callback_query)
    else if (update.my_chat_member) await onMembership(update.my_chat_member)
    else if (update.message) await onMessage(update.message)
  }

  async function connect() {
    me = await api<TgUser>('getMe')
    log.info(`[leads] telegram: бот @${me.username} принимает обновления`)
    try {
      await api('setMyCommands', {
        commands: [{ command: 'help', description: 'Что умеет бот' }],
        scope: { type: 'chat', chat_id: chat.id },
      })
    } catch (error) {
      log.warn(`[leads] telegram: меню команд в чате менеджеров не задано: ${errorMessage(error)}`)
    }
  }

  async function dropWebhook(): Promise<boolean> {
    try {
      await api('deleteWebhook')
      log.warn('[leads] telegram: у бота был включён webhook — снял его, обновления принимаются через long polling')
      return true
    } catch {
      return false
    }
  }

  async function poll(signal: AbortSignal) {
    let offset: number | undefined
    let failures = 0
    let lastProblem = ''

    while (!signal.aborted) {
      try {
        if (!me) await connect()
        const updates = await api<TgUpdate[]>(
          'getUpdates',
          { offset, timeout: POLL_TIMEOUT_S, allowed_updates: ALLOWED_UPDATES },
          { signal, timeoutMs: (POLL_TIMEOUT_S + 15) * 1000 },
        )
        if (failures) log.info('[leads] telegram: связь с Bot API восстановлена')
        failures = 0
        lastProblem = ''

        for (const update of updates) {
          offset = update.update_id + 1
          try {
            await handleUpdate(update)
          } catch (error) {
            log.error(`[leads] telegram: обновление ${update.update_id} не обработано: ${errorMessage(error)}`)
          }
        }
      } catch (error) {
        if (signal.aborted) return
        if (error instanceof BotApiError && error.status === 409 && /webhook/i.test(error.description) && await dropWebhook()) continue

        failures += 1
        const delay = POLL_RETRY_MS[Math.min(failures, POLL_RETRY_MS.length) - 1]!
        const problem = errorMessage(error)
        if (problem !== lastProblem) {
          log.warn(`[leads] telegram: обновления не получены: ${problem}. ${pollingHint(error)}Повтор через ${formatDelay(delay)}`)
        }
        lastProblem = problem
        await sleep(delay)
      }
    }
  }

  return {
    handleUpdate,

    track(record) {
      reminders?.track(record)
    },

    async start() {
      if (controller) return
      controller = new AbortController()
      await reminders?.restore()
      void poll(controller.signal)
    },

    stop() {
      controller?.abort()
      reminders?.stop()
    },
  }
}
