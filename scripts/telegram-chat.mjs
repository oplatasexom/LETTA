// pnpm leads:telegram-chat, показывает чаты, где бот видел обновления, и их chat id
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const DEFAULT_API = 'https://api.telegram.org'

const CHAT_TYPES = {
  private: 'личка',
  group: 'группа',
  supergroup: 'супергруппа',
  channel: 'канал',
}

const IN_CHAT = new Set(['creator', 'administrator', 'member', 'restricted'])

function chatTitle(chat) {
  const name = [chat.first_name, chat.last_name].filter(Boolean).join(' ')
  return chat.title || name || (chat.username ? `@${chat.username}` : '')
}

/** Чаты из ответа getUpdates: сначала группы и каналы, последние сверху */
export function collectChats(updates) {
  const chats = new Map()

  const see = (chat, extra = {}) => {
    const known = chats.get(chat.id)
    chats.delete(chat.id)
    chats.set(chat.id, { ...known, id: chat.id, type: chat.type, title: chatTitle(chat) || known?.title || '', ...extra })
  }

  for (const update of updates) {
    const message = update.message ?? update.edited_message ?? update.channel_post
      ?? update.edited_channel_post ?? update.callback_query?.message
    if (message?.chat) {
      const migratedTo = message.migrate_to_chat_id
      see(message.chat, migratedTo ? { migratedTo } : {})
      if (migratedTo && !chats.has(migratedTo)) see({ id: migratedTo, type: 'supergroup', title: chatTitle(message.chat) })
    }

    const member = update.my_chat_member
    if (member?.chat) see(member.chat, { botInChat: IN_CHAT.has(member.new_chat_member?.status) })
  }

  const list = [...chats.values()].reverse()
  return [...list.filter(chat => chat.type !== 'private'), ...list.filter(chat => chat.type === 'private')]
}

function hideToken(text, token) {
  return token ? String(text).split(token).join('***') : String(text)
}

/** getMe и getUpdates без offset, обновления не подтверждаются, сервер сайта их тоже получит */
export async function inspectBot({ token, apiBase = DEFAULT_API, fetch: fetchImpl = fetch }) {
  const base = apiBase.replace(/\/+$/, '')

  async function call(method, params = {}) {
    let response
    try {
      response = await fetchImpl(`${base}/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(15_000),
      })
    } catch (error) {
      const cause = error?.cause?.message ? ` (${error.cause.message})` : ''
      throw new Error(hideToken(
        `Не удалось связаться с ${base}: ${error?.message ?? error}${cause}.\n`
        + '  Если Telegram с этой машины недоступен, укажите прокси в NUXT_LEADS_TELEGRAM_API_BASE.',
        token,
      ), { cause: error })
    }

    const reply = await response.json().catch(() => null)
    if (response.ok && reply?.ok) return reply.result

    const description = reply?.description ?? ''
    if (response.status === 401 || response.status === 404) {
      throw new Error('Telegram не принял токен: проверьте NUXT_LEADS_TELEGRAM_BOT_TOKEN (его выдаёт @BotFather).')
    }
    throw Object.assign(
      new Error(hideToken(`Bot API ответил ${response.status}${description ? `: ${description}` : ''}`, token)),
      { status: response.status, description },
    )
  }

  const bot = await call('getMe')
  const notes = []
  let updates
  try {
    updates = await call('getUpdates', { timeout: 0 })
  } catch (error) {
    if (error.status !== 409) throw error
    if (!/webhook/i.test(error.description)) {
      throw new Error('Обновления этого бота сейчас забирает другой процесс — сервер сайта или запущенный pnpm dev.\n'
        + '  Остановите его и запустите команду снова; на работающем сервере id нового чата пишется в лог.', { cause: error })
    }
    await call('deleteWebhook')
    notes.push('У бота был включён webhook — снял его: сайт получает обновления через long polling.')
    updates = await call('getUpdates', { timeout: 0 })
  }

  return { bot, chats: collectChats(updates), notes }
}

function chatNote(chat) {
  if (chat.migratedTo) return `стала супергруппой, новый id ${chat.migratedTo}`
  if (chat.botInChat === false) return 'бота в чате уже нет'
  return ''
}

function print({ bot, chats, notes }) {
  const out = ['', `  Бот @${bot.username} («${bot.first_name}»)`, ...notes.map(note => `  ${note}`), '']

  if (!chats.length) {
    out.push(
      '  Telegram не прислал боту ни одного обновления за последние 24 часа.',
      `  Добавьте бота в чат менеджеров и напишите там /start@${bot.username}, затем запустите команду снова.`,
      '  Если бот уже работает на сервере, он сам забирает обновления и здесь будет пусто:',
      '  id нового чата тогда ищите в логе сервера.',
      '',
    )
    console.log(out.join('\n'))
    return
  }

  const idWidth = Math.max(...chats.map(chat => String(chat.id).length))
  const typeWidth = Math.max(...chats.map(chat => (CHAT_TYPES[chat.type] ?? chat.type).length))
  out.push('  Чаты, откуда боту приходили обновления (Telegram хранит их 24 часа):', '')
  for (const chat of chats) {
    const note = chatNote(chat)
    out.push(`    ${String(chat.id).padEnd(idWidth)}  ${(CHAT_TYPES[chat.type] ?? chat.type).padEnd(typeWidth)}  ${chat.title}${note ? ` — ${note}` : ''}`)
  }

  const groups = chats.filter(chat => chat.type !== 'private' && !chat.migratedTo && chat.botInChat !== false)
  out.push('')
  if (groups.length === 1) {
    out.push('  Впишите id чата менеджеров в .env и в переменные окружения сервера:', '', `    NUXT_LEADS_TELEGRAM_CHAT_ID=${groups[0].id}`)
  } else if (groups.length > 1) {
    out.push('  Выберите чат менеджеров по названию и впишите его id в .env и в переменные окружения сервера:', '', '    NUXT_LEADS_TELEGRAM_CHAT_ID=<id из списка>')
  } else {
    out.push(`  Групп среди них нет: добавьте бота в чат менеджеров, напишите там /start@${bot.username} и запустите команду снова.`)
  }
  out.push('')
  console.log(out.join('\n'))
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  try {
    process.loadEnvFile(join(root, '.env'))
  } catch {
    // .env может отсутствовать, тогда берём переменные окружения
  }

  const token = process.env.NUXT_LEADS_TELEGRAM_BOT_TOKEN?.trim()
  if (!token) {
    console.error('\n  Нужен NUXT_LEADS_TELEGRAM_BOT_TOKEN в .env (см. .env.example): токен выдаёт @BotFather.\n')
    process.exit(1)
  }

  try {
    print(await inspectBot({ token, apiBase: process.env.NUXT_LEADS_TELEGRAM_API_BASE?.trim() || DEFAULT_API }))
  } catch (error) {
    console.error(`\n  ${hideToken(error.message, token)}\n`)
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
