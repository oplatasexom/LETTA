import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, reactive, ref, watch } from 'vue'
import { normalizeApiError } from './useApi'
import { useLeadSubmit } from './useLeadSubmit'

afterEach(() => vi.unstubAllGlobals())

describe('запрос прайса', () => {
  it.each([429, 503])('после HTTP %i сохраняет ввод и позволяет повторить отправку один раз', async (status) => {
    const message = status === 429 ? 'Подождите минуту' : 'Попробуйте позже'
    const post = vi.fn().mockRejectedValueOnce({ response: new Response(null, { status }), data: { message } })
      .mockResolvedValueOnce({ status: 'accepted' })
    vi.stubGlobal('apiPost', post)
    vi.stubGlobal('normalizeApiError', normalizeApiError)
    vi.stubGlobal('useRoute', () => ({ fullPath: '/product/test', query: {} }))
    vi.stubGlobal('reactive', reactive)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('watch', watch)
    const scope = effectScope()
    const form = scope.run(() => useLeadSubmit('price_list', { productSlug: 'test' }))!
    try {
      const input = { name: 'Тест', phone: '9000000000', consent: true }
      Object.assign(form.values, input)
      await form.submit()
      expect(form.status.value).toBe('error')
      expect(form.formError.value).toBe(message)
      expect(form.values).toMatchObject(input)
      expect(post).toHaveBeenCalledTimes(1)

      await Promise.all([form.submit(), form.submit()])
      expect(post).toHaveBeenCalledTimes(2)
      expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
      expect(post.mock.calls[1]?.[1]).toMatchObject({ type: 'price_list', productSlug: 'test', phone: '+79000000000' })
      expect(form.status.value).toBe('success')
      expect(form.formError.value).toBe('')
    } finally {
      scope.stop()
    }
  })
})
