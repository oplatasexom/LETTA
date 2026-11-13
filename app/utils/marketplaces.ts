import type { components } from '#shared/types/api'

export const MARKETPLACE_LOGOS: Record<components['schemas']['Marketplace']['type'], string> = {
  wildberries: '/images/marketplaces/wildberries.webp',
  ozon: '/images/marketplaces/ozon.webp',
  yandex_market: '/images/marketplaces/yandex-market.webp',
}

export interface MarketplaceClickDetail {
  marketplace: components['schemas']['MarketplaceOffer']['marketplace']
  productSlug: string
  sku: string
}

export function emitMarketplaceClick(detail: MarketplaceClickDetail) {
  document.dispatchEvent(new CustomEvent('letta:marketplace-click', { detail }))
}
