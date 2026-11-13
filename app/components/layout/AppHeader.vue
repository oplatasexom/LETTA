<script setup lang="ts">
const { data: settings } = await useApiData('/site-settings')

const navItems = computed(() => settings.value?.nav.header ?? [])
const phone = computed(() => settings.value?.phone)

const { open: menuOpen, mounted: menuMounted } = useLazyDialog()
const modal = useModal()

function openDealerModal() {
  menuOpen.value = false
  modal.open('dealer')
}
</script>

<template>
  <header class="sticky top-0 z-40 bg-white shadow-header">
    <TheContainer>
      <!-- Мобильная раскладка -->
      <div class="flex h-[76px] items-center justify-between lg:hidden">
        <button
          type="button"
          class="-ml-2 grid size-10 place-items-center rounded-sm text-ink"
          aria-label="Открыть меню"
          :aria-expanded="menuOpen"
          @click="menuOpen = true"
        >
          <IconBurger class="size-6" />
        </button>

        <NuxtLink to="/" aria-label="LETTA — на главную">
          <IconLogo class="h-10 w-[124px]" />
        </NuxtLink>

        <a
          v-if="phone"
          :href="`tel:${phone.e164}`"
          class="-mr-2 grid size-10 place-items-center rounded-sm text-ink"
          :aria-label="`Позвонить: ${phone.formatted}`"
        >
          <IconPhone class="size-6" />
        </a>
        <span v-else class="size-10" />
      </div>

      <!-- Десктопная раскладка -->
      <div class="hidden h-[102px] items-center justify-between lg:flex">
        <div class="flex items-center gap-6">
          <NuxtLink to="/" aria-label="LETTA — на главную">
            <IconLogo class="h-[50px] w-[152px]" />
          </NuxtLink>

          <nav aria-label="Основная навигация">
            <ul class="flex items-center gap-6">
              <li v-for="item in navItems" :key="item.href">
                <NuxtLink
                  :to="item.href"
                  class="text-[14px] leading-6 font-semibold text-nav uppercase transition-colors hover:text-brand"
                >
                  {{ item.label }}
                </NuxtLink>
              </li>
            </ul>
          </nav>
        </div>

        <div class="flex items-center gap-6">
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

          <UiButton variant="outline" class="text-[18px] leading-[22px] font-normal" @click="openDealerModal">
            Стать дилером
          </UiButton>
        </div>
      </div>
    </TheContainer>

    <LazyAppMobileMenu
      v-if="menuMounted"
      :open="menuOpen"
      :items="navItems"
      :phone="phone"
      @close="menuOpen = false"
      @dealer="openDealerModal"
    />
  </header>
</template>
