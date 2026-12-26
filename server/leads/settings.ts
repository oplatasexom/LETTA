import { resolve } from 'node:path'
import { SMTP_TLS_MODES } from './channels'
import type { EmailSettings, SmtpTls } from './channels'
import { parseWorkHours } from './reminders'
import type { ReminderSettings, TelegramSettings } from './telegram'

export const DEFAULT_LEADS_DIR = '.data/leads'
export const DEFAULT_RETENTION_DAYS = 30
export const DEFAULT_TELEGRAM_API = 'https://api.telegram.org'
export const DEFAULT_REMIND_AFTER_MINUTES = 30
export const DEFAULT_REMIND_HOURS = '9-21'

/** runtimeConfig.leads; значения из env могут прийти числами (destr) */
export interface LeadsRuntimeConfig {
  journalOnly?: unknown
  dir?: unknown
  retentionDays?: unknown
  smtp?: Record<string, unknown>
  telegram?: Record<string, unknown>
}

export interface LeadSettings {
  journalOnly: boolean
  dir: string
  retentionDays: number
  email?: EmailSettings
  telegram?: TelegramSettings
  warnings: string[]
}

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value).trim()
}

function readEmail(smtp: Record<string, unknown>, warnings: string[]): EmailSettings | undefined {
  const host = text(smtp.host)
  const to = text(smtp.to).split(/[,;]/).map(address => address.trim()).filter(Boolean)
  const user = text(smtp.user)
  const password = smtp.password === undefined || smtp.password === null ? '' : String(smtp.password)
  const from = text(smtp.from) || user

  const missing = [
    !host && 'NUXT_LEADS_SMTP_HOST',
    !to.length && 'NUXT_LEADS_SMTP_TO',
    !from && 'NUXT_LEADS_SMTP_FROM',
    user && !password && 'NUXT_LEADS_SMTP_PASSWORD',
  ].filter(Boolean)

  if (missing.length) {
    warnings.push(`почта не настроена, канал пропускается: не задано ${missing.join(', ')}`)
    return undefined
  }

  const port = Number(smtp.port) || 465
  const fallbackTls: SmtpTls = port === 465 ? 'tls' : 'starttls'
  const tlsValue = text(smtp.tls).toLowerCase()
  let tls: SmtpTls = fallbackTls
  if (SMTP_TLS_MODES.includes(tlsValue as SmtpTls)) {
    tls = tlsValue as SmtpTls
  } else if (tlsValue) {
    warnings.push(`NUXT_LEADS_SMTP_TLS="${tlsValue}" не распознан (нужно tls, starttls или none), беру ${fallbackTls}`)
  }

  return {
    host,
    port,
    tls,
    ...(user ? { user, password } : {}),
    from,
    to,
  }
}

function readFlag(value: unknown, name: string, fallback: boolean, warnings: string[]): boolean {
  const flag = text(value).toLowerCase()
  if (!flag) return fallback
  if (['true', '1', 'yes', 'on'].includes(flag)) return true
  if (['false', '0', 'no', 'off'].includes(flag)) return false
  warnings.push(`${name}="${flag}" не распознан (нужно true или false), беру ${fallback}`)
  return fallback
}

function readReminder(telegram: Record<string, unknown>, warnings: string[]): ReminderSettings | undefined {
  const minutesValue = text(telegram.remindAfterMinutes)
  let afterMinutes = minutesValue ? Number(minutesValue) : DEFAULT_REMIND_AFTER_MINUTES
  if (!Number.isInteger(afterMinutes) || afterMinutes < 0) {
    warnings.push(`NUXT_LEADS_TELEGRAM_REMIND_AFTER_MINUTES="${minutesValue}" — нужно целое число минут (0 — без напоминаний), беру ${DEFAULT_REMIND_AFTER_MINUTES}`)
    afterMinutes = DEFAULT_REMIND_AFTER_MINUTES
  }
  if (!afterMinutes) return undefined

  const hoursValue = text(telegram.remindHours)
  let hours = parseWorkHours(hoursValue || DEFAULT_REMIND_HOURS)
  if (!hours) {
    warnings.push(`NUXT_LEADS_TELEGRAM_REMIND_HOURS="${hoursValue}" не распознан (нужно, например, 9-21 или 9:30-18:00), беру ${DEFAULT_REMIND_HOURS}`)
    hours = parseWorkHours(DEFAULT_REMIND_HOURS)
  }

  const allDay = hours?.from === 0 && hours.to === 24 * 60
  return { afterMinutes, ...(hours && !allDay ? { hours } : {}) }
}

function readTelegram(telegram: Record<string, unknown>, warnings: string[]): TelegramSettings | undefined {
  const botToken = text(telegram.botToken)
  const chatId = text(telegram.chatId)

  const missing = [
    !botToken && 'NUXT_LEADS_TELEGRAM_BOT_TOKEN',
    !chatId && 'NUXT_LEADS_TELEGRAM_CHAT_ID',
  ].filter(Boolean)

  if (missing.length) {
    warnings.push(`Telegram не настроен, канал пропускается: не задано ${missing.join(', ')}`)
    return undefined
  }

  let polling = readFlag(telegram.polling, 'NUXT_LEADS_TELEGRAM_POLLING', true, warnings)
  // Кнопки и команды сверяют чат по числовому id; @username годится только для отправки
  if (polling && !/^-?\d+$/.test(chatId)) {
    warnings.push(`NUXT_LEADS_TELEGRAM_CHAT_ID="${chatId}" — не числовой id: заявки отправляются, но кнопка, команды и напоминания выключены. Узнать id: pnpm leads:telegram-chat`)
    polling = false
  }

  const reminder = polling ? readReminder(telegram, warnings) : undefined
  return {
    botToken,
    chatId,
    apiBase: (text(telegram.apiBase) || DEFAULT_TELEGRAM_API).replace(/\/+$/, ''),
    polling,
    ...(reminder ? { reminder } : {}),
  }
}

export function readLeadSettings(config: LeadsRuntimeConfig = {}, cwd = process.cwd()): LeadSettings {
  const warnings: string[] = []

  let retentionDays = Number(text(config.retentionDays))
  if (!Number.isInteger(retentionDays) || retentionDays < 1) {
    if (text(config.retentionDays)) {
      warnings.push(`NUXT_LEADS_RETENTION_DAYS="${text(config.retentionDays)}" — нужно целое число дней от 1, беру ${DEFAULT_RETENTION_DAYS}`)
    }
    retentionDays = DEFAULT_RETENTION_DAYS
  }

  const journalOnly = readFlag(config.journalOnly, 'NUXT_LEADS_JOURNAL_ONLY', false, warnings)
  return {
    journalOnly,
    dir: resolve(cwd, text(config.dir) || DEFAULT_LEADS_DIR),
    retentionDays,
    email: journalOnly ? undefined : readEmail(config.smtp ?? {}, warnings),
    telegram: journalOnly ? undefined : readTelegram(config.telegram ?? {}, warnings),
    warnings,
  }
}
