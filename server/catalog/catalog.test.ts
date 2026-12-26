import { describe, expect, it } from 'vitest'
import { demoRows } from '../mocks/data/products'
import { filterProducts, parseCatalogQuery } from '../utils/catalog'
import { parseSnapshot, skuKey } from './schema'
import { makeProducts, productDetails } from './products'
import { buildProduct, featuredCategories, populatedCategories, products, showcaseItems, summaryOf } from './index'

const row = { ...demoRows[1]!, description: 'Пилотный товар' }

describe('переходы по витрине', () => {
  it('связанные интерьеры открывают товар, у остальных нет ссылки', () => {
    for (const photo of showcaseItems) {
      if (photo.slug) expect(buildProduct(photo.slug)?.slug).toBe(photo.slug)
    }
    const showcase = { 'showcase-1': row.slug }
    expect(parseSnapshot({ mode: 'catalog', products: [row], showcase }).showcase).toEqual(showcase)
    expect(() => parseSnapshot({ mode: 'catalog', products: [row], showcase: { 'showcase-1': 'missing' } })).toThrow()
  })

  it('плитки и разделы карты сайта не ведут в пустой каталог', () => {
    expect(products.length).toBeGreaterThan(0)
    for (const tile of featuredCategories) {
      const url = new URL(tile.href ?? '/catalog/' + tile.slug, 'https://letta.test')
      if (url.pathname !== '/catalog') expect(populatedCategories.some(item => url.pathname === '/catalog/' + item.slug)).toBe(true)
      else {
        const query = Object.fromEntries([...url.searchParams.keys()].map(key => [key, url.searchParams.getAll(key)]))
        expect(filterProducts(products, parseCatalogQuery(query)).length).toBeGreaterThan(0)
      }
    }
    for (const parent of populatedCategories) {
      for (const item of [parent, ...parent.children ?? []]) {
        expect(filterProducts(products, parseCatalogQuery({ category: item.slug })).length).toBeGreaterThan(0)
      }
    }
  })

  it('детали совпадают со списком, внутренние данные не попадают в API', () => {
    for (const product of products) {
      const details = buildProduct(product.slug)
      expect(details).toMatchObject(summaryOf(product))
      expect(details).not.toHaveProperty('row')
      for (const part of details?.components ?? []) expect(buildProduct(part.slug)?.kind).toBe('single')
    }
    expect(buildProduct('missing-item')).toBeNull()
  })
})

describe('импорт ассортимента', () => {
  it('использует нормализацию сервиса схем', () => {
    expect(skuKey('Арт. LT-1001')).toBe('1001')
    expect(skuKey('№ 00-1ОЗ')).toBe('00103')
    expect(() => parseSnapshot({ mode: 'catalog', products: [row, { ...row, slug: 'other', sku: '1002' }] })).toThrow()
  })

  it.each([
    { price: 2.5 }, { oldPrice: 1 }, { sku: 'без номера' }, { slug: '../path' },
    { category: 'missing' }, { colors: ['missing'] }, { materials: ['missing'] },
    { parts: ['unknown'] }, { parts: [row.slug] }, { weight: -1 },
    { offers: [{ marketplace: 'ozon', url: 'https://www.ozon.ru/search/?text=1001' }] },
    { offers: [{ marketplace: 'ozon', url: 'https://example.test/product/123456/' }] },
    { offers: [{ marketplace: 'wildberries', url: 'https://www.wildberries.ru/' }] },
  ])('отклоняет ошибочные данные %j', (patch) => {
    expect(() => parseSnapshot({ mode: 'catalog', products: [{ ...row, ...patch }] })).toThrow()
  })

  it('передаёт размеры, массу и прямые ссылки только при наличии', () => {
    const offers = [
      { marketplace: 'ozon', url: 'https://www.ozon.ru/product/table-123456/' },
      { marketplace: 'wildberries', url: 'https://www.wildberries.ru/catalog/123456/detail.aspx' },
    ]
    const dimensions = { width: 800, height: 900, depth: 450 }
    const data = parseSnapshot({ mode: 'catalog', products: [{ ...row, dimensions, weight: 26, offers }] })
    const [item] = makeProducts(data.products)
    expect(productDetails(item!, new Map())).toMatchObject({ dimensions, weight: 26, marketplaceOffers: offers })
    const demo = productDetails(makeProducts([row])[0]!, new Map())
    expect(demo.dimensions).toBeUndefined()
    expect(demo.weight).toBeUndefined()
    expect(demo.marketplaceOffers).toBeUndefined()
  })
})
