import type { LeadRequest } from '#shared/schemas/lead'

export const CHANNEL_NAMES = ['email', 'telegram'] as const
export type ChannelName = typeof CHANNEL_NAMES[number]

export interface ChannelDelivery {
  status: 'pending' | 'sent' | 'skipped'
  attempts: number
  lastAttemptAt?: string
  lastError?: string
  sentAt?: string
  messageId?: number
}

/** Менеджер из чата Telegram */
export interface LeadManager {
  id: number
  name: string
  username?: string
}

export interface LeadRecord {
  id: string
  createdAt: string
  ip?: string
  siteUrl: string
  lead: Omit<LeadRequest, 'consent' | 'hp'>
  productName?: string
  consent: { given: true, at: string, policyVersion: string }
  delivery: Record<ChannelName, ChannelDelivery>
  taken?: { at: string, by: LeadManager }
  reminder?: { at: string, messageId: number }
}

export interface LeadChannel {
  name: ChannelName
  send: (record: LeadRecord) => Promise<{ messageId?: number }>
}

export interface LeadStore {
  list: () => Promise<LeadRecord[]>
  find: (id: string) => Promise<LeadRecord | undefined>
  /** change возвращает false, если менять нечего. Изменения одной заявки идут по очереди */
  update: (id: string, change: (record: LeadRecord) => boolean) => Promise<LeadRecord | undefined>
}

export class DeliveryError extends Error {
  constructor(message: string, readonly retryAfterMs?: number) {
    super(message)
    this.name = 'DeliveryError'
  }
}

export interface Logger {
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const cause = error.cause instanceof Error ? error.cause.message : ''
  return cause && !error.message.includes(cause) ? `${error.message} (${cause})` : error.message
}
