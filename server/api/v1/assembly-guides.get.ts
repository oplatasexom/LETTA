import type { components } from '#shared/types/api'

/** Поиск схемы сборки по артикулу — запрос уходит в сервис схем (backend/). */
export default defineEventHandler(async (event): Promise<AssemblyGuideList | components['schemas']['ApiError']> => {
  const sku = String(getQuery(event).sku ?? '').trim()

  // Такой артикул сервис всё равно не найдёт — контракт отвечает пустым списком
  if (!sku || sku.length > ASSEMBLY_SKU_MAX_LENGTH) return { items: [] }

  try {
    return await searchAssemblyGuides(event, sku)
  } catch (error) {
    const failure = assemblyFailure(error)
    if (failure.status === 503) {
      console.error(`[assembly] поиск недоступен: ${describeError(error)}`)
    }

    setResponseStatus(event, failure.status)
    if (failure.retryAfter) setResponseHeader(event, 'Retry-After', failure.retryAfter)
    return failure.body
  }
})
