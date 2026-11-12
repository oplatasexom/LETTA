import { catalogCategories } from '../../mocks/data/categories'
import { products } from '../../mocks/data/products'

export default defineSitemapEventHandler(() => [
  ...products.map(product => ({
    loc: `/product/${product.slug}`,
    priority: 0.6 as const,
    changefreq: 'weekly' as const,
  })),
  ...catalogCategories.flatMap(category => [
    { loc: `/catalog/${category.slug}`, priority: 0.8 as const, changefreq: 'weekly' as const },
    ...(category.children ?? []).map(child => ({
      loc: `/catalog/${category.slug}/${child.slug}`,
      priority: 0.7 as const,
      changefreq: 'weekly' as const,
    })),
  ]),
])
