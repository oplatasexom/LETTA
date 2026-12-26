<script setup lang="ts">
const route = useRoute()

const { data: categoriesData, error } = await useApiData('/categories')
if (error.value) throw createError({ statusCode: 503, message: 'Не удалось загрузить разделы', fatal: true })
const categories = computed(() => categoriesData.value?.items ?? [])

const segments = computed(() => {
  const slug = route.params.slug
  return (Array.isArray(slug) ? slug : [slug]).filter(Boolean) as string[]
})

const parent = computed(() =>
  categories.value.find(category => category.slug === segments.value[0]),
)

const child = computed(() =>
  segments.value[1]
    ? parent.value?.children?.find(item => item.slug === segments.value[1])
    : undefined,
)

const current = computed(() => child.value ?? parent.value)

if (segments.value.length > 2 || !parent.value || (segments.value[1] && !child.value)) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Такого раздела каталога нет',
    fatal: true,
  })
}

const heading = computed(() => current.value?.title ?? current.value?.name ?? 'Каталог')

const crumbs = computed(() => [
  { name: 'Главная', to: '/' },
  { name: 'Каталог', to: '/catalog' },
  ...(child.value && parent.value
    ? [{ name: parent.value.name, to: `/catalog/${parent.value.slug}` }]
    : []),
  { name: current.value?.name ?? '' },
])

useCatalogSeo(
  () => `${heading.value} — каталог и цены от производителя`,
  () => `${heading.value} LETTA собственного производства: розничные цены, фильтры по цене, `
    + 'материалу и цвету. Оптовый прайс-лист для дилеров и партнёров.',
)
</script>

<template>
  <div v-if="current && parent" class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs :items="crumbs" />

    <TheContainer>
      <h1 class="mb-6 text-[28px] leading-[34px] font-semibold text-ink lg:mb-8 lg:text-[32px] lg:leading-[38px]">
        {{ heading }}
      </h1>
    </TheContainer>

    <TheContainer v-if="parent.children?.length" class="mb-8 lg:mb-13">
      <CatalogSubcategories :parent="parent.slug" :items="parent.children" :current="child?.slug" />
    </TheContainer>

    <CatalogBrowser :categories="categories" :current="current" />
  </div>
</template>
