<script setup lang="ts">

import type { components } from '#shared/types/api'

const props = defineProps<{
  facets?: components['schemas']['Facets']
  /** Дерево каталога — для фильтра по категориям в корне. */
  categories: components['schemas']['Category'][]
  /** Открытый раздел, если это страница раздела. */
  current?: components['schemas']['Category']
}>()

const filters = useCatalogFilters()

/** Счётчик по значению — по нему гасим то, чего в текущей выдаче нет. */
function counts(list?: components['schemas']['FacetValue'][]) {
  return new Map((list ?? []).map(item => [item.value, item.count]))
}

const categoryCounts = computed(() => counts(props.facets?.categories))
const collectionCounts = computed(() => counts(props.facets?.collections))
const colorCounts = computed(() => counts(props.facets?.colors))
const materialCounts = computed(() => counts(props.facets?.materials))

function isDisabled(group: 'category' | 'collection' | 'color' | 'material', value: string, count?: number) {
  return count === 0 && !filters.isChecked(group, value)
}

const priceBounds = computed(() => props.facets?.price ?? { min: 0, max: 0 })

const children = computed(() => props.current?.children ?? [])
</script>

<template>
  <div class="flex flex-col gap-6">
    <FilterGroup title="Цена, ₽">
      <FilterPriceRange
        :min="priceBounds.min"
        :max="priceBounds.max"
        :value-min="filters.priceMin.value"
        :value-max="filters.priceMax.value"
        @change="filters.setPrice"
      />
    </FilterGroup>

    <!-- корень каталога -->
    <template v-if="!current">
      <FilterGroup title="Готовые решения">
        <ul class="flex flex-col gap-[18px]">
          <li v-for="item in facets?.collections ?? []" :key="item.value">
            <UiCheckbox
              :label="item.label"
              :disabled="isDisabled('collection', item.value, collectionCounts.get(item.value))"
              :model-value="filters.isChecked('collection', item.value)"
              @update:model-value="filters.toggle('collection', item.value)"
            />
          </li>
        </ul>
      </FilterGroup>

      <FilterGroup title="Категория">
        <ul class="flex flex-col gap-[18px]">
          <li v-for="category in categories" :key="category.slug" class="flex flex-col gap-3">
            <UiCheckbox
              :label="category.name"
              :disabled="isDisabled('category', category.slug, categoryCounts.get(category.slug))"
              :model-value="filters.isChecked('category', category.slug)"
              @update:model-value="filters.toggle('category', category.slug)"
            />

            <ul v-if="category.children?.length" class="flex flex-col gap-3 pl-[30px]">
              <li v-for="child in category.children" :key="child.slug">
                <UiCheckbox
                  :label="child.name"
                  :disabled="isDisabled('category', child.slug, categoryCounts.get(child.slug))"
                  :model-value="filters.isChecked('category', child.slug)"
                  @update:model-value="filters.toggle('category', child.slug)"
                />
              </li>
            </ul>
          </li>
        </ul>
      </FilterGroup>
    </template>

    <!-- страница раздела -->
    <template v-else>
      <FilterGroup v-if="children.length" :title="current.childrenTitle ?? 'Вид'">
        <ul class="flex flex-col gap-[18px]">
          <li v-for="child in children" :key="child.slug">
            <UiCheckbox
              :label="child.name"
              :disabled="isDisabled('category', child.slug, categoryCounts.get(child.slug))"
              :model-value="filters.isChecked('category', child.slug)"
              @update:model-value="filters.toggle('category', child.slug)"
            />
          </li>
        </ul>
      </FilterGroup>

      <FilterGroup title="Материал">
        <ul class="flex flex-col gap-[18px]">
          <li v-for="item in facets?.materials ?? []" :key="item.value">
            <UiCheckbox
              :label="item.label"
              :disabled="isDisabled('material', item.value, materialCounts.get(item.value))"
              :model-value="filters.isChecked('material', item.value)"
              @update:model-value="filters.toggle('material', item.value)"
            />
          </li>
        </ul>
      </FilterGroup>
    </template>

    <FilterGroup title="Цвет" last>
      <ul class="flex flex-col gap-4">
        <li v-for="item in facets?.colors ?? []" :key="item.value">
          <UiCheckbox
            :label="item.label"
            :disabled="isDisabled('color', item.value, colorCounts.get(item.value))"
            :model-value="filters.isChecked('color', item.value)"
            @update:model-value="filters.toggle('color', item.value)"
          />
        </li>
      </ul>
    </FilterGroup>
  </div>
</template>
