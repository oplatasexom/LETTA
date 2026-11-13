import { describe, expect, it, vi } from 'vitest'
import { collectChats, inspectBot } from './telegram-chat.mjs'

const TOKEN = '123456:secret-token'
const BOT = { id: 123456, is_bot: true, first_name: 'LETTA — заявки', username: 'letta_leads_bot' }

const managers = { id: -1001234567890, type: 'supergroup', title: 'Менеджеры LETTA' }
const ivan = { id: 501, type: 'private', first_name: 'Иван', last_name: 'Петров' }

type Reply = { status?: number, body: unknown }

function botApi(handlers: Record<string, (params: Record<string, unknown>) => Reply>) {
  return vi.fn(async (url: string, init: RequestInit) => {
    const method = url.split('/').pop()!
    const handler = handlers[method]
    const { status = 200, body } = handler
      ? handler(JSON.parse(String(init.body)))
      : { status: 404, body: { ok: false, description: 'Not Found' } }
    return Response.json(body, { status })
  })
}

const ok = (result: unknown): Reply => ({ body: { ok: true, result } })

describe('поиск chat id', () => {
  it('собирает чаты из разных обновлений: группы сверху, последние первыми', () => {
    const chats = collectChats([
      { update_id: 1, message: { message_id: 1, chat: ivan, text: '/start' } },
      { update_id: 2, my_chat_member: { chat: { id: -4001, type: 'group', title: 'Старый чат' }, new_chat_member: { status: 'member' } } },
      { update_id: 3, message: { message_id: 2, chat: { id: -4001, type: 'group', title: 'Старый чат' }, migrate_to_chat_id: -1001234567890 } },
      { update_id: 4, my_chat_member: { chat: { id: -4002, type: 'group', title: 'Чужая группа' }, new_chat_member: { status: 'left' } } },
      { update_id: 5, callback_query: { id: 'q', message: { message_id: 3, chat: managers } } },
    ])

    expect(chats).toEqual([
      { id: -1001234567890, type: 'supergroup', title: 'Менеджеры LETTA' },
      { id: -4002, type: 'group', title: 'Чужая группа', botInChat: false },
      { id: -4001, type: 'group', title: 'Старый чат', botInChat: true, migratedTo: -1001234567890 },
      { id: 501, type: 'private', title: 'Иван Петров' },
    ])
  })

  it('спрашивает getMe и getUpdates без offset — обновления остаются серверу', async () => {
    const fetchMock = botApi({
      getMe: () => ok(BOT),
      getUpdates: () => ok([{ update_id: 10, my_chat_member: { chat: managers, new_chat_member: { status: 'member' } } }]),
    })

    const result = await inspectBot({ token: TOKEN, apiBase: 'http://telegram.test/', fetch: fetchMock })

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `http://telegram.test/bot${TOKEN}/getMe`,
      `http://telegram.test/bot${TOKEN}/getUpdates`,
    ])
    expect(JSON.parse(String(fetchMock.mock.calls[1]![1].body))).toEqual({ timeout: 0 })
    expect(result.bot.username).toBe('letta_leads_bot')
    expect(result.chats).toEqual([{ id: managers.id, type: 'supergroup', title: 'Менеджеры LETTA', botInChat: true }])
  })

  it('неверный токен и недоступный Telegram объясняет, токен не печатает', async () => {
    const rejected = botApi({ getMe: () => ({ status: 401, body: { ok: false, error_code: 401, description: 'Unauthorized' } }) })
    await expect(inspectBot({ token: TOKEN, fetch: rejected })).rejects.toThrow('Telegram не принял токен')

    const offline = vi.fn(async (url: string) => {
      throw new TypeError('fetch failed', { cause: new Error(`connect ETIMEDOUT ${url}`) })
    })
    const error: Error = await inspectBot({ token: TOKEN, apiBase: 'http://telegram.test', fetch: offline }).catch(caught => caught)
    expect(error.message).toContain('Не удалось связаться с http://telegram.test')
    expect(error.message).toContain('NUXT_LEADS_TELEGRAM_API_BASE')
    expect(error.message).not.toContain(TOKEN)
  })

  it('снимает webhook, если он мешает getUpdates', async () => {
    let webhook = true
    const fetchMock = botApi({
      getMe: () => ok(BOT),
      deleteWebhook: () => {
        webhook = false
        return ok(true)
      },
      getUpdates: () => webhook
        ? { status: 409, body: { ok: false, description: 'Conflict: can\'t use getUpdates method while webhook is active; use deleteWebhook to delete the webhook first' } }
        : ok([]),
    })

    const result = await inspectBot({ token: TOKEN, fetch: fetchMock })
    expect(webhook).toBe(false)
    expect(result.notes).toEqual([expect.stringContaining('webhook')])
    expect(result.chats).toEqual([])
  })

  it('обновления забирает другой процесс — подсказывает, где искать id', async () => {
    const fetchMock = botApi({
      getMe: () => ok(BOT),
      getUpdates: () => ({ status: 409, body: { ok: false, description: 'Conflict: terminated by other getUpdates request; make sure that only one bot instance is running' } }),
    })

    await expect(inspectBot({ token: TOKEN, fetch: fetchMock })).rejects.toThrow('другой процесс')
  })
})
