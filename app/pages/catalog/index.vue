<script setup lang="ts">

const { data: categoriesData } = await useApiData('/categories')
const categories = computed(() => categoriesData.value?.items ?? [])

const filters = useCatalogFilters()

useSeoMeta({
  title: 'Каталог мебели',
  description:
    'Каталог корпусной мебели LETTA: комоды, тумбы, столы, шкафы и стеллажи '
    + 'собственного производства. Фильтры по цене, категории и цвету, '
    + 'оптовый прайс-лист для дилеров.',
  ogType: 'website',
  robots: () => (filters.hasActive.value ? 'noindex, follow' : 'index, follow'),
})
</script>

<template>
  <div class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'Каталог' },
      ]"
    />

    <TheContainer>
      <h1 class="mb-6 text-[28px] leading-[34px] font-semibold text-ink lg:mb-8 lg:text-[32px] lg:leading-[38px]">
        Каталог
      </h1>
    </TheContainer>

    <CatalogBrowser :categories="categories" />
  </div>
</template>
