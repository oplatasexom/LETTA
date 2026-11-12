<script setup lang="ts">

import type { components } from '#shared/types/api'

defineProps<{
  product: components['schemas']['ProductSummary']
  eager?: boolean
}>()

const catalog = useCatalogLink()

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <article>
    <component
      :is="catalog.productEnabled.value ? NuxtLink : 'div'"
      :to="catalog.toProduct(product.slug)"
      class="group flex flex-col gap-4"
    >
      <div class="relative overflow-hidden rounded-sm bg-surface-muted">
        <NuxtImg
          :src="product.image.src"
          :alt="product.image.alt"
          :width="306"
          :height="306"
          sizes="343px sm:280px lg:306px"
          :loading="eager ? 'eager' : 'lazy'"
          :fetchpriority="eager ? 'high' : 'auto'"
          class="aspect-square w-full object-cover"
        />

        <span
          v-if="product.badge"
          class="absolute top-3 left-3 rounded-sm bg-brand px-2 py-1 text-[12px] leading-4 font-semibold text-white"
        >
          {{ product.badge }}
        </span>
      </div>

      <div class="flex flex-col gap-2 lg:gap-4">
        <h3 class="text-[20px] leading-[26px] font-semibold text-ink transition-colors group-hover:text-brand">
          {{ product.name }}
        </h3>

        <p class="flex flex-wrap items-baseline gap-2">
          <span class="text-[16px] leading-5 text-brand">{{ formatMoney(product.price.current) }}</span>
          <span
            v-if="product.price.old"
            class="text-[14px] leading-5 text-ink-muted line-through"
          >{{ formatMoney(product.price.old) }}</span>
        </p>
      </div>
    </component>
  </article>
</template>
