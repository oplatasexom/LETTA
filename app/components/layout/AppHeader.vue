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
          class="-ml-2.5 grid size-11 place-items-center rounded-sm text-ink"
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
          class="-mr-2.5 grid size-11 place-items-center rounded-sm text-ink"
          :aria-label="`Позвонить: ${phone.formatted}`"
        >
          <IconPhone class="size-6" />
        </a>
        <span v-else class="size-11" />
      </div>

      <!-- Десктоп. Макетные 1085 px помещаются только с xl: до него отступы меньше, а номер телефона виден с 1200 px -->
      <div class="hidden h-[102px] items-center justify-between gap-4 lg:flex">
        <div class="flex items-center gap-4 xl:gap-6">
          <NuxtLink to="/" aria-label="LETTA — на главную" class="shrink-0">
            <IconLogo class="h-[50px] w-[152px]" />
          </NuxtLink>

          <nav aria-label="Основная навигация">
            <ul class="flex items-center gap-4 xl:gap-6">
              <li v-for="item in navItems" :key="item.href">
                <NuxtLink
                  :to="item.href"
                  class="block py-2 text-[14px] leading-6 font-semibold whitespace-nowrap text-nav uppercase transition-colors hover:text-brand"
                >
                  {{ item.label }}
                </NuxtLink>
              </li>
            </ul>
          </nav>
        </div>

        <div class="flex shrink-0 items-center gap-4 xl:gap-6">
          <a
            v-if="phone"
            :href="`tel:${phone.e164}`"
            class="flex items-center gap-3 rounded-full text-[18px] leading-[22px] font-semibold whitespace-nowrap text-ink transition-colors hover:text-brand"
          >
            <span class="grid size-[38px] shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
              <IconPhone class="size-5" />
            </span>
            <span class="sr-only min-[1200px]:not-sr-only">{{ phone.formatted }}</span>
          </a>

          <UiButton variant="outline" class="text-[18px] leading-[22px] font-normal whitespace-nowrap" @click="openDealerModal">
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
