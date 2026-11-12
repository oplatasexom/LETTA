<script setup lang="ts">

const { data } = await useApiData('/categories', { query: { featured: true } })
const catalog = useCatalogLink()

const items = computed(() => data.value?.items ?? [])


const SPAN_PATTERN = [2, 2, 2, 3, 3, 2, 2, 2] as const

function spanClass(index: number) {
  return SPAN_PATTERN[index % SPAN_PATTERN.length] === 3
    ? 'lg:col-span-3'
    : 'lg:col-span-2'
}

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <TheContainer as="section" aria-labelledby="categories-title">
    <div class="flex flex-col gap-6 lg:gap-8">
      <div class="flex items-center justify-between gap-8">
        <h2
          id="categories-title"
          class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]"
        >
          Популярные категории
        </h2>

        <UiButton
          v-if="catalog.enabled.value"
          variant="secondary"
          :to="catalog.to('/catalog')"
          class="hidden shrink-0 lg:inline-flex"
        >
          Все категории
          <IconArrowRight class="size-[18px]" />
        </UiButton>
      </div>

      <ul class="grid grid-cols-1 gap-4 lg:grid-cols-6 lg:gap-[30px]">
        <li
          v-for="(category, index) in items"
          :key="category.id"
          :class="spanClass(index)"
        >
          <component
            :is="catalog.enabled.value ? NuxtLink : 'div'"
            :to="catalog.to(category.href ?? `/catalog/${category.slug}`)"
            class="group relative block h-[240px] overflow-hidden rounded-sm bg-surface-muted lg:h-[360px]"
          >
            <NuxtImg
              v-if="category.image"
              :src="category.image.src"
              :alt="category.image.alt"
              :width="category.image.width"
              :height="category.image.height"
              sizes="343px lg:585px"
              loading="lazy"
              class="size-full object-cover"
            />

            <div class="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-linear-to-t from-black/60 to-transparent" />

            <div class="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-300 ease-out-soft group-hover:bg-black/35 group-focus-visible:bg-black/35" />

            <span class="absolute bottom-5 left-5 text-[20px] leading-[26px] font-semibold text-white lg:bottom-[30px] lg:left-[30px]">
              {{ category.name }}
            </span>
          </component>
        </li>
      </ul>

      <UiButton
        v-if="catalog.enabled.value"
        variant="secondary"
        :to="catalog.to('/catalog')"
        block
        class="lg:hidden"
      >
        Все категории
        <IconArrowRight class="size-[18px]" />
      </UiButton>
    </div>
  </TheContainer>
</template>
