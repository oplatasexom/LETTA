<script setup lang="ts">
import { IconPartnership, IconPersonal, IconSales } from '#components'

const modal = useModal()

const cards = [
  {
    icon: IconPersonal,
    title: 'Персональный подход',
    text: 'Личный менеджер который всегда на связи, следит за каждым заказом, дает рекомендации и уникальные условия',
  },
  {
    icon: IconSales,
    title: 'Ходовые товары всегда в наличии',
    text: 'Несколько фабрик и оптимизация хранения готовых изделий позволяют нам оперативно отгружать любые заказы',
  },
  {
    icon: IconPartnership,
    title: 'Поддерживаем партнеров',
    text: 'Личный менеджер который всегда на связи, следит за каждым заказом, дает рекомендации и уникальные условия',
  },
]
</script>

<template>
  <section class="relative isolate overflow-hidden bg-black py-12 lg:py-[102px]" aria-labelledby="cooperation-title">
    <img
      src="/images/decor/coop-bg.jpg"
      alt=""
      aria-hidden="true"
      class="absolute inset-0 -z-10 size-full object-cover opacity-70"
      loading="lazy"
      decoding="async"
    >

    <TheContainer>
      <div class="flex flex-col gap-10 lg:gap-13">
        <div class="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
          <h2
            id="cooperation-title"
            class="max-w-[720px] text-[26px] leading-[32px] font-semibold text-white lg:text-[38px] lg:leading-[44px]"
          >
            Мы предлагаем сотрудничество на постоянной основе, поэтому гарантируем:
          </h2>

          <div class="flex flex-col gap-6 lg:w-[383px] lg:shrink-0 lg:gap-8">
            <p class="text-[16px] leading-[24px] text-white lg:text-[18px] lg:leading-[26px]">
              Специально для своих партнеров были созданы максимально выгодные условия.
            </p>
            <UiButton rounded="xs" class="whitespace-nowrap max-xs:px-3 sm:self-start" @click="modal.open('price-list')">
              Получить оптовый прайс-лист
              <IconArrowRight class="size-[18px]" />
            </UiButton>
          </div>
        </div>

        <ul class="grid gap-[70px] pt-[75px] sm:grid-cols-2 lg:grid-cols-3 lg:gap-[29px]">
          <li v-for="card in cards" :key="card.title" class="relative">
            <span class="absolute -top-[75px] left-1/2 grid size-[150px] -translate-x-1/2 place-items-center rounded-full bg-white text-brand">
              <component :is="card.icon" class="size-13" />
            </span>
            <div class="flex h-full flex-col gap-4 rounded-xs bg-white px-8 pt-[90px] pb-10 lg:px-13 lg:pt-[112px] lg:pb-[72px]">
              <h3 class="text-[22px] leading-[26px] font-semibold text-ink">
                {{ card.title }}
              </h3>
              <p class="text-[16px] leading-[22px] text-ink-muted">
                {{ card.text }}
              </p>
            </div>
          </li>
        </ul>
      </div>
    </TheContainer>
  </section>
</template>
