import { buildProduct } from '../../../mocks/data/product-details'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  const product = slug ? buildProduct(slug) : null

  if (!product) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Товар не найден',
      data: { message: 'Такого товара нет в каталоге', code: 'product_not_found' },
    })
  }

  const assemblyGuideUrl = await findAssemblyGuideUrl(event, product.sku)
  return assemblyGuideUrl ? { ...product, assemblyGuideUrl } : product
})
