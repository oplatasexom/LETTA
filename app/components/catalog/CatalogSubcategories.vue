<script setup lang="ts">

import type { components } from '#shared/types/api'

defineProps<{
  items: components['schemas']['Category'][]
  current?: string
}>()

const catalog = useCatalogLink()
const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <ul v-if="items.length" class="flex flex-wrap gap-4">
    <li v-for="item in items" :key="item.slug">
      <component
        :is="catalog.enabled.value ? NuxtLink : 'span'"
        :to="catalog.toCategory(item.slug)"
        class="flex h-[58px] items-center rounded-xl px-6 text-[18px] leading-[26px] transition-colors"
        :class="item.slug === current
          ? 'bg-brand text-white'
          : 'bg-surface-muted text-ink hover:bg-divider'"
        :aria-current="item.slug === current ? 'page' : undefined"
      >
        {{ item.name }}
      </component>
    </li>
  </ul>
</template>
