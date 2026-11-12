<script setup lang="ts">

import type { components } from '#shared/types/api'

const { data: settings } = await useApiData('/site-settings')

const navItems = computed(() => settings.value?.nav.header ?? [])
const phone = computed(() => settings.value?.phone)
const marketplaces = computed(() => settings.value?.marketplaces ?? [])

const modal = useModal()
const year = new Date().getFullYear()

/** Тип площадки из API → файл логотипа, выгруженный из макета. */
const MARKETPLACE_LOGOS: Record<components['schemas']['Marketplace']['type'], string> = {
  wildberries: '/images/marketplaces/wildberries.webp',
  ozon: '/images/marketplaces/ozon.webp',
  yandex_market: '/images/marketplaces/yandex-market.webp',
}
</script>

<template>
  <footer class="mt-16 bg-surface-muted py-10 lg:mt-[100px] lg:py-[52px]">
    <TheContainer>
      <div class="flex flex-col gap-10 lg:gap-13">
        <div class="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
            <NuxtLink to="/" aria-label="LETTA — на главную" class="shrink-0">
              <IconLogo class="h-10 w-[124px] lg:h-[50px] lg:w-[152px]" />
            </NuxtLink>

            <nav aria-label="Навигация в подвале">
              <ul class="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:gap-6">
                <li v-for="item in navItems" :key="item.href">
                  <NuxtLink
                    :to="item.href"
                    class="text-[14px] leading-6 font-semibold text-ink uppercase transition-colors hover:text-brand"
                  >
                    {{ item.label }}
                  </NuxtLink>
                </li>
              </ul>
            </nav>
          </div>

          <div class="flex flex-col gap-4 sm:flex-row sm:items-center lg:gap-6">
            <a
              v-if="phone"
              :href="`tel:${phone.e164}`"
              class="flex items-center gap-3 whitespace-nowrap text-[18px] leading-[22px] font-semibold text-ink transition-colors hover:text-brand"
            >
              <span class="grid size-[38px] shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <IconPhone class="size-5" />
              </span>
              {{ phone.formatted }}
            </a>

            <UiButton
              variant="outline"
              class="text-[18px] leading-[22px] font-normal"
              @click="modal.open('dealer')"
            >
              Стать дилером
            </UiButton>
          </div>
        </div>

        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-[12px] leading-4 text-ink-faint">
            © Все права защищены 2010—{{ year }}
          </p>

          <div v-if="marketplaces.length" class="flex items-center gap-4">
            <span class="text-[12px] leading-4 text-ink-faint">Мы на маркетплейсах</span>
            <ul class="flex items-center">
              <li v-for="place in marketplaces" :key="place.type" class="-ml-1 first:ml-0">
                <a
                  :href="place.url"
                  target="_blank"
                  rel="noopener nofollow"
                  :aria-label="`LETTA на ${place.name}`"
                  class="block transition-transform hover:-translate-y-0.5"
                >
                  <img
                    :src="MARKETPLACE_LOGOS[place.type]"
                    :alt="place.name"
                    width="22"
                    height="22"
                    loading="lazy"
                    class="size-[22px]"
                  >
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </TheContainer>
  </footer>
</template>
