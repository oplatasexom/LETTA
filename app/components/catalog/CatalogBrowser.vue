<script setup lang="ts">

import type { components } from '#shared/types/api'
import { PRODUCT_FORMS, withPlural } from '#shared/utils/plural'
import { buildCatalogQuery } from '~/composables/useCatalogFilters'

const props = defineProps<{
  categories: components['schemas']['Category'][]
  /** Открытый раздел. Не задан — значит корень каталога. */
  current?: components['schemas']['Category']
}>()

const filters = useCatalogFilters()
const route = useRoute()

const effectiveCategory = computed(() => {
  if (!props.current) return filters.category.value
  return filters.category.value.length ? filters.category.value : [props.current.slug]
})

const apiQuery = computed(() => ({
  ...filters.apiQuery.value,
  ...(effectiveCategory.value.length ? { category: effectiveCategory.value } : {}),
}))

const { data, status } = await useAsyncData(
  `catalog:${props.current?.slug ?? 'root'}`,
  () => apiGet('/products', { query: apiQuery.value }),
  { watch: [apiQuery] },
)

const meta = computed(() => data.value?.meta)
const facets = computed(() => data.value?.facets)
const appended = ref<components['schemas']['ProductSummary'][]>([])
const loadedPage = ref(filters.page.value)
const loadingMore = ref(false)

watch(apiQuery, () => {
  appended.value = []
  loadedPage.value = filters.page.value
})

const items = computed(() => [...(data.value?.items ?? []), ...appended.value])
const hasMore = computed(() => loadedPage.value < (meta.value?.totalPages ?? 1))

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  try {
    const next = await apiGet('/products', {
      query: { ...apiQuery.value, page: loadedPage.value + 1 },
    })
    appended.value.push(...next.items)
    loadedPage.value += 1
  } finally {
    loadingMore.value = false
  }
}

function hrefFor(page: number) {
  const query = buildCatalogQuery(
    {
      category: filters.category.value,
      collection: filters.collection.value,
      color: filters.color.value,
      material: filters.material.value,
      priceMin: filters.priceMin.value,
      priceMax: filters.priceMax.value,
      sort: filters.sort.value,
      perPage: filters.perPage.value,
      page,
    },
  )
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item != null) search.append(key, String(item))
    }
  }
  const qs = search.toString()
  return qs ? `${route.path}?${qs}` : route.path
}

/* ------------------------------------------------------------------ */

const filtersOpen = ref(false)
const total = computed(() => meta.value?.total ?? 0)
const loading = computed(() => status.value === 'pending')


useHead(() => ({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      'numberOfItems': total.value,
      'itemListElement': items.value.map((product, index) => ({
        '@type': 'ListItem',
        'position': index + 1,
        'item': {
          '@type': 'Product',
          'name': product.name,
          'sku': product.sku,
          'image': product.image.src,
          'offers': {
            '@type': 'Offer',
            'price': (product.price.current.amount / 100).toFixed(2),
            'priceCurrency': product.price.current.currency,
            'availability': product.availability === 'in_stock'
              ? 'https://schema.org/InStock'
              : product.availability === 'on_order'
                ? 'https://schema.org/PreOrder'
                : 'https://schema.org/OutOfStock',
          },
        },
      })),
    }),
  }],
}))
</script>

<template>
  <TheContainer>
    <div class="flex flex-col gap-6 lg:gap-8">
      <div class="flex gap-8">
        <!-- Сайдбар: по макету 201, отступ до сетки 32 -->
        <aside class="hidden w-[201px] shrink-0 lg:block" aria-label="Фильтры каталога">
          <CatalogFilters :facets="facets" :categories="categories" :current="current" />
        </aside>

        <div class="flex min-w-0 flex-1 flex-col gap-6 lg:gap-8">
          <CatalogToolbar :active-filters="filters.activeCount.value" @filters="filtersOpen = true" />

          <CatalogActiveChips :facets="facets" />

          <p class="sr-only" aria-live="polite">
            Найдено {{ withPlural(total, PRODUCT_FORMS) }}
          </p>

          <CatalogEmpty
            v-if="!loading && !items.length"
            :has-filters="filters.hasActive.value"
            @reset="filters.reset()"
          />

          <template v-else>
            <ul
              class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-8"
              :class="loading ? 'opacity-60 transition-opacity' : ''"
            >
              <li v-for="(product, index) in items" :key="product.id">
                <ProductCard :product="product" :eager="index < 3" />
              </li>
            </ul>

            <CatalogPagination
              :page="meta?.page ?? 1"
              :total-pages="meta?.totalPages ?? 1"
              :has-more="hasMore"
              :loading="loadingMore"
              :href-for="hrefFor"
              @more="loadMore"
              @navigate="filters.setPage"
            />
          </template>
        </div>
      </div>
    </div>

    <!-- Мобильные фильтры -->
    <UiDrawer :open="filtersOpen" title="Фильтры" @close="filtersOpen = false">
      <CatalogFilters :facets="facets" :categories="categories" :current="current" />

      <template #footer>
        <div class="flex gap-3">
          <UiButton
            v-if="filters.hasActive.value"
            variant="secondary"
            class="shrink-0"
            @click="filters.reset()"
          >
            Сбросить
          </UiButton>
          <UiButton block @click="filtersOpen = false">
            Показать {{ withPlural(total, PRODUCT_FORMS) }}
          </UiButton>
        </div>
      </template>
    </UiDrawer>
  </TheContainer>
</template>
