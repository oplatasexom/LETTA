import { ratings, reviews } from '../../catalog'

export default defineEventHandler(() => ({
  ratings,
  items: reviews,
  total: reviews.length,
}))
