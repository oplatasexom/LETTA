import { DeliveryError, errorMessage } from './types'
import type { LeadManager, Logger } from './types'

export interface WorkHours {
  /** Минуты от полуночи по Москве */
  from: number
  to: number
}

export interface ReminderSettings {
  afterMinutes: number
  /** Без часов — круглосуточно */
  hours?: WorkHours
}

export interface TelegramSettings {
  botToken: string
  chatId: string
  apiBase: string
  /** Принимать обновления (long polling): кнопка «Взял в работу», команды, напоминания */
  polling: boolean
  reminder?: ReminderSettings
}

export interface TgUser {
  id: number
  is_bot?: boolean
  first_name: string
  last_name?: string
  username?: string
}

export interface TgChat {
  id: number
  type: 'private' | 'group' | 'supergroup' | 'channel'
  title?: string
}

export interface TgMessage {
  message_id: number
  chat: TgChat
  from?: TgUser
  text?: string
  migrate_to_chat_id?: number
  migrate_from_chat_id?: number
}

export interface TgCallbackQuery {
  id: string
  from: TgUser
  message?: TgMessage
  data?: string
}

export interface TgChatMemberUpdated {
  chat: TgChat
  from: TgUser
  old_chat_member: { status: string }
  new_chat_member: { status: string }
}

export interface TgUpdate {
  update_id: number
  message?: TgMessage
  callback_query?: TgCallbackQuery
  my_chat_member?: TgChatMemberUpdated
}

export interface InlineKeyboard {
  inline_keyboard: { text: string, callback_data: string }[][]
}

export class BotApiError extends DeliveryError {
  constructor(
    message: string,
    /** HTTP-статус ответа; нет — Bot API недоступен */
    readonly status?: number,
    readonly description = '',
    retryAfterMs?: number,
    /** Группу преобразовали в супергруппу, у неё новый id */
    readonly migrateToChatId?: number,
  ) {
    super(message, retryAfterMs)
    this.name = 'BotApiError'
  }
}

export interface BotApiCallOptions {
  timeoutMs?: number
  signal?: AbortSignal
}

export type BotApi = <T = unknown>(method: string, params?: Record<string, unknown>, options?: BotApiCallOptions) => Promise<T>

interface BotApiReply {
  ok?: boolean
  result?: unknown
  description?: string
  parameters?: { retry_after?: number, migrate_to_chat_id?: number }
}

const TIMEOUT_MS = 10_000

export function createBotApi(settings: Pick<TelegramSettings, 'botToken' | 'apiBase'>, fetchImpl: typeof fetch = fetch): BotApi {
  const hideToken = (text: string) => text.split(settings.botToken).join('***')

  return async <T>(method: string, params: Record<string, unknown> = {}, options: BotApiCallOptions = {}) => {
    const timeout = AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS)
    let response: Response
    try {
      response = await fetchImpl(`${settings.apiBase}/bot${settings.botToken}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(params),
        signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
      })
    } catch (error) {
      throw new BotApiError(hideToken(`Bot API недоступен: ${errorMessage(error)}`))
    }

    const reply = await response.json().catch(() => null) as BotApiReply | null
    if (response.ok && reply?.ok) return reply.result as T

    const retryAfter = reply?.parameters?.retry_after
    throw new BotApiError(
      hideToken(`Bot API ответил ${response.status}${reply?.description ? `: ${reply.description}` : ''}`),
      response.status,
      reply?.description,
      typeof retryAfter === 'number' && retryAfter > 0 ? retryAfter * 1000 : undefined,
      reply?.parameters?.migrate_to_chat_id,
    )
  }
}

/** Чат менеджеров. Если группу преобразовали в супергруппу, переходит на новый id сам */
export interface ManagersChat {
  readonly id: string
  is: (chatId: number | string) => boolean
  /** Вызов Bot API с chat_id чата менеджеров */
  call: <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>
  migrate: (to: number | string) => void
}

export function createManagersChat(api: BotApi, chatId: string, log: Logger = console): ManagersChat {
  let id = chatId

  const chat: ManagersChat = {
    get id() {
      return id
    },

    is: other => String(other) === id,

    async call<T>(method: string, params: Record<string, unknown> = {}) {
      try {
        return await api<T>(method, { ...params, chat_id: id })
      } catch (error) {
        if (!(error instanceof BotApiError) || !error.migrateToChatId) throw error
        chat.migrate(error.migrateToChatId)
        return await api<T>(method, { ...params, chat_id: id })
      }
    },

    migrate(to) {
      const next = String(to)
      if (next === id) return
      log.error(`[leads] telegram: чат менеджеров ${id} преобразован в супергруппу с id ${next}. Бот уже пишет туда, `
        + `но впишите NUXT_LEADS_TELEGRAM_CHAT_ID=${next}, иначе после перезапуска он снова начнёт со старого id`)
      id = next
    },
  }
  return chat
}

export function managerOf(user: TgUser): LeadManager {
  return {
    id: user.id,
    name: [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || (user.username ? `@${user.username}` : `id ${user.id}`),
    ...(user.username ? { username: user.username } : {}),
  }
}
