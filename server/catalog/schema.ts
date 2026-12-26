import { z } from 'zod'
import { collections, colorOptions, flatCategories, materialOptions } from './dictionaries.ts'
import { showcaseItems } from '../mocks/data/showcase.ts'
import { demoRows } from '../mocks/data/products.ts'

const text = z.string().trim().min(1)
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const positive = z.int().positive()
const src = z.string().regex(/^\/images\/(?:[\w-]+\/)*[\w-]+\.(?:jpg|jpeg|webp|png|avif)$/)
const image = z.strictObject({ width: positive, height: positive, src, alt: text.optional() })

function unique(values: string[]) {
  return new Set(values).size === values.length
}

function codes(list: string[]) {
  return z.array(z.enum(list)).refine(unique, 'Повтор значения')
}

// Та же нормализация, что и в backend/src/letta_assembly/sku.py
export function skuKey(value: string) {
  const words = value.replaceAll('№', ' ').normalize('NFKC').toUpperCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return words.filter(word => /\d/.test(word)).join('')
    .replace(/[OО]/g, '0').replace(/[IІ]/g, '1').replace(/З/g, '3').replace(/\D/g, '')
}

const offer = z.strictObject({
  marketplace: z.enum(['ozon', 'wildberries']),
  url: z.url(),
}).refine(({ marketplace, url }) => {
  if (!URL.canParse(url)) return false
  const link = new URL(url)
  if (link.protocol !== 'https:' || link.username || link.password || link.port) return false
  return marketplace === 'ozon'
    ? /^(www\.)?ozon\.ru$/.test(link.hostname) && /^\/product\/(?:[^/]+-)?\d+\/?$/.test(link.pathname)
    : /^(www\.)?wildberries\.ru$/.test(link.hostname) && /^\/catalog\/\d+\/detail\.aspx$/.test(link.pathname)
}, 'Нужна прямая HTTPS-ссылка на товар выбранной площадки')

const row = z.strictObject({
  slug,
  sku: text.max(40).refine(value => /^\d{1,40}$/.test(skuKey(value)), 'Некорректный артикул'),
  name: text,
  price: positive,
  oldPrice: positive.optional(),
  category: z.enum(flatCategories.map(item => item.slug)),
  collections: codes(collections.map(item => item.slug)),
  materials: codes(materialOptions.map(item => item.code)),
  colors: codes(colorOptions.map(item => item.code)),
  availability: z.enum(['in_stock', 'on_order', 'out_of_stock']),
  badge: text.optional(),
  image: image.partial({ src: true }),
  gallery: z.array(image).optional(),
  description: text.optional(),
  dimensions: z.strictObject({ width: positive, height: positive, depth: positive }).optional(),
  weight: z.number().positive().optional(),
  parts: z.array(slug).min(1).refine(unique, 'Повтор компонента').optional(),
  offers: z.array(offer).refine(items => unique(items.map(item => item.marketplace)), 'Повтор площадки').optional(),
}).refine(item => item.oldPrice === undefined || item.oldPrice > item.price, 'Старая цена должна быть выше текущей')

export type CatalogRow = z.infer<typeof row>

const snapshotSchema = z.strictObject({
  mode: z.enum(['demo', 'catalog']),
  products: z.array(row).min(1),
  showcase: z.record(z.string(), slug).default({}),
}).superRefine(({ products, showcase, mode }, ctx) => {
  const bySlug = new Map(products.map(item => [item.slug, item]))
  const keys = new Set<string>()
  const slugs = new Set<string>()
  for (const [index, item] of products.entries()) {
    const problem = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: ['products', index, field], message })
    const key = skuKey(item.sku)
    if (keys.has(key)) problem('sku', 'Артикул совпадает с другим после нормализации')
    if (slugs.has(item.slug)) problem('slug', 'Повтор slug')
    keys.add(key)
    slugs.add(item.slug)
    if (mode === 'catalog' && !item.description) problem('description', 'Нужно описание товара')
    for (const part of item.parts ?? []) {
      if (!bySlug.has(part) || bySlug.get(part)?.parts) problem('parts', 'Ожидается отдельный товар: ' + part)
    }
  }
  for (const [id, target] of Object.entries(showcase)) {
    if (!showcaseItems.some(item => item.id === id) || !bySlug.has(target)) {
      ctx.addIssue({ code: 'custom', path: ['showcase', id], message: 'Неизвестный интерьер или товар' })
    }
  }
})

export function parseSnapshot(input: unknown) {
  if (z.strictObject({ mode: z.literal('demo') }).safeParse(input).success) {
    return snapshotSchema.parse({ mode: 'demo', products: demoRows })
  }
  return snapshotSchema.parse(z.strictObject({
    mode: z.literal('catalog'),
    products: z.unknown(),
    showcase: z.unknown().optional(),
  }).parse(input))
}

export function coverSource(item: CatalogRow) {
  return item.image.src ?? '/images/products/' + item.slug + '.jpg'
}
