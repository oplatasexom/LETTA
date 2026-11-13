import { describe, expect, it } from 'vitest'
import { marketplaceOffers } from '#shared/utils/marketplaces'
import { buildProduct } from './product-details'
import { products } from './products'

const built = products.map(product => buildProduct(product.slug)!)
const withOffers = built.filter(product => product.marketplaceOffers)

describe('ссылки на маркетплейсы в моках', () => {
  it('есть товары и со ссылками, и без', () => {
    expect(withOffers.length).toBeGreaterThan(0)
    expect(withOffers.length).toBeLessThan(built.length)
  })

  it('ведут на поиск по артикулу на самой площадке, а не на выдуманную карточку', () => {
    const HOSTS = { wildberries: 'www.wildberries.ru', ozon: 'www.ozon.ru' }

    for (const product of withOffers) {
      for (const offer of product.marketplaceOffers!) {
        const url = new URL(offer.url)
        expect(url.host).toBe(HOSTS[offer.marketplace])
        expect(url.pathname).toContain('search')
        expect([...url.searchParams.values()]).toContain(product.sku)
      }
    }
  })

  it('все проходят фильтр кнопок, то есть видны на карточке', () => {
    for (const product of withOffers) {
      expect(marketplaceOffers(product.marketplaceOffers)).toHaveLength(product.marketplaceOffers!.length)
    }
  })
})
