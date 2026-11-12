import type { components } from '#shared/types/api'
import { formatKopecks } from '#shared/utils/money'
import { flatCategories } from './categories'
import { materialOptions, products } from './products'

type Product = components['schemas']['Product']
type MockProduct = typeof products[number]

/** Детерминированный выбор: один и тот же слаг всегда даёт одно и то же. */
function seedOf(slug: string): number {
  let hash = 0
  for (const char of slug) hash = (hash * 31 + char.codePointAt(0)!) % 100000
  return hash
}

function pick<T>(list: readonly T[], seed: number, offset = 0): T {
  return list[(seed + offset) % list.length]!
}

/* ------------------------------------------------------------------ */
/* Габариты                                                            */
/* ------------------------------------------------------------------ */

const SIZES: Record<string, { width: number[], depth: number[], height: number[] }> = {
  'shkafy': { width: [800, 900, 1200, 1600], depth: [520, 580, 600], height: [2000, 2200] },
  'komody': { width: [800, 900, 1000, 1200], depth: [400, 450, 500], height: [800, 900, 1000] },
  'tumby': { width: [400, 450, 500], depth: [350, 400], height: [400, 500, 600] },
  'stoly-pismennye': { width: [1000, 1200, 1400], depth: [500, 600, 700], height: [750, 760] },
}

const DEFAULT_SIZE = { width: [600, 800], depth: [400, 450], height: [700, 800] }

function dimensionsOf(slug: string, category: string): Product['dimensions'] {
  const seed = seedOf(slug)
  const range = SIZES[category] ?? DEFAULT_SIZE
  return {
    width: pick(range.width, seed),
    depth: pick(range.depth, seed, 1),
    height: pick(range.height, seed, 2),
    unit: 'mm',
  }
}

function weightOf(dimensions: Product['dimensions']): number {
  const { width: w, depth: d, height: h } = dimensions
  const panelArea = 2 * (w * h + w * d + d * h) / 1e6
  return Math.round(panelArea * 11 * 0.55 * 10) / 10
}

/* ------------------------------------------------------------------ */
/* Описание и характеристики                                           */
/* ------------------------------------------------------------------ */

const CONSTRUCTIONS = ['открытая', 'закрытая', 'комбинированная'] as const

const materialNames = new Map(materialOptions.map(item => [item.code, item.name.toLowerCase()]))

function materialsOf(product: MockProduct) {
  return product.materials.map(code => materialNames.get(code) ?? code)
}

function descriptionOf(product: MockProduct, dimensions: Product['dimensions']): string {
  const size = `${dimensions.width} × ${dimensions.depth} × ${dimensions.height} мм`

  return `${product.name} — мебель собственного производства LETTA. `
    + `Габариты изделия: ${size} (ширина × глубина × высота). `
    + `В основе — ${materialsOf(product).join(' и ')}; фурнитура и кромка подбираются `
    + 'под отделку корпуса. Изделие поставляется в разобранном виде, собирается '
    + 'обычной отвёрткой и шестигранником из комплекта, подробная инструкция '
    + 'вложена в упаковку. Точные размеры и наличие в вашем регионе уточняйте '
    + 'у менеджера — для партнёров действует отдельный оптовый прайс-лист.'
}

function attributesOf(
  product: MockProduct,
  dimensions: Product['dimensions'],
  weight: number,
): NonNullable<Product['attributes']> {
  const seed = seedOf(product.slug)
  const category = flatCategories.find(item => item.slug === product.category)

  return [
    { name: 'Код товара', value: product.id.replace('product-', '10009007') },
    { name: 'Артикул', value: product.sku },
    { name: 'Тип', value: category?.name ?? '—' },
    { name: 'Конструкция', value: pick(CONSTRUCTIONS, seed) },
    { name: 'Материал', value: materialsOf(product).join(', ') },
    { name: 'Габариты, мм', value: `${dimensions.width} × ${dimensions.depth} × ${dimensions.height}` },
    { name: 'Вес упаковки, кг', value: String(weight) },
  ]
}

/* ------------------------------------------------------------------ */
/* Галерея                                                             */
/* ------------------------------------------------------------------ */

const GALLERY_DEMO_SLUG = 'pismennyy-stol'

