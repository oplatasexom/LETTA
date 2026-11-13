import { describe, expect, it } from 'vitest'
import { PRIVACY_POLICY_VERSION } from '#shared/utils/privacy'
import { createLeadRecord } from './record'

describe('запись журнала', () => {
  const record = createLeadRecord({
    id: 'lead-1',
    createdAt: '2026-11-13T10:45:00.000Z',
    request: {
      type: 'dealer',
      name: 'Анна',
      phone: '+79535770304',
      consent: true,
      source: { page: '/partners', utmCampaign: 'x'.repeat(2000) },
      hp: '',
    },
    ip: '203.0.113.7',
    siteUrl: 'https://letta.ru/',
    channels: ['telegram'],
  })

  it('хранит факт согласия, его время и версию политики', () => {
    expect(record.consent).toEqual({ given: true, at: '2026-11-13T10:45:00.000Z', policyVersion: PRIVACY_POLICY_VERSION })
    expect(record.lead).not.toHaveProperty('consent')
    expect(record.lead).not.toHaveProperty('hp')
  })

  it('по каждому каналу заводит статус: ненастроенный сразу пропущен', () => {
    expect(record.delivery).toEqual({
      email: { status: 'skipped', attempts: 0 },
      telegram: { status: 'pending', attempts: 0 },
    })
  })

  it('обрезает неограниченные схемой поля источника и хвостовой слеш адреса сайта', () => {
    expect(record.lead.source?.page).toBe('/partners')
    expect(record.lead.source?.utmCampaign).toHaveLength(500)
    expect(record.siteUrl).toBe('https://letta.ru')
  })
})
