import type { H3Event } from 'h3'
import type { components, paths } from '#shared/types/api'

/** runtimeConfig.assemblyApiUrl */

export type AssemblyGuideList
  = paths['/assembly-guides']['get']['responses'][200]['content']['application/json']
type ApiError = components['schemas']['ApiError']

export const ASSEMBLY_SKU_MAX_LENGTH = 40

const SEARCH_TIMEOUT_MS = 5000
const LOOKUP_TIMEOUT_MS = 1500

export interface AssemblyFailure {
  status: 429 | 503
  body: ApiError
  retryAfter?: number
}

function serviceUrl(event: H3Event): string {
  const url = useRuntimeConfig(event).assemblyApiUrl
  if (!url) throw new Error('NUXT_ASSEMBLY_API_URL не задан')
  return url
}

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export async function searchAssemblyGuides(event: H3Event, sku: string): Promise<AssemblyGuideList> {
  const baseURL = serviceUrl(event)
  const ip = getRequestIP(event, { xForwardedFor: true })

  return await $fetch<AssemblyGuideList>('/api/v1/assembly-guides', {
    baseURL,
    query: { sku },
    headers: ip ? { 'x-forwarded-for': ip } : {},
    timeout: SEARCH_TIMEOUT_MS,
    retry: 0,
  })
}

export async function findAssemblyGuideUrl(event: H3Event, sku: string): Promise<string | undefined> {
  const baseURL = useRuntimeConfig(event).assemblyApiUrl
  if (!baseURL) return undefined

  try {
    const { items } = await $fetch<AssemblyGuideList>('/internal/assembly-guides', {
      baseURL,
      query: { sku },
      timeout: LOOKUP_TIMEOUT_MS,
      retry: 0,
    })
    return items.find(item => item.sku === sku)?.url
  } catch (error) {
    console.warn(`[assembly] схема для ${sku} не получена: ${describeError(error)}`)
    return undefined
  }
}

export function assemblyFailure(error: unknown): AssemblyFailure {
  const response = (error as { response?: { status?: number, headers?: Headers } } | null)?.response

  if (response?.status === 429) {
    const retryAfter = Number(response.headers?.get('retry-after'))
    return {
      status: 429,
      body: {
        message: 'Слишком много запросов. Подождите минуту и попробуйте снова.',
        code: 'rate_limited',
      },
      ...(retryAfter > 0 ? { retryAfter: Math.ceil(retryAfter) } : {}),
    }
  }

  return {
    status: 503,
    body: {
      message: 'Поиск схем сборки временно недоступен. Попробуйте позже.',
      code: 'assembly_unavailable',
    },
  }
}
