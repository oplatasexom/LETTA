<script setup lang="ts">

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { data: product } = await useApiData('/products/{slug}', {
  params: { slug: slug.value },
})

if (!product.value) {
  throw createError({ statusCode: 404, statusMessage: 'Товар не найден', fatal: true })
}

const modal = useModal()
const catalog = useCatalogLink()
const { data: similarData } = await useApiData('/products', {
  query: { category: [product.value.category.slug], perPage: 4 },
  key: `similar:${slug.value}`,
})

const { data: fallbackData } = await useApiData('/products', {
  query: { perPage: 6 },
  key: 'similar:fallback',
})

const similar = computed(() => {
  const seen = new Set([
    slug.value,
    ...(product.value?.components ?? []).map(item => item.slug),
  ])
  const picked: NonNullable<typeof similarData.value>['items'] = []

  for (const source of [similarData.value?.items ?? [], fallbackData.value?.items ?? []]) {
    for (const item of source) {
      if (picked.length >= 3) break
      if (seen.has(item.slug)) continue
      seen.add(item.slug)
      picked.push(item)
    }
  }

  return picked
})

const { data: categoriesData } = await useApiData('/categories')

function categoryPath(slug: string): string | undefined {
  for (const parent of categoriesData.value?.items ?? []) {
    if (parent.slug === slug) return `/catalog/${slug}`
    if (parent.children?.some(child => child.slug === slug)) {
      return `/catalog/${parent.slug}/${slug}`
    }
  }
  return undefined
}

const crumbs = computed(() => {
  const category = product.value!.category
  const to = catalog.enabled.value ? categoryPath(category.slug) : undefined

  return [
    { name: 'Главная', to: '/' },
    { name: 'Каталог', to: '/catalog' },
    { name: category.name, ...(to ? { to } : {}) },
    { name: product.value!.name },
  ]
})

function requestPrice() {
  modal.open('price-list', {
    productSlug: product.value!.slug,
    productName: product.value!.name,
  })
}

useSeoMeta({
  title: () => product.value?.name,
  description: () => product.value?.description.slice(0, 300),
  ogType: 'website',
  ogImage: () => product.value?.image.src,
})

useHead(() => {
  const item = product.value
  if (!item) return {}

  return {
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        'name': item.name,
        'sku': item.sku,
        'description': item.description,
        'image': item.images.map(image => image.src),
        'brand': { '@type': 'Brand', 'name': 'LETTA' },
        'category': item.category.name,
        'material': item.materials?.join(', '),
        'weight': { '@type': 'QuantitativeValue', 'value': item.weight, 'unitCode': 'KGM' },
        'width': { '@type': 'QuantitativeValue', 'value': item.dimensions.width, 'unitCode': 'MMT' },
        'depth': { '@type': 'QuantitativeValue', 'value': item.dimensions.depth, 'unitCode': 'MMT' },
        'height': { '@type': 'QuantitativeValue', 'value': item.dimensions.height, 'unitCode': 'MMT' },
        'offers': {
          '@type': 'Offer',
          'price': (item.price.current.amount / 100).toFixed(2),
          'priceCurrency': item.price.current.currency,
          'availability': item.availability === 'in_stock'
            ? 'https://schema.org/InStock'
            : item.availability === 'on_order'
              ? 'https://schema.org/PreOrder'
              : 'https://schema.org/OutOfStock',
        },
      }),
    }],
  }
})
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

          <UiButton class="self-start" @click="requestPrice">
            Получить оптовую цену
            <IconArrowRight class="size-[18px]" />
          </UiButton>

          <ProductAttributes
            v-if="product.attributes"
            :items="product.attributes"
            :colors="product.colors"
          />

          <NuxtLink
            v-if="product.assemblyGuideUrl"
            :to="product.assemblyGuideUrl"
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
