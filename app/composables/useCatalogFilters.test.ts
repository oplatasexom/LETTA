import { describe, expect, it } from 'vitest'
import type { CatalogState } from './useCatalogFilters'
import { buildCatalogQuery } from './useCatalogFilters'

const base: CatalogState = {
  category: [],
  collection: [],
  color: [],
  material: [],
  sort: 'popular',
  perPage: 24,
  page: 1,
}

const state = (patch: Partial<CatalogState> = {}): CatalogState => ({ ...base, ...patch })

describe('buildCatalogQuery', () => {
  it('чистое состояние даёт пустой адрес', () => {
    expect(buildCatalogQuery(state())).toEqual({})
  })

  it('значения по умолчанию в адрес не пишутся', () => {
    const query = buildCatalogQuery(state({ sort: 'popular', perPage: 24, page: 1 }))

    expect(query.sort).toBeUndefined()
    expect(query.perPage).toBeUndefined()
    expect(query.page).toBeUndefined()
  })

  it('неумолчальные значения пишутся', () => {
    const query = buildCatalogQuery(state({ sort: 'price_asc', perPage: 48, page: 3 }))

    expect(query).toMatchObject({ sort: 'price_asc', perPage: '48', page: '3' })
  })

  it('множественный выбор уходит массивом — как в контракте', () => {
    const query = buildCatalogQuery(state({ color: ['white', 'oak'] }))
    expect(query.color).toEqual(['white', 'oak'])
  })

  it('пустые группы не оставляют следов в адресе', () => {
    const query = buildCatalogQuery(state({ color: [], category: [] }))

    expect('color' in query).toBe(false)
    expect('category' in query).toBe(false)
  })

  it('сброс действительно очищает адрес', () => {
    const filled = state({ color: ['white'], category: ['komody'], priceMin: 100000, page: 4 })
    expect(Object.keys(buildCatalogQuery(filled)).length).toBeGreaterThan(0)

    const cleared = buildCatalogQuery({ ...filled, category: [], color: [], priceMin: undefined, page: 1 })
    expect(cleared).toEqual({})
  })

  it('цена ноль не считается отсутствием фильтра', () => {
    const query = buildCatalogQuery(state({ priceMin: 0 }))
    expect(query.priceMin).toBe('0')
  })

  it('чужие параметры адреса переносятся нетронутыми', () => {
    const query = buildCatalogQuery(state({ color: ['white'] }), {
      utm_source: 'yandex',
      utm_campaign: 'catalog',
    })

    expect(query).toMatchObject({ utm_source: 'yandex', utm_campaign: 'catalog' })
    expect(query.color).toEqual(['white'])
  })

  it('фильтры не могут затереть чужой параметр с тем же именем', () => {
    const query = buildCatalogQuery(state({ sort: 'new' }), { sort: 'чужое' })
    expect(query.sort).toBe('new')
  })
})
