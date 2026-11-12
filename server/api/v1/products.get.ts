import { collections, colorOptions, flatCategories } from '../../mocks/data/categories'
import { materialOptions, products } from '../../mocks/data/products'
import { buildFacets, filterProducts, parseCatalogQuery, sortProducts } from '../../utils/catalog'

export default defineEventHandler((event) => {
  const query = parseCatalogQuery(getQuery(event))

  const matched = sortProducts(filterProducts(products, query), query.sort)

  const total = matched.length
  const totalPages = Math.max(1, Math.ceil(total / query.perPage))
  const page = Math.min(query.page, totalPages)
  const start = (page - 1) * query.perPage

  const items = matched.slice(start, start + query.perPage).map(product => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    sku: product.sku,
    price: product.price,
    availability: product.availability,
    image: product.image,
    ...(product.colors ? { colors: product.colors } : {}),
    ...(product.badge ? { badge: product.badge } : {}),
  }))

  return {
    items,
    meta: { page, perPage: query.perPage, total, totalPages },
    facets: buildFacets(products, query, {
      categories: flatCategories.map(category => ({ slug: category.slug, name: category.name })),
      collections,
      colors: colorOptions,
      materials: materialOptions,
    }),
  }
})
