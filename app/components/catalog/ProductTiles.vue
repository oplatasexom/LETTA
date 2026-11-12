<script setup lang="ts">

import type { components } from '#shared/types/api'

defineProps<{
  items: components['schemas']['ProductSummary'][]
  title: string
  titleId: string
}>()

const catalog = useCatalogLink()

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <section v-if="items.length" :aria-labelledby="titleId" class="flex flex-col gap-8">
    <h2 :id="titleId" class="text-[24px] leading-[30px] font-semibold text-ink lg:text-[26px] lg:leading-8">
      {{ title }}
    </h2>

    <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-[30px]">
      <li v-for="item in items" :key="item.id">
        <component
          :is="catalog.productEnabled.value ? NuxtLink : 'div'"
          :to="catalog.toProduct(item.slug)"
          class="group relative block h-[240px] overflow-hidden rounded-sm bg-surface-muted lg:h-[360px]"
        >
          <NuxtImg
            :src="item.image.src"
            :alt="item.image.alt"
            :width="380"
            :height="360"
            sizes="343px lg:380px"
            loading="lazy"
            class="size-full object-cover"
          />

          <div class="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-linear-to-t from-black/70 to-transparent" />

          <div class="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-300 ease-out-soft group-hover:bg-black/25 group-focus-visible:bg-black/25" />

          <span class="absolute right-5 bottom-5 left-5 text-[20px] leading-[26px] font-semibold text-white lg:right-[30px] lg:bottom-[30px] lg:left-[30px]">
            {{ item.name }}
          </span>
        </component>
      </li>
    </ul>
  </section>
</template>
