import type { H3Event } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { assemblyFailure, findAssemblyGuideUrl, searchAssemblyGuides } from './assembly'

const event = {} as H3Event
const guide = { sku: 'LT-1016', title: 'Схема', url: `/files/assembly/${'a'.repeat(64)}.pdf`, sizeKb: 1 }

function stubService(assemblyApiUrl = 'http://assembly.test') {
  vi.stubGlobal('useRuntimeConfig', () => ({ assemblyApiUrl }))
  vi.stubGlobal('getRequestIP', () => '203.0.113.7')
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ошибки сервиса', () => {
  it('429 отдаётся посетителю вместе с Retry-After', () => {
    const failure = assemblyFailure({
      response: { status: 429, headers: new Headers({ 'retry-after': '42' }) },
    })

    expect(failure.status).toBe(429)
    expect(failure.retryAfter).toBe(42)
    expect(failure.body.code).toBe('rate_limited')
  })

  it('сбой сервиса, таймаут и обрыв связи — 503 с понятным текстом', () => {
    for (const error of [{ response: { status: 500 } }, new TypeError('fetch failed'), null]) {
      const failure = assemblyFailure(error)
      expect(failure.status).toBe(503)
      expect(failure.body.message).toContain('временно недоступен')
    }
  })
})

describe('поиск', () => {
  it('передаёт адрес посетителя для ограничения частоты и не повторяет запрос', async () => {
    stubService()
    const fetchMock = vi.fn().mockResolvedValue({ items: [guide] })
    vi.stubGlobal('$fetch', fetchMock)

    await expect(searchAssemblyGuides(event, 'LT-1016')).resolves.toEqual({ items: [guide] })
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/assembly-guides', expect.objectContaining({
      baseURL: 'http://assembly.test',
      query: { sku: 'LT-1016' },
      headers: { 'x-forwarded-for': '203.0.113.7' },
      retry: 0,
    }))
  })

  it('без адреса сервиса падает, а не притворяется, что ничего не нашёл', async () => {
    stubService('')
    await expect(searchAssemblyGuides(event, 'LT-1016')).rejects.toThrow('NUXT_ASSEMBLY_API_URL')
  })
})

describe('ссылка в карточке товара', () => {
  it('берёт схему для артикула товара', async () => {
    stubService()
    vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({ items: [guide] }))

    await expect(findAssemblyGuideUrl(event, 'LT-1016')).resolves.toBe(guide.url)
  })

  it('недоступный сервис не ломает карточку', async () => {
    stubService()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('$fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')))

    await expect(findAssemblyGuideUrl(event, 'LT-1016')).resolves.toBeUndefined()
  })

  it('без адреса сервиса в сеть не ходит', async () => {
    stubService('')
    const fetchMock = vi.fn()
    vi.stubGlobal('$fetch', fetchMock)

    await expect(findAssemblyGuideUrl(event, 'LT-1016')).resolves.toBeUndefined()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
