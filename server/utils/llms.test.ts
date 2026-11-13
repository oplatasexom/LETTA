import type { H3Event } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatMoney } from '#shared/utils/money'
import { marketplaceOffersOf } from '../mocks/data/product-details'
import { products } from '../mocks/data/products'
import { buildLlmsTxt } from './llms'

const event = {} as H3Event

beforeEach(() => {
  vi.stubGlobal('getSiteConfig', () => ({ name: 'LETTA', description: 'Мебель LETTA', url: 'https://letta.test' }))
  vi.stubGlobal('getRequestURL', () => new URL('https://letta.test/llms-full.txt'))
  vi.stubGlobal('formatMoney', formatMoney)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const lineOf = (text: string, slug: string) =>
  text.split('\n').find(line => line.includes(`/product/${slug})`))

describe('llms-full.txt', () => {
  it('у товара со ссылками на площадки указано, где купить', () => {
    const product = products.find(item => marketplaceOffersOf(item)?.length)!
    const line = lineOf(buildLlmsTxt(event, { full: true }), product.slug)

    expect(line).toContain('; купить в розницу: [')
    for (const offer of marketplaceOffersOf(product)!) {
      expect(line).toContain(`](${offer.url})`)
    }
  })

  it('у товара без ссылок — только артикул и цена', () => {
    const product = products.find(item => !marketplaceOffersOf(item))!
    const line = lineOf(buildLlmsTxt(event, { full: true }), product.slug)

    expect(line).toContain(`арт. ${product.sku}`)
    expect(line).not.toContain('купить')
  })

  it('краткая версия без товаров и ссылок на площадки', () => {
    expect(buildLlmsTxt(event)).not.toContain('купить в розницу')
  })
})
