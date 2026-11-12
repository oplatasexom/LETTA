import { ratings, reviews, reviewsTotal } from '../../mocks/data/reviews'

export default defineEventHandler(() => ({
  ratings,
  items: reviews,
  total: reviewsTotal,
}))