const demoGallery: components['schemas']['Image'][] = [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({
  src: `/images/products/gallery/ultra-${n}.jpg`,
  width: 1200,
  height: 1200,
  alt: `Письменный стол LETTA — фотография ${n}`,
}))

/* ------------------------------------------------------------------ */
/* Вопросы                                                             */
/* ------------------------------------------------------------------ */

function faqOf(product: MockProduct): components['schemas']['FaqItem'][] {
  return [
    {
      id: 'product-faq-price',
      question: `Сколько стоит ${product.name}?`,
      answer: `Розничная цена — ${formatKopecks(product.price.current.amount)}. `
        + 'Для партнёров и оптовых покупателей действует отдельный прайс-лист: '
        + 'цена в нём зависит от объёма заказа. Оставьте заявку на сайте, '
        + 'и менеджер пришлёт актуальные условия.',
    },
    {
      id: 'product-faq-discount',
      question: `Есть ли скидки на ${product.name} и его аналоги?`,
      answer: 'Регулярные акции проходят на наших витринах маркетплейсов — '
        + 'там же видна итоговая цена со скидкой. Для оптовых заказов скидка '
        + 'считается индивидуально от объёма и закрепляется в прайс-листе.',
    },
    {
      id: 'product-faq-warranty',
      question: 'Какая гарантия на вашу продукцию?',
      answer: 'На мебель собственного производства действует гарантия '
        + 'производителя: она покрывает дефекты материалов и заводской сборки. '
        + 'Повреждения при самостоятельной перевозке и износ при нарушении '
        + 'условий эксплуатации под неё не подпадают. Гарантийный талон '
        + 'вкладывается в упаковку вместе с инструкцией.',
    },
    {
      id: 'product-faq-delivery',
      question: 'Есть ли доставка на дом?',
      answer: 'Розничные заказы доставляют маркетплейсы — сроки и стоимость '
        + 'видны при оформлении. Оптовые отгрузки идут напрямую с производства '
        + 'транспортными компаниями; условия по вашему региону подскажет менеджер.',
    },
  ]
}

/* ------------------------------------------------------------------ */
/* Комплекты                                                           */
/* ------------------------------------------------------------------ */

const SET_SLUG = 'shkaf-komod-letta-frame'

const SET_PARTS = [
  'komod-letta-city-3-yaschika',
  'tumba-prikrovatnaya-letta-tokyo',
  'komod-letta-boston-4-yaschika',
]

function summaryOf(product: MockProduct): components['schemas']['ProductSummary'] {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    sku: product.sku,
    price: product.price,
    availability: product.availability,
    image: product.image,
    ...(product.colors ? { colors: product.colors } : {}),
    ...(product.badge ? { badge: product.badge } : {}),
  }
}

/* ------------------------------------------------------------------ */

export function buildProduct(slug: string): Product | null {
  const product = products.find(item => item.slug === slug)
  if (!product) return null

  const category = flatCategories.find(item => item.slug === product.category)
  const dimensions = dimensionsOf(product.slug, product.category)
  const weight = weightOf(dimensions)

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    sku: product.sku,
    price: product.price,
    availability: product.availability,
    image: product.image,
    ...(product.colors ? { colors: product.colors } : {}),
    ...(product.badge ? { badge: product.badge } : {}),
    images: product.slug === GALLERY_DEMO_SLUG ? demoGallery : [product.image],
    category: category ?? { id: 'cat-unknown', slug: product.category, name: product.category },
    description: descriptionOf(product, dimensions),
    dimensions,
    weight,
    materials: materialsOf(product),
    attributes: attributesOf(product, dimensions, weight),
    kind: product.slug === SET_SLUG ? ('set' as const) : ('single' as const),
    ...(product.slug === SET_SLUG
      ? {
          components: SET_PARTS.flatMap((slug) => {
            const part = products.find(item => item.slug === slug)
            return part ? [summaryOf(part)] : []
          }),
        }
      : {}),
    faq: faqOf(product),
  }
}

export function similarTo(slug: string, limit = 3): MockProduct[] {
  const product = products.find(item => item.slug === slug)
  if (!product) return []

  const sameCategory = products.filter(item => item.category === product.category && item.slug !== slug)
  const pool = sameCategory.length >= limit ? sameCategory : products.filter(item => item.slug !== slug)

  return pool.slice(0, limit)
}
