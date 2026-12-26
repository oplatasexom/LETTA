import { populatedCategories as catalogCategories, products } from '../../catalog'

// адреса с фильтрами сюда не попадают, они закрыты noindex
export default defineSitemapEventHandler(() => [
  ...products.map(product => ({
    loc: `/product/${product.slug}`,
    images: [{ loc: product.image.src, title: product.name }],
  })),
  ...catalogCategories.flatMap(category => [
    { loc: `/catalog/${category.slug}` },
    ...(category.children ?? []).map(child => ({ loc: `/catalog/${category.slug}/${child.slug}` })),
  ]),
])
