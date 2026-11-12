import { catalogCategories, featuredCategories } from '../../mocks/data/categories'

export default defineEventHandler((event) => {
  const { featured } = getQuery(event)
  const wantFeatured = featured === 'true' || featured === '1'

  return { items: wantFeatured ? featuredCategories : catalogCategories }
})
