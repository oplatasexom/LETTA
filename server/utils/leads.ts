import { randomUUID } from 'node:crypto'
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'
import type { LeadRequest } from '#shared/schemas/lead'
import { createLeadBot } from '../leads/bot'
import type { LeadBot } from '../leads/bot'
import { createEmailChannel, createTelegramChannel } from '../leads/channels'
import { createLeadDelivery } from '../leads/delivery'
import { createLeadJournal } from '../leads/journal'
import { createLeadRecord } from '../leads/record'
import { readLeadSettings } from '../leads/settings'
import { createBotApi, createManagersChat } from '../leads/telegram'
import { errorMessage } from '../leads/types'
import type { ChannelName, LeadChannel, LeadRecord } from '../leads/types'
import { productBySlug } from '../catalog'

const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000

export interface LeadService {
  journalOnly: boolean
  ready: () => boolean
  channels: ChannelName[]
  submit: (record: LeadRecord) => Promise<boolean>
  start: () => Promise<void>
  stop: () => void
}

let service: LeadService | undefined

function createLeadService(): LeadService {
  const settings = readLeadSettings(useRuntimeConfig().leads)
  const journal = createLeadJournal(settings.dir)

  const channels: LeadChannel[] = []
  if (settings.email) channels.push(createEmailChannel(settings.email))

  const { telegram } = settings
  const api = telegram ? createBotApi(telegram) : undefined
  const chat = telegram && api ? createManagersChat(api, telegram.chatId) : undefined
  if (telegram && chat) channels.push(createTelegramChannel(chat, { takeButton: telegram.polling }))

  let bot: LeadBot | undefined
  const delivery = createLeadDelivery({
    journal,
    channels,
    onSent: (record, channel) => {
      if (channel === 'telegram') bot?.track(record)
    },
  })
  if (telegram?.polling && api && chat) {
    bot = createLeadBot({ api, chat, leads: delivery, reminder: telegram.reminder })
  }

  let purgeTimer: ReturnType<typeof setInterval> | undefined

  let ready = false
  let probeTimer: ReturnType<typeof setInterval> | undefined
  let probing = false
  async function probe() {
    if (probing || !channels.length) return
    probing = true
    try {
      const file = join(journal.dir, '.probe-' + randomUUID())
      await writeFile(file, '', { flag: 'wx', mode: 0o600 })
      await rm(file)
      const delayed = delivery.overdue()
      if (delayed) console.error('[leads] Заявок с задержкой доставки от 5 минут:', delayed)
      ready = delayed === 0
    } catch (error) {
      ready = false
      console.error('[leads] Журнал недоступен:', errorMessage(error))
    } finally {
      probing = false
    }
  }

  async function purge() {
    try {
      await delivery.purge(settings.retentionDays)
    } catch (error) {
      console.error(`[leads] очистка журнала не удалась: ${errorMessage(error)}`)
    }
  }

  return {
    journalOnly: settings.journalOnly,
    channels: channels.map(channel => channel.name),
    ready: () => ready,
    submit: record => channels.length || settings.journalOnly ? delivery.submit(record) : Promise.resolve(false),

    async start() {
      for (const warning of settings.warnings) console.warn(`[leads] ${warning}`)
      if (settings.journalOnly) console.info('[leads] Демо: уведомления отключены, используется только журнал')
      else if (!channels.length) console.error('[leads] Нет каналов доставки, прием заявок отключен')

      probeTimer = setInterval(probe, 60_000)
      probeTimer.unref()

      try {
        await journal.ensureDir()
      } catch (error) {
        console.error(`[leads] каталог журнала ${settings.dir} недоступен: ${errorMessage(error)}`)
        await bot?.start()
        return
      }

      await probe()
      await purge()
      purgeTimer = setInterval(purge, PURGE_INTERVAL_MS)
      purgeTimer.unref()

      try {
        const resumed = await delivery.resume()
        if (resumed) console.info(`[leads] недоставленных заявок в журнале: ${resumed}, отправляю`)
      } catch (error) {
        console.error(`[leads] журнал не прочитан: ${errorMessage(error)}`)
      }

      await bot?.start()
    },

    stop() {
      clearInterval(probeTimer)
      clearInterval(purgeTimer)
      delivery.stop()
      bot?.stop()
    },
  }
}

export function useLeadService(): LeadService {
  service ??= createLeadService()
  return service
}

/** Сохраняет заявку и ставит её доставку в очередь */
export function acceptLead(event: H3Event, request: LeadRequest, accepted: { id: string, createdAt: string }): Promise<boolean> {
  const leads = useLeadService()
  const siteUrl = getSiteConfig(event).url
    || getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin

  const product = request.productSlug ? productBySlug.get(request.productSlug) : undefined
  return leads.submit(createLeadRecord({
    ...accepted,
    request,
    ip: getRequestIP(event, { xForwardedFor: true }),
    siteUrl,
    productName: product ? `${product.name} (арт. ${product.sku})` : undefined,
    channels: leads.channels,
  }))
}
