<script setup lang="ts">
const { data: settings } = await useApiData('/site-settings')

const phone = computed(() => settings.value?.phone)
const marketplaces = computed(() => settings.value?.marketplaces ?? [])

useSeoMeta({
  title: 'Контакты',
  description:
    'Контакты мебельной фабрики LETTA: телефон отдела продаж, почта для оптовых '
    + 'обращений и ссылки на витрины маркетплейсов для розничных покупателей.',
})

// Только в скобках: на клиенте модуль вырезает вызов, и if без скобок съедает шаблон страницы
if (import.meta.server) {
  useSchemaOrg([defineWebPage({ '@type': 'ContactPage' })])
}
</script>

<template>
  <div class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'Контакты' },
      ]"
    />

    <TheContainer>
      <h1 class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]">
        Контакты
      </h1>

      <div class="mt-8 flex flex-col gap-8">
        <div class="grid grid-cols-1 gap-8 lg:grid-cols-[655fr_513fr]">
          <section
            class="flex flex-col gap-6 rounded-sm bg-surface-muted p-6 lg:flex-row lg:items-center lg:gap-4 lg:p-8"
            aria-labelledby="retail-title"
          >
            <div class="flex min-w-0 flex-1 flex-col gap-4">
              <h2 id="retail-title" class="text-[20px] leading-[26px] font-semibold text-ink lg:text-[24px] lg:leading-8">
                Для розничных покупателей
              </h2>
              <p class="text-[16px] leading-6 text-[#303030]">
                <template v-if="marketplaces.length">
                  Выберите маркетплейс, чтобы перейти на витрину LETTA.
                </template>
                <template v-else>
                  Выберите мебель в <NuxtLink class="text-brand underline" to="/catalog">каталоге</NuxtLink>.
                  По вопросам покупки свяжитесь с отделом продаж.
                </template>
              </p>
            </div>

            <ul v-if="marketplaces.length" class="flex shrink-0 items-center">
              <li v-for="place in marketplaces" :key="place.type" class="-ml-1 first:ml-0">
                <a
                  :href="place.url"
                  target="_blank"
                  rel="noopener nofollow"
                  class="block rounded-full ring-white transition-transform hover:scale-105 hover:ring-2 focus-visible:ring-2"
                  :aria-label="`Товары LETTA на ${place.name}`"
                >
                  <img
                    :src="MARKETPLACE_LOGOS[place.type]"
                    :alt="place.name"
                    width="52"
                    height="52"
                    loading="lazy"
                    class="size-13 rounded-full"
                  >
                </a>
              </li>
            </ul>
          </section>

          <section
            class="flex flex-col gap-4 rounded-sm bg-surface-muted p-6 lg:p-8"
            aria-labelledby="wholesale-title"
          >
            <h2 id="wholesale-title" class="text-[20px] leading-[26px] font-semibold text-ink lg:text-[24px] lg:leading-8">
              Для оптовиков
            </h2>

            <div class="flex flex-col gap-5 sm:flex-row sm:gap-[22px] lg:flex-col xl:flex-row">
              <a
                v-if="phone"
                :href="`tel:${phone.e164}`"
                class="group flex items-center gap-3"
              >
                <span class="grid size-12 shrink-0 place-items-center rounded-full bg-white text-brand">
                  <IconPhone class="size-[22px]" />
                </span>
                <span class="flex flex-col gap-1.5">
                  <span class="text-[12px] leading-4 text-placeholder">
                    {{ settings?.workingHours ?? 'Отдел продаж' }}
                  </span>
                  <span class="text-[18px] leading-[22px] font-semibold whitespace-nowrap text-ink transition-colors group-hover:text-brand">
                    {{ phone.formatted }}
                  </span>
                </span>
              </a>

              <a
                v-if="settings?.emailWholesale"
                :href="`mailto:${settings.emailWholesale}`"
                class="group flex items-center gap-3"
              >
                <span class="grid size-12 shrink-0 place-items-center rounded-full bg-white text-brand">
                  <IconMail class="size-[22px]" />
                </span>
                <span class="flex flex-col gap-1.5">
                  <span class="text-[12px] leading-4 text-placeholder">E-mail</span>
                  <span class="text-[18px] leading-[22px] font-semibold text-ink transition-colors group-hover:text-brand">
                    {{ settings.emailWholesale }}
                  </span>
                </span>
              </a>
            </div>
          </section>
        </div>

        <div class="relative lg:photo-form-grid">
          <NuxtImg
            src="/images/contacts/contacts-4.jpg"
            alt="Производство мебели LETTA"
            :width="790"
            :height="790"
            sizes="343px lg:790px"
            loading="lazy"
            class="aspect-square w-full rounded-sm object-cover"
          />

          <section
            class="relative -mt-8 mx-4 flex flex-col gap-6 rounded-sm bg-white p-6 shadow-card lg:-ml-[103px] lg:mt-0 lg:mr-0 lg:gap-10 lg:p-13"
            aria-labelledby="contact-form-title"
          >
            <div class="flex flex-col gap-2">
              <h2 id="contact-form-title" class="text-[26px] leading-8 font-semibold text-ink lg:text-[34px] lg:leading-10">
                Остались вопросы?
              </h2>
              <p class="text-[16px] leading-6 text-ink-muted">
                Напишите нам — мы всегда рады помочь вам!
              </p>
            </div>

            <LeadForm type="callback" layout="stacked" :extra-fields="['email', 'comment']" />
          </section>
        </div>
      </div>
    </TheContainer>
  </div>
</template>
