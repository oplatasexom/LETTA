import { describe, expect, it } from 'vitest'
import { marketplaceOffers } from './marketplaces'

type Offers = Parameters<typeof marketplaceOffers>[0]

const wb = { marketplace: 'wildberries', url: 'https://www.wildberries.ru/catalog/1/detail.aspx' } as const
const ozon = { marketplace: 'ozon', url: 'https://www.ozon.ru/product/1/' } as const

describe('кнопки площадок на карточке товара', () => {
  it('нет ссылок — нет кнопок', () => {
    expect(marketplaceOffers(undefined)).toEqual([])
    expect(marketplaceOffers([])).toEqual([])
  })

  it('порядок постоянный, как в подвале, в каком бы порядке ни прислал бэкенд', () => {
    expect(marketplaceOffers([ozon, wb])).toEqual([wb, ozon])
  })

  it('на площадку одна кнопка — по первой ссылке', () => {
    const another = { marketplace: 'ozon', url: 'https://www.ozon.ru/product/2/' } as const
    expect(marketplaceOffers([ozon, another])).toEqual([ozon])
  })

  it('пропускает площадки вне контракта и адреса не http(s)', () => {
    const offers = [
      { marketplace: 'yandex_market', url: 'https://market.yandex.ru/product/1' },
      { marketplace: 'wildberries', url: 'javascript:alert(1)' },
      { marketplace: 'wildberries', url: '/catalog/1' },
      ozon,
      wb,
    ] as unknown as Offers

    expect(marketplaceOffers(offers)).toEqual([wb, ozon])
  })
})
