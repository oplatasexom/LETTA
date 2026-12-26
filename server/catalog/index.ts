import snapshot from './snapshot.json'
import { parseSnapshot } from './schema'
import { catalogCategories, featuredCategories as tiles } from './dictionaries'
import { makeProducts, productDetails } from './products'
import { showcaseItems as photos } from '../mocks/data/showcase'
import { faqOf } from '../mocks/data/product-details'
import { filterProducts, parseCatalogQuery } from '../utils/catalog'

export { collections, colorOptions, flatCategories, materialOptions, catalogCategories } from './dictionaries'
export { summaryOf } from './products'
export { faqItems } from '../mocks/data/faq'
export { ratings, reviews } from '../mocks/data/reviews'
export { siteSettings } from '../mocks/data/site-settings'
export { heroSlides } from '../mocks/data/slides'

const source = parseSnapshot(snapshot)
export const products = makeProducts(source.products)
export const productBySlug = new Map(products.map(item => [item.slug, item]))

export function buildProduct(slug: string) {
  const product = productBySlug.get(slug)
  if (!product) return null
  const details = productDetails(product, productBySlug)
  if (source.mode === 'demo') details.faq = faqOf(product)
  return details
}

export const showcaseItems = photos.map(photo => ({
  ...photo,
  slug: source.showcase[photo.id],
}))

function hasProducts(slug: string) {
  return filterProducts(products, parseCatalogQuery({ category: slug })).length > 0
}

export const populatedCategories = catalogCategories.filter(item => hasProducts(item.slug))
  .map(item => ({ ...item, children: item.children?.filter(child => hasProducts(child.slug)) }))

export const featuredCategories = tiles.filter((tile) => {
  if (!tile.href) return populatedCategories.some(item => item.slug === tile.slug)
  const { searchParams } = new URL(tile.href, 'https://letta.invalid')
  return filterProducts(products, parseCatalogQuery({
    category: searchParams.getAll('category'),
    collection: searchParams.getAll('collection'),
  })).length > 0
})
