import type { LeadType } from '#shared/schemas/lead'
import { formatPhone } from '#shared/utils/phone'
import type { InlineKeyboard } from './telegram'
import type { LeadRecord } from './types'

const TYPE_TITLES: Record<LeadType, string> = {
  dealer: 'стать дилером',
  price_list: 'оптовый прайс-лист',
  callback: 'обратный звонок',
}

const UTM_PARAMS = [
  ['utmSource', 'utm_source'],
  ['utmMedium', 'utm_medium'],
  ['utmCampaign', 'utm_campaign'],
  ['utmContent', 'utm_content'],
  ['utmTerm', 'utm_term'],
] as const

// Лимит Telegram — 4096 символов на сообщение; с этими обрезками худший случай укладывается с запасом
const VALUE_LIMIT = 200
const URL_LIMIT = 300
const UTM_LIMIT = 100
const COMMENT_LIMIT = 1000

const moscowDate = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const moscowTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  hour: '2-digit',
  minute: '2-digit',
})

export interface LeadMessageField {
  label: string
  value: string
  /** Значение с новой строки — для комментария */
  block?: boolean
}

export interface LeadMessage {
  id: string
  title: string
  subject: string
  fields: LeadMessageField[]
  sentAt: string
}

function clip(value: string, limit = VALUE_LIMIT): string {
  const clean = value.trim()
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
}

function oneLine(value: string, limit = VALUE_LIMIT): string {
  return clip(value.replace(/\s+/g, ' '), limit)
}

function pageUrl(siteUrl: string, page: string): string {
  return page.startsWith('/') && !page.startsWith('//') ? `${siteUrl}${page}` : page
}

export function buildLeadMessage(record: LeadRecord): LeadMessage {
  const { lead } = record
  const title = `Заявка с сайта: ${TYPE_TITLES[lead.type]}`
  const name = oneLine(lead.name)
  const phone = formatPhone(lead.phone)

  const fields: LeadMessageField[] = [
    { label: 'Имя', value: name },
    { label: 'Телефон', value: phone },
  ]

  if (lead.email) fields.push({ label: 'E-mail', value: oneLine(lead.email) })
  if (lead.city?.trim()) fields.push({ label: 'Город', value: oneLine(lead.city) })
  if (lead.comment?.trim()) fields.push({ label: 'Комментарий', value: clip(lead.comment, COMMENT_LIMIT), block: true })

  if (lead.productSlug) {
    const slug = oneLine(lead.productSlug)
    fields.push({
      label: 'Товар',
      value: record.productName
        ? `${oneLine(record.productName)}\n${record.siteUrl}/product/${encodeURIComponent(lead.productSlug)}`
        : `${slug} (нет в каталоге)`,
    })
  }

  if (lead.source?.page) {
    fields.push({ label: 'Страница', value: oneLine(pageUrl(record.siteUrl, lead.source.page), URL_LIMIT) })
  }

  const utm = UTM_PARAMS.flatMap(([key, param]) => {
    const value = lead.source?.[key]
    return value?.trim() ? [`${param}=${oneLine(value, UTM_LIMIT)}`] : []
  })
  if (utm.length) fields.push({ label: 'UTM', value: utm.join(', ') })

  const createdAt = new Date(record.createdAt)

  return {
    id: record.id,
    title,
    subject: `${title} — ${name}, ${phone}`,
    fields,
    sentAt: `Отправлена ${moscowDate.format(createdAt)} в ${moscowTime.format(createdAt)} по Москве`,
  }
}

export function renderPlainText(message: LeadMessage): string {
  return [
    message.title,
    '',
    ...message.fields.map(field => `${field.label}:${field.block ? '\n' : ' '}${field.value}`),
    '',
    message.sentAt,
    `ID заявки: ${message.id}`,
  ].join('\n')
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function renderTelegramHtml(message: LeadMessage): string {
  return [
    `<b>${escapeHtml(message.title)}</b>`,
    '',
    ...message.fields.map(field =>
      `<b>${escapeHtml(field.label)}:</b>${field.block ? '\n' : ' '}${escapeHtml(field.value)}`),
    '',
    escapeHtml(message.sentAt),
    `<code>${escapeHtml(message.id)}</code>`,
  ].join('\n')
}

const TAKE_ACTION = 'take:'
export const TAKE_BUTTON = 'Взял в работу'

export function takeKeyboard(id: string): InlineKeyboard {
  return { inline_keyboard: [[{ text: TAKE_BUTTON, callback_data: `${TAKE_ACTION}${id}` }]] }
}

/** id заявки из нажатой кнопки «Взял в работу» */
export function parseTakeAction(data: string | undefined): string | undefined {
  const id = data?.startsWith(TAKE_ACTION) ? data.slice(TAKE_ACTION.length) : ''
  return /^[\w-]{1,64}$/.test(id) ? id : undefined
}

export function renderTaken(taken: NonNullable<LeadRecord['taken']>): string {
  const who = taken.by.username ? `${taken.by.name} (@${taken.by.username})` : taken.by.name
  const at = new Date(taken.at)
  return `✅ <b>В работе:</b> ${escapeHtml(who)}, ${moscowDate.format(at)} в ${moscowTime.format(at)}`
}

export interface TelegramLeadMessage {
  text: string
  parse_mode: 'HTML'
  link_preview_options: { is_disabled: true }
  reply_markup?: InlineKeyboard
}

export function renderReminder(record: LeadRecord): { text: string, parse_mode: 'HTML' } {
  return {
    text: `⏰ <b>Заявку пока никто не взял в работу</b>\n${escapeHtml(buildLeadMessage(record).subject)}`,
    parse_mode: 'HTML',
  }
}

/** Заявка в чате менеджеров: с кнопкой «Взял в работу» или с отметкой, кто её взял */
export function telegramLeadMessage(record: LeadRecord, takeButton: boolean): TelegramLeadMessage {
  const text = renderTelegramHtml(buildLeadMessage(record))
  return {
    text: record.taken ? `${text}\n\n${renderTaken(record.taken)}` : text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(takeButton && !record.taken ? { reply_markup: takeKeyboard(record.id) } : {}),
  }
}
