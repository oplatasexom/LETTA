import { products } from '../../mocks/data/products'
import { buildProduct } from '../../mocks/data/product-details'

/**
 * МОК. Поиск схемы сборки по артикулу.
 *
 * Ищем и по артикулу товара (`LT-1016`), и по коду товара — на упаковке
 * печатают то одно, то другое, а пользователь вводит то, что видит.
 * Регистр и пробелы игнорируем по той же причине.
 *
 * Все найденные схемы указывают на один файл-заглушку: настоящих PDF
 * у нас нет. Файл честный и открывается, в нём прямо написано, что это
 * образец — так проверяется весь сценарий поиска, и при этом никто
 * не примет его за настоящую инструкцию.
 */
const PLACEHOLDER = '/files/assembly/sample.pdf'

function normalize(value: string) {
  return value.replace(/\s+/g, '').toLowerCase()
}

export default defineEventHandler((event) => {
  const raw = String(getQuery(event).sku ?? '').slice(0, 40)
  const needle = normalize(raw)

  if (!needle) return { items: [] }

  const items = products.flatMap((product) => {
    const codeAttribute = buildProduct(product.slug)?.attributes
      ?.find(attribute => attribute.name === 'Код товара')?.value ?? ''

    const matches = normalize(product.sku) === needle || normalize(codeAttribute) === needle
    if (!matches) return []

    return [{
      sku: product.sku,
      title: `Схема сборки — ${product.name}`,
      url: PLACEHOLDER,
      sizeKb: 1,
    }]
  })

  return { items }
})
