<script setup lang="ts">
import type { components } from '#shared/types/api'
import { formatKopecks } from '#shared/utils/money'
import type { FilterGroup } from '~/composables/useCatalogFilters'

const props = defineProps<{ facets?: components['schemas']['Facets'] }>()

const filters = useCatalogFilters()

function labelsOf(list?: components['schemas']['FacetValue'][]) {
  return new Map((list ?? []).map(item => [item.value, item.label]))
}

const chips = computed(() => {
  const dictionaries: Record<FilterGroup, Map<string, string>> = {
    category: labelsOf(props.facets?.categories),
    collection: labelsOf(props.facets?.collections),
    color: labelsOf(props.facets?.colors),
    material: labelsOf(props.facets?.materials),
  }

  const result: { key: string, group: FilterGroup | 'price', value?: string, label: string }[] = []

  for (const group of ['category', 'collection', 'color', 'material'] as const) {
    for (const value of filters[group].value) {
      result.push({
        key: `${group}:${value}`,
        group,
        value,
        label: dictionaries[group].get(value) ?? value,
      })
    }
  }

  const { priceMin, priceMax } = filters
  if (priceMin.value !== undefined || priceMax.value !== undefined) {
    const from = priceMin.value !== undefined ? `от ${formatKopecks(priceMin.value)}` : ''
    const to = priceMax.value !== undefined ? `до ${formatKopecks(priceMax.value)}` : ''
    result.push({ key: 'price', group: 'price', label: [from, to].filter(Boolean).join(' ') })
  }

  return result
})
</script>

<template>
  <div v-if="chips.length" class="flex flex-wrap items-center gap-2">
    <button
      v-for="chip in chips"
      :key="chip.key"
      type="button"
      class="flex items-center gap-2 rounded-sm bg-surface-muted py-2 pr-2.5 pl-3 text-[14px] leading-5 text-ink transition-colors hover:bg-divider"
      :aria-label="`Убрать фильтр: ${chip.label}`"
      @click="filters.remove(chip.group, chip.value)"
    >
      {{ chip.label }}
      <IconClose class="size-3.5 shrink-0 text-ink-muted" />
    </button>

    <button
      type="button"
      class="ml-1 py-2 text-[14px] leading-5 text-brand underline underline-offset-4 transition-colors hover:no-underline"
      @click="filters.reset()"
    >
      Сбросить всё
    </button>
  </div>
</template>
