<script setup lang="ts">

import { CATALOG_SORTS, PER_PAGE_OPTIONS } from '~/composables/useCatalogFilters'

defineProps<{
  activeFilters: number
}>()

const emit = defineEmits<{ filters: [] }>()

const filters = useCatalogFilters()

const perPageOptions = PER_PAGE_OPTIONS.map(value => ({
  value,
  label: `Показывать ${value} фото`,
}))

const sortSheetOpen = ref(false)

function chooseSort(value: typeof CATALOG_SORTS[number]['value']) {
  filters.setSort(value)
  sortSheetOpen.value = false
}
</script>

<template>
  <div>
    <!-- Десктоп -->
    <div class="hidden items-center justify-between gap-6 lg:flex">
      <UiSelect
        :model-value="filters.sort.value"
        :options="CATALOG_SORTS"
        label="Сортировка"
        class="w-[306px]"
        @update:model-value="filters.setSort($event as typeof CATALOG_SORTS[number]['value'])"
      />

      <UiSelect
        :model-value="filters.perPage.value"
        :options="perPageOptions"
        label="Товаров на странице"
        class="w-[198px]"
        @update:model-value="filters.setPerPage(Number($event))"
      />
    </div>

    <!-- Мобильный -->
    <div class="flex h-[46px] items-stretch rounded-sm border border-line lg:hidden">
      <button
        type="button"
        class="flex flex-1 items-center justify-center gap-3 text-[16px] leading-[22px] text-ink-faint"
        @click="sortSheetOpen = true"
      >
        <IconSort class="size-5 text-ink-faint" />
        Сортировать
      </button>

      <span class="my-[13px] w-px shrink-0 bg-line" aria-hidden="true" />

      <button
        type="button"
        class="flex flex-1 items-center justify-center gap-3.5 text-[16px] leading-[22px] text-ink-faint"
        @click="emit('filters')"
      >
        <IconFilters class="size-5 text-ink-faint" />
        Фильтр
        <span
          v-if="activeFilters"
          class="grid size-5 place-items-center rounded-full bg-brand text-[12px] leading-none font-semibold text-white"
        >{{ activeFilters }}</span>
      </button>
    </div>

    <UiDrawer :open="sortSheetOpen" title="Сортировка" @close="sortSheetOpen = false">
      <ul class="flex flex-col">
        <li v-for="option in CATALOG_SORTS" :key="option.value">
          <button
            type="button"
            class="flex w-full items-center justify-between gap-4 py-3.5 text-left text-[16px] leading-[22px] transition-colors"
            :class="filters.sort.value === option.value ? 'font-semibold text-brand' : 'text-ink'"
            :aria-current="filters.sort.value === option.value ? 'true' : undefined"
            @click="chooseSort(option.value)"
          >
            {{ option.label }}
            <IconCheck v-if="filters.sort.value === option.value" class="size-4 text-brand" />
          </button>
        </li>
      </ul>
    </UiDrawer>
  </div>
</template>
