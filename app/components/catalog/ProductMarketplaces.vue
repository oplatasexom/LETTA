<script setup lang="ts">
import type { components } from '#shared/types/api'

type MarketplaceOffer = components['schemas']['MarketplaceOffer']

const props = defineProps<{
  offers?: MarketplaceOffer[]
  productSlug: string
  sku: string
}>()

const items = computed(() => marketplaceOffers(props.offers))
const titleId = `marketplaces-title-${useId()}`

function track(offer: MarketplaceOffer) {
  emitMarketplaceClick({ marketplace: offer.marketplace, productSlug: props.productSlug, sku: props.sku })
}
</script>

<template>
  <div v-if="items.length" class="flex flex-col gap-3">
    <p :id="titleId" class="text-[14px] leading-[22px] text-ink-muted lg:text-[16px] lg:leading-6">
      Купить в розницу
    </p>

    <ul class="flex flex-wrap gap-3" :aria-labelledby="titleId">
      <li v-for="offer in items" :key="offer.marketplace">
        <a
          :href="offer.url"
          target="_blank"
          rel="noopener"
          :aria-label="`Купить на ${MARKETPLACE_NAMES[offer.marketplace]}`"
          class="inline-flex h-[46px] items-center gap-2.5 rounded-sm border border-line px-4 text-[16px] leading-[22px] text-ink transition-colors duration-150 hover:bg-surface-muted md:h-[50px]"
          @click="track(offer)"
          @auxclick.middle="track(offer)"
        >
          <img
            :src="MARKETPLACE_LOGOS[offer.marketplace]"
            alt=""
            width="28"
            height="28"
            class="size-7 shrink-0 rounded-full"
          >
          {{ MARKETPLACE_NAMES[offer.marketplace] }}
        </a>
      </li>
    </ul>
  </div>
</template>
