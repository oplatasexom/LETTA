import { afterEach, describe, expect, it, vi } from 'vitest'
import { emitMarketplaceClick } from './marketplaces'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('клик по площадке', () => {
  it('уходит событием letta:marketplace-click — к нему подключается Метрика', () => {
    const target = new EventTarget()
    const listener = vi.fn()
    target.addEventListener('letta:marketplace-click', event => listener((event as CustomEvent).detail))
    vi.stubGlobal('document', target)

    const detail = { marketplace: 'ozon', productSlug: 'pismennyy-stol', sku: 'LT-1016' } as const
    emitMarketplaceClick(detail)

    expect(listener).toHaveBeenCalledWith(detail)
  })
})
