import { describe, expect, it } from 'vitest'
import { collections, colorOptions, flatCategories, materialOptions } from '../catalog/dictionaries'
import { makeProducts } from '../catalog/products'
import { demoRows } from '../mocks/data/products'
import { buildFacets, filterProducts, parseCatalogQuery, sortProducts } from './catalog'

const products = makeProducts(demoRows)

const DICTIONARIES = {
  categories: flatCategories.map(category => ({ slug: category.slug, name: category.name })),
  collections,
  colors: colorOptions,
  materials: materialOptions,
}

const facetsFor = (raw: Record<string, unknown>) =>
  buildFacets(products, parseCatalogQuery(raw), DICTIONARIES)

const countOf = (list: { value: string, count: number }[] | undefined, value: string) =>
  list?.find(item => item.value === value)?.count ?? 0

describe('фильтрация', () => {
  it('родительская категория поднимает товары дочерних', () => {
    const parent = filterProducts(products, parseCatalogQuery({ category: 'stoly' }))
    const child = filterProducts(products, parseCatalogQuery({ category: 'stoly-pismennye' }))

    expect(child.length).toBeGreaterThan(0)
    expect(parent.length).toBeGreaterThanOrEqual(child.length)
    expect(parent.map(p => p.slug)).toEqual(expect.arrayContaining(child.map(p => p.slug)))
  })

  it('значения внутри группы складываются по «или»', () => {
    const one = filterProducts(products, parseCatalogQuery({ category: 'komody' }))
    const two = filterProducts(products, parseCatalogQuery({ category: ['komody', 'shkafy'] }))

    expect(two.length).toBeGreaterThan(one.length)
  })

  it('разные группы складываются по «и»', () => {
    const byColor = filterProducts(products, parseCatalogQuery({ color: 'white' }))
    const both = filterProducts(products, parseCatalogQuery({ color: 'white', category: 'komody' }))

    expect(both.length).toBeLessThanOrEqual(byColor.length)
    expect(both.every(p => p.category === 'komody')).toBe(true)
  })

  it('диапазон цены включает границы', () => {
    const amounts = products.map(p => p.price.current.amount)
    const min = Math.min(...amounts)

    const result = filterProducts(products, parseCatalogQuery({ priceMin: min, priceMax: min }))
    expect(result.length).toBeGreaterThan(0)
    expect(result.every(p => p.price.current.amount === min)).toBe(true)
  })
})

describe('фасеты', () => {
  it('свою группу счётчики игнорируют', () => {
    const before = facetsFor({})
    const after = facetsFor({ color: 'white' })

    expect(countOf(after.colors, 'black')).toBe(countOf(before.colors, 'black'))
    expect(countOf(after.colors, 'white')).toBe(countOf(before.colors, 'white'))
  })

  it('чужие группы счётчики учитывают', () => {
    const before = facetsFor({})
    const after = facetsFor({ color: 'white' })

    expect(countOf(after.categories, 'komody')).toBeLessThan(countOf(before.categories, 'komody'))
  })

  it('после выбора цвета второй цвет остаётся выбираемым', () => {
    const facets = facetsFor({ color: 'white' })
    const selectable = facets.colors?.filter(item => item.count > 0) ?? []

    expect(selectable.length).toBeGreaterThan(1)
  })

  it('счётчик родителя включает дочерние категории', () => {
    const facets = facetsFor({})
    expect(countOf(facets.categories, 'stoly'))
      .toBe(countOf(facets.categories, 'stoly-pismennye'))
  })

  it('границы ползунка не схлопываются вокруг выбранной цены', () => {
    const full = facetsFor({})
    const narrowed = facetsFor({ priceMin: 800000 })

    expect(narrowed.price).toEqual(full.price)
  })

  it('пустые категории показываются с нулём, а не пропадают', () => {
    const facets = facetsFor({})
    const matrasy = facets.categories?.find(item => item.value === 'matrasy')

    expect(matrasy).toBeDefined()
    expect(matrasy?.count).toBe(0)
  })
})

describe('сортировка', () => {
  it('по цене — по возрастанию и убыванию', () => {
    const asc = sortProducts(products, 'price_asc').map(p => p.price.current.amount)
    const desc = sortProducts(products, 'price_desc').map(p => p.price.current.amount)

    expect(asc).toEqual([...asc].sort((a, b) => a - b))
    expect(desc).toEqual([...desc].sort((a, b) => b - a))
  })

  it('не мутирует исходный список', () => {
    const before = products.map(p => p.slug)
    sortProducts(products, 'price_desc')
    expect(products.map(p => p.slug)).toEqual(before)
  })
})

describe('разбор query', () => {
  it('одиночное значение превращается в массив', () => {
    expect(parseCatalogQuery({ color: 'white' }).color).toEqual(['white'])
    expect(parseCatalogQuery({ color: ['white', 'oak'] }).color).toEqual(['white', 'oak'])
  })

  it('мусор заменяется значениями по умолчанию', () => {
    const query = parseCatalogQuery({ sort: 'нет-такой', page: 'abc', perPage: '999' })

    expect(query.sort).toBe('popular')
    expect(query.page).toBe(1)
    expect(query.perPage).toBe(60) // ограничение сверху из контракта
  })

  it('отрицательные и нулевые страницы не проходят', () => {
    expect(parseCatalogQuery({ page: '-3' }).page).toBe(1)
    expect(parseCatalogQuery({ page: '0' }).page).toBe(1)
  })

  it('поисковый запрос подрезается по длине из контракта', () => {
    expect(parseCatalogQuery({ q: 'я'.repeat(500) }).q).toHaveLength(120)
  })
})
