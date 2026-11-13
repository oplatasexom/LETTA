import type { H3Event } from 'h3'
import { MARKETPLACE_NAMES, marketplaceOffers } from '#shared/utils/marketplaces'
import { catalogCategories } from '../mocks/data/categories'
import { faqItems } from '../mocks/data/faq'
import { marketplaceOffersOf } from '../mocks/data/product-details'
import { products } from '../mocks/data/products'
import { siteSettings } from '../mocks/data/site-settings'

const PAGES = [
  { path: '/about', title: 'О компании', note: 'история, производство, сертификаты' },
  { path: '/partners', title: 'Партнёрам и дизайнерам', note: 'условия сотрудничества, работа с маркетплейсами' },
  { path: '/delivery', title: 'Доставка и оплата', note: 'склады, отгрузка, оплата' },
  { path: '/assembly', title: 'Схемы сборки', note: 'инструкция по сборке в PDF по артикулу' },
  { path: '/contacts', title: 'Контакты', note: 'телефон, почта, форма обратной связи' },
]

export function buildLlmsTxt(event: H3Event, { full = false } = {}): string {
  const site = getSiteConfig(event)
  const origin = (site.url || getRequestURL(event).origin).replace(/\/$/, '')
  const link = (title: string, path: string, note?: string) =>
    `- [${title}](${origin}${path})${note ? `: ${note}` : ''}`

  const marketplaces = (siteSettings.marketplaces ?? []).map(place => place.name).join(', ')
  const contacts = [
    `телефон ${siteSettings.phone.formatted}${siteSettings.workingHours ? ` (${siteSettings.workingHours.toLowerCase()})` : ''}`,
    siteSettings.email && `почта ${siteSettings.email}`,
    siteSettings.emailWholesale && `оптовые обращения — ${siteSettings.emailWholesale}`,
  ].filter(Boolean).join(', ')

  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    `Розничные продажи идут через маркетплейсы${marketplaces ? ` (${marketplaces})` : ''}, `
    + 'оптовые — напрямую с производства: прайс-лист высылается по заявке с сайта.',
    '',
    `Контакты: ${contacts}.`,
    '',
    '## Каталог',
    '',
    link('Каталог мебели', '/catalog', 'все разделы, фильтры по цене, категории, материалу и цвету'),
    ...catalogCategories.map(category => link(
      category.title ?? category.name,
      `/catalog/${category.slug}`,
      category.children?.map(child => (child.title ?? child.name).toLowerCase()).join(', '),
    )),
    '',
    '## Компания и условия',
    '',
    ...PAGES.map(page => link(page.title, page.path, page.note)),
    '',
    '## Заметки для моделей',
    '',
    '- Цены указаны в рублях и относятся к рознице; оптовые цены на сайте не публикуются.',
    '- Адреса каталога с параметрами фильтров закрыты от индексации — ссылайтесь на адреса разделов и товаров.',
    ...(full
      ? ['- «Купить в розницу» ведёт на карточку товара на маркетплейсе; итоговая цена там может отличаться '
        + 'от розничной цены на сайте из-за акций площадки.']
      : []),
  ]

  if (!full) {
    lines.push(
      '',
      '## Optional',
      '',
      link('Полная версия', '/llms-full.txt', 'товары с артикулами и ценами, ответы на частые вопросы'),
    )
    return `${lines.join('\n')}\n`
  }

  lines.push('', '## Товары')
  for (const category of catalogCategories) {
    const slugs = new Set([category.slug, ...(category.children ?? []).map(child => child.slug)])
    const items = products.filter(product => slugs.has(product.category))
    if (!items.length) continue

    lines.push('', `### ${category.name}`, '')
    for (const product of items) {
      const buy = marketplaceOffers(marketplaceOffersOf(product))
        .map(offer => `[${MARKETPLACE_NAMES[offer.marketplace]}](${offer.url})`)
        .join(', ')

      lines.push(link(
        product.name,
        `/product/${product.slug}`,
        `арт. ${product.sku}, розничная цена ${formatMoney(product.price.current)}`
        + (buy ? `; купить в розницу: ${buy}` : ''),
      ))
    }
  }

  const answered = faqItems.filter(item => item.answer)
  if (answered.length) {
    lines.push('', '## Частые вопросы')
    for (const item of answered) lines.push('', `### ${item.question}`, '', item.answer!)
  }

  return `${lines.join('\n')}\n`
}
