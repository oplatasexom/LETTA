import type { components } from '#shared/types/api'
import type { CatalogProduct } from '../catalog/products'
import { catalogCategories } from '../catalog/dictionaries'

export type Availability = components['schemas']['Availability']
export type FacetValue = components['schemas']['FacetValue']

export interface CatalogQuery {
  category: string[]
  collection: string[]
  color: string[]
  material: string[]
  priceMin?: number
  priceMax?: number
  availability?: Availability
  q?: string
  sort: 'popular' | 'new' | 'price_asc' | 'price_desc'
  page: number
  perPage: number
}

type FacetGroup = 'category' | 'collection' | 'color' | 'material' | 'price'

/* ------------------------------------------------------------------ */
/* Категории                                                           */
/* ------------------------------------------------------------------ */

const descendants = new Map<string, string[]>()
for (const category of catalogCategories) {
  const children = (category.children ?? []).map(child => child.slug)
  descendants.set(category.slug, [category.slug, ...children])
  for (const child of children) descendants.set(child, [child])
}

function expandCategories(slugs: string[]): Set<string> {
  return new Set(slugs.flatMap(slug => descendants.get(slug) ?? [slug]))
}

/* ------------------------------------------------------------------ */
/* Фильтрация                                                          */
/* ------------------------------------------------------------------ */

export function filterProducts(
  products: CatalogProduct[],
  query: CatalogQuery,
  except?: FacetGroup,
): CatalogProduct[] {
  const categories = expandCategories(query.category)
  const search = query.q?.trim().toLowerCase()

  return products.filter((product) => {
    if (except !== 'category' && categories.size && !categories.has(product.category)) return false

    if (except !== 'collection' && query.collection.length
      && !query.collection.some(slug => product.collections.includes(slug))) return false

    if (except !== 'color' && query.color.length
      && !query.color.some(code => product.colors?.some(color => color.code === code))) return false

    if (except !== 'material' && query.material.length
      && !query.material.some(code => product.materials.includes(code))) return false

    if (except !== 'price') {
      const amount = product.price.current.amount
      if (query.priceMin !== undefined && amount < query.priceMin) return false
      if (query.priceMax !== undefined && amount > query.priceMax) return false
    }

    if (query.availability && product.availability !== query.availability) return false

    if (search && !`${product.name} ${product.sku}`.toLowerCase().includes(search)) return false

    return true
  })
}

/* ------------------------------------------------------------------ */
/* Сортировка                                                          */
/* ------------------------------------------------------------------ */

export function sortProducts(products: CatalogProduct[], sort: CatalogQuery['sort']): CatalogProduct[] {
  const sorted = [...products]

  if (sort === 'price_asc') sorted.sort((a, b) => a.price.current.amount - b.price.current.amount)
  else if (sort === 'price_desc') sorted.sort((a, b) => b.price.current.amount - a.price.current.amount)
  else if (sort === 'new') sorted.reverse()

  return sorted
}

/* ------------------------------------------------------------------ */
/* Фасеты                                                              */
/* ------------------------------------------------------------------ */

function countBy(
  products: CatalogProduct[],
  valuesOf: (product: CatalogProduct) => string[],
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const product of products) {
    for (const value of new Set(valuesOf(product))) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
  }
  return counts
}

const parentOf = new Map<string, string>()
for (const category of catalogCategories) {
  for (const child of category.children ?? []) parentOf.set(child.slug, category.slug)
}

export function buildFacets(
  products: CatalogProduct[],
  query: CatalogQuery,
  dictionaries: {
    categories: { slug: string, name: string }[]
    collections: readonly { slug: string, name: string }[]
    colors: components['schemas']['ColorOption'][]
    materials: { code: string, name: string }[]
  },
): components['schemas']['Facets'] {
  const forCategory = filterProducts(products, query, 'category')
  const forCollection = filterProducts(products, query, 'collection')
  const forColor = filterProducts(products, query, 'color')
  const forMaterial = filterProducts(products, query, 'material')
  const forPrice = filterProducts(products, query, 'price')

  const categoryCounts = countBy(forCategory, product => [
    product.category,
    ...(parentOf.has(product.category) ? [parentOf.get(product.category)!] : []),
  ])
  const collectionCounts = countBy(forCollection, product => product.collections)
  const colorCounts = countBy(forColor, product => (product.colors ?? []).map(color => color.code))
  const materialCounts = countBy(forMaterial, product => product.materials)

  const toFacet = (
    items: readonly { slug?: string, code?: string, name: string }[],
    counts: Map<string, number>,
  ): FacetValue[] => items.map((item) => {
    const value = item.slug ?? item.code ?? ''
    return { value, label: item.name, count: counts.get(value) ?? 0 }
  })

  const amounts = forPrice.map(product => product.price.current.amount)

  return {
    categories: toFacet(dictionaries.categories, categoryCounts),
    collections: toFacet(dictionaries.collections, collectionCounts),
    colors: toFacet(dictionaries.colors, colorCounts),
    materials: toFacet(dictionaries.materials, materialCounts),
    price: {
      min: amounts.length ? Math.min(...amounts) : 0,
      max: amounts.length ? Math.max(...amounts) : 0,
    },
  }
}

/* ------------------------------------------------------------------ */
/* Разбор query-параметров                                             */
/* ------------------------------------------------------------------ */

const SORTS = ['popular', 'new', 'price_asc', 'price_desc'] as const
const AVAILABILITY = ['in_stock', 'on_order', 'out_of_stock'] as const

const DEFAULT_PER_PAGE = 24
const MAX_PER_PAGE = 60

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  if (typeof value === 'string' && value) return [value]
  return []
}

function asInt(value: unknown, min: number): number | undefined {
  const parsed = Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(parsed) && parsed >= min ? parsed : undefined
}

/** Приводит сырой query к типизированной форме, отбрасывая мусор. */
export function parseCatalogQuery(raw: Record<string, unknown>): CatalogQuery {
  const sort = SORTS.find(value => value === raw.sort) ?? 'popular'
  const availability = AVAILABILITY.find(value => value === raw.availability)

  return {
    category: asArray(raw.category),
    collection: asArray(raw.collection),
    color: asArray(raw.color),
    material: asArray(raw.material),
    priceMin: asInt(raw.priceMin, 0),
    priceMax: asInt(raw.priceMax, 0),
    ...(availability ? { availability } : {}),
    q: typeof raw.q === 'string' ? raw.q.slice(0, 120) : undefined,
    sort,
    page: asInt(raw.page, 1) ?? 1,
    perPage: Math.min(asInt(raw.perPage, 1) ?? DEFAULT_PER_PAGE, MAX_PER_PAGE),
  }
}
