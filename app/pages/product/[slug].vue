<script setup lang="ts">
import type { GetResult } from '~/composables/useApi'

const route = useRoute()
const slug = String(route.params.slug)

const { data: product, error: productError } = await useApiData('/products/{slug}', { params: { slug } })

if (!product.value) {
  const missing = productError.value?.statusCode === 404
  throw createError({
    statusCode: missing ? 404 : 503,
    message: missing ? 'Товар не найден' : 'Не удалось загрузить товар',
    fatal: true,
  })
}

const item = product.value
const categoryName = item.category.title ?? item.category.name
const modal = useModal()

const pickItems = (list: GetResult<'/products'>) => list.items

const { data: sameCategory } = await useApiData('/products', {
  query: { category: [item.category.slug], perPage: 4 },
  key: `similar:${slug}`,
  transform: pickItems,
})

const { data: anyProducts } = await useApiData('/products', {
  query: { perPage: 6 },
  key: 'similar:fallback',
  transform: pickItems,
})

const similar = computed(() => {
  const seen = new Set([slug, ...(item.components ?? []).map(part => part.slug)])
  const picked: GetResult<'/products'>['items'] = []

  for (const source of [sameCategory.value ?? [], anyProducts.value ?? []]) {
    for (const candidate of source) {
      if (picked.length >= 3) break
      if (seen.has(candidate.slug)) continue
      seen.add(candidate.slug)
      picked.push(candidate)
    }
  }

  return picked
})

const { data: categoriesData } = await useApiData('/categories')

// вложенный вид живёт внутри родителя: /catalog/stoly/stoly-pismennye
function categoryPath(target: string): string | undefined {
  for (const parent of categoriesData.value?.items ?? []) {
    if (parent.slug === target) return `/catalog/${target}`
    if (parent.children?.some(child => child.slug === target)) {
      return `/catalog/${parent.slug}/${target}`
    }
  }
  return undefined
}

const crumbs = computed(() => {
  const to = categoryPath(item.category.slug)

  return [
    { name: 'Главная', to: '/' },
    { name: 'Каталог', to: '/catalog' },
    { name: categoryName, ...(to ? { to } : {}) },
    { name: item.name },
  ]
})

function requestPrice() {
  modal.open('price-list', { productSlug: item.slug, productName: item.name })
}

useSeoMeta({
  title: `${item.name} — цена и характеристики`,
  description: excerpt(
    `${item.name}: розничная цена ${formatMoney(item.price.current)}, арт. ${item.sku}. ${item.description}`,
  ),
  ogImage: item.image.src,
  ogImageWidth: item.image.width,
  ogImageHeight: item.image.height,
  ogImageAlt: item.image.alt,
})

if (import.meta.server) {
  const AVAILABILITY = { in_stock: 'InStock', on_order: 'PreOrder', out_of_stock: 'OutOfStock' } as const
  const millimetres = (value: number) => ({ '@type': 'QuantitativeValue', value, 'unitCode': 'MMT' })
  const siteUrl = useSiteConfig().url.replace(/\/$/, '')

  useSchemaOrg([
    defineProduct({
      name: item.name,
      sku: item.sku,
      description: item.description,
      image: item.images.map(image => `${siteUrl}${image.src}`),
      category: categoryName,
      ...(item.materials?.length ? { material: item.materials.join(', ') } : {}),
      ...(item.weight ? { weight: { '@type': 'QuantitativeValue', 'value': item.weight, 'unitCode': 'KGM' } } : {}),
      ...(item.dimensions
        ? {
            width: millimetres(item.dimensions.width),
            depth: millimetres(item.dimensions.depth),
            height: millimetres(item.dimensions.height),
          }
        : {}),
      offers: {
        price: item.price.current.amount / 100,
        priceCurrency: item.price.current.currency,
        availability: AVAILABILITY[item.availability],
      },
    }),
  ])
}
</script>

<template>
  <div v-if="product" class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs :items="crumbs" />

    <TheContainer>
      <div class="flex flex-col gap-6 lg:grid lg:grid-cols-[792fr_356fr] lg:items-start lg:gap-13">
        <div class="lg:col-start-2 lg:row-start-1">
          <p class="text-[14px] leading-[22px] text-ink-muted lg:text-[16px] lg:leading-6">
            Арт. {{ product.sku }}
          </p>
          <h1 class="mt-4 text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]">
            {{ product.name }}
          </h1>
          <div class="mt-8 h-px w-[110px] bg-divider" />
        </div>

        <div class="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <ProductGallery :images="product.images" :name="product.name" />
        </div>

        <div class="flex flex-col gap-8 lg:col-start-2 lg:row-start-2">
          <div class="flex flex-col gap-1.5">
            <p class="text-[20px] leading-7 text-black">
              Розничная цена
            </p>
            <p class="flex flex-wrap items-baseline gap-3">
              <span class="text-[32px] leading-10 text-brand">{{ formatMoney(product.price.current) }}</span>
              <span
                v-if="product.price.old"
                class="text-[18px] leading-6 text-ink-muted line-through"
              >{{ formatMoney(product.price.old) }}</span>
            </p>
          </div>

          <div class="flex flex-col gap-6">
            <UiButton class="self-start" @click="requestPrice">
              Получить оптовую цену
              <IconArrowRight class="size-[18px]" />
            </UiButton>

            <ProductMarketplaces
              :offers="product.marketplaceOffers"
              :product-slug="product.slug"
              :sku="product.sku"
            />
          </div>

          <ProductAttributes
            v-if="product.attributes"
            :items="product.attributes"
            :colors="product.colors"
          />

          <NuxtLink
            v-if="product.assemblyGuideUrl"
            :to="product.assemblyGuideUrl"
            external
            target="_blank"
            class="flex items-center gap-2 text-[16px] leading-[22px] text-brand transition-colors hover:text-brand-hover"
          >
            <IconFile class="size-5 shrink-0" />
            Инструкция по сборке
          </NuxtLink>
        </div>
      </div>

      <div class="mt-10 lg:mt-8 lg:max-w-[792px]">
        <ProductTabs :description="product.description" />
      </div>

      <div v-if="product.kind === 'set' && product.components?.length" class="mt-12 lg:mt-[72px]">
        <ProductTiles
          :items="product.components"
          title="Комплектация"
          title-id="set-parts-title"
        />
      </div>

      <div class="mt-12 lg:mt-[72px]">
        <ProductTiles
          :items="similar"
          title="Похожие товары"
          title-id="similar-title"
        />
      </div>
    </TheContainer>

    <section
      v-if="product.faq?.length"
      class="mt-12 lg:mt-[102px]"
      aria-labelledby="product-faq-title"
    >
      <TheContainer>
        <div class="flex flex-col gap-8 lg:flex-row lg:gap-13">
          <h2
            id="product-faq-title"
            class="text-[28px] leading-[34px] font-semibold text-ink lg:w-[341px] lg:shrink-0 lg:text-[40px] lg:leading-[48px]"
          >
            Часто задаваемые вопросы
          </h2>

          <FaqAccordion :items="product.faq" />
        </div>
      </TheContainer>
    </section>
  </div>
</template>
