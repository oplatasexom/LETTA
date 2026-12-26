import type { components } from '#shared/types/api'
import { flatCategories, colorOptions, materialOptions } from './dictionaries'
import type { CatalogRow } from './schema'
import { coverSource } from './schema'

type Summary = components['schemas']['ProductSummary']
type Product = components['schemas']['Product']
export type CatalogProduct = Summary & {
  category: string
  materials: string[]
  collections: string[]
  row: CatalogRow
}

export function makeProducts(rows: CatalogRow[]): CatalogProduct[] {
  return rows.map(row => ({
    row,
    id: 'product-' + row.slug,
    slug: row.slug,
    name: row.name,
    sku: row.sku,
    price: {
      current: { amount: row.price, currency: 'RUB' },
      ...(row.oldPrice ? { old: { amount: row.oldPrice, currency: 'RUB' as const } } : {}),
    },
    availability: row.availability,
    image: { ...row.image, src: coverSource(row), alt: row.image.alt ?? row.name },
    colors: row.colors.map(code => colorOptions.find(color => color.code === code)!),
    badge: row.badge,
    category: row.category,
    collections: row.collections,
    materials: row.materials,
  }))
}

export function summaryOf(product: CatalogProduct): Summary {
  const { id, slug, name, sku, price, availability, image, colors, badge } = product
  return { id, slug, name, sku, price, availability, image, colors, badge }
}

export function productDetails(product: CatalogProduct, bySlug: Map<string, CatalogProduct>): Product {
  const { row, image, name } = product
  const category = flatCategories.find(item => item.slug === row.category)!
  const materials = row.materials.map(code => materialOptions.find(item => item.code === code)!.name)
  const attributes = [
    { name: 'Артикул', value: row.sku },
    { name: 'Тип', value: category.title ?? category.name },
  ]
  if (materials.length) attributes.push({ name: 'Материал', value: materials.join(', ') })
  if (row.dimensions) {
    const { width, depth, height } = row.dimensions
    attributes.push({ name: 'Габариты, мм', value: [width, depth, height].join(' × ') })
  }
  if (row.weight) attributes.push({ name: 'Вес, кг', value: String(row.weight) })

  return {
    ...summaryOf(product),
    category,
    attributes,
    materials,
    images: row.gallery?.length ? row.gallery.map(photo => ({ ...photo, alt: photo.alt ?? name })) : [image],
    description: row.description ?? name + '. Уточните размеры и условия поставки у менеджера LETTA.',
    dimensions: row.dimensions ? { ...row.dimensions, unit: 'mm' } : undefined,
    weight: row.weight,
    marketplaceOffers: row.offers,
    kind: row.parts ? 'set' : 'single',
    components: row.parts?.map(slug => summaryOf(bySlug.get(slug)!)),
  }
}
