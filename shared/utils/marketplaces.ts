import type { components } from '#shared/types/api'

type MarketplaceOffer = components['schemas']['MarketplaceOffer']

/** Площадки кнопок на карточке товара — в порядке показа, как в подвале. */
export const MARKETPLACE_NAMES: Record<MarketplaceOffer['marketplace'], string> = {
  wildberries: 'Wildberries',
  ozon: 'Ozon',
}

function isWebUrl(value: string): boolean {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** Что показать кнопками: по ссылке на площадку, без чужих площадок и адресов не http(s). */
export function marketplaceOffers(offers: readonly MarketplaceOffer[] | undefined): MarketplaceOffer[] {
  return (Object.keys(MARKETPLACE_NAMES) as MarketplaceOffer['marketplace'][]).flatMap((marketplace) => {
    const offer = offers?.find(item => item.marketplace === marketplace && isWebUrl(item.url))
    return offer ? [offer] : []
  })
}
