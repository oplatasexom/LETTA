import type { LeadRequest } from '#shared/schemas/lead'
import { PRIVACY_POLICY_VERSION } from '#shared/utils/privacy'
import { CHANNEL_NAMES } from './types'
import type { ChannelName, LeadRecord } from './types'

const SOURCE_LIMIT = 500

export interface LeadRecordInput {
  id: string
  createdAt: string
  request: LeadRequest
  ip?: string
  siteUrl: string
  productName?: string
  channels: ChannelName[]
}

export function createLeadRecord({ id, createdAt, request, ip, siteUrl, productName, channels }: LeadRecordInput): LeadRecord {
  const { consent, hp, source, ...lead } = request

  return {
    id,
    createdAt,
    ...(ip ? { ip } : {}),
    siteUrl: siteUrl.replace(/\/+$/, ''),
    lead: {
      ...lead,
      // поля source не ограничены схемой, а журнал, письмо и Telegram — да
      ...(source
        ? { source: Object.fromEntries(Object.entries(source).map(([key, value]) => [key, value?.slice(0, SOURCE_LIMIT)])) }
        : {}),
    },
    ...(productName ? { productName } : {}),
    consent: { given: consent, at: createdAt, policyVersion: PRIVACY_POLICY_VERSION },
    delivery: Object.fromEntries(CHANNEL_NAMES.map(name => [
      name,
      { status: channels.includes(name) ? 'pending' : 'skipped', attempts: 0 },
    ])) as LeadRecord['delivery'],
  }
}
