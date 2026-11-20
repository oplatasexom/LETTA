<script setup lang="ts">
const { data: settings } = await useApiData('/site-settings')

const navItems = computed(() => settings.value?.nav.header ?? [])
const phone = computed(() => settings.value?.phone)
const marketplaces = computed(() => settings.value?.marketplaces ?? [])

const modal = useModal()
const year = new Date().getFullYear()
</script>

<template>
  <footer class="bg-surface-muted py-[52px]">
    <TheContainer>
      <div class="flex flex-col gap-[52px] max-lg:items-center max-lg:text-center">
        <!-- в одну строку с контактами меню помещается только с xl -->
        <div class="flex flex-col gap-[52px] max-lg:items-center lg:gap-8 xl:flex-row xl:items-center xl:justify-between">
          <div class="flex flex-col gap-[52px] max-lg:items-center lg:flex-row lg:items-center lg:gap-8">
            <NuxtLink to="/" aria-label="LETTA — на главную" class="shrink-0">
              <IconLogo class="h-[50px] w-[152px]" />
            </NuxtLink>

            <nav aria-label="Навигация в подвале">
              <ul class="flex flex-col gap-4 lg:flex-row lg:gap-6">
                <li v-for="item in navItems" :key="item.href">
                  <NuxtLink
                    :to="item.href"
                    class="-my-1.5 block py-1.5 text-[14px] leading-6 font-semibold whitespace-nowrap text-ink uppercase transition-colors hover:text-brand"
                  >
                    {{ item.label }}
                  </NuxtLink>
                </li>
              </ul>
            </nav>
          </div>

          <div class="flex flex-col gap-4 max-lg:items-center lg:flex-row lg:items-center lg:gap-6">
            <div v-if="phone" class="flex flex-col gap-2 max-lg:items-center">
              <a
                :href="`tel:${phone.e164}`"
                class="flex items-center gap-2 text-[22px] leading-7 font-semibold whitespace-nowrap text-ink transition-colors hover:text-brand lg:gap-3 lg:text-[18px] lg:leading-[22px]"
              >
                <span class="grid shrink-0 place-items-center text-brand lg:size-[38px] lg:rounded-full lg:bg-brand-soft">
                  <IconPhone class="size-[22px] lg:size-5" />
                </span>
                {{ phone.formatted }}
              </a>
              <p v-if="settings?.workingHours" class="text-[12px] leading-4 text-ink-faint lg:hidden">
                {{ settings.workingHours }}
              </p>
            </div>

            <UiButton
              variant="outline"
              class="w-[279px] max-w-full text-[18px] leading-[22px] font-normal whitespace-nowrap lg:w-auto"
              @click="modal.open('dealer')"
            >
              Стать дилером
            </UiButton>
          </div>
        </div>

        <!-- на мобильном маркетплейсы стоят под кнопкой, копирайт — последним -->
        <div class="flex flex-col-reverse items-center gap-[52px] max-lg:-mt-9 lg:flex-row lg:justify-between lg:gap-4">
          <p class="text-[12px] leading-4 text-ink-faint">
            © Все права защищены 2010—{{ year }}
          </p>

          <div v-if="marketplaces.length" class="flex items-center gap-4">
            <span class="text-[12px] leading-4 text-ink-faint">Мы на маркетплейсах</span>
            <ul class="flex items-center gap-0.5 lg:gap-0">
              <li v-for="place in marketplaces" :key="place.type" class="lg:-ml-1 lg:first:ml-0">
                <a
                  :href="place.url"
                  target="_blank"
                  rel="noopener nofollow"
                  :aria-label="`LETTA на ${place.name}`"
                  class="block rounded-full p-1 transition-transform hover:-translate-y-0.5 lg:p-0"
                >
                  <img
                    :src="MARKETPLACE_LOGOS[place.type]"
                    alt=""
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
