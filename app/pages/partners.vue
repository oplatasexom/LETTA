<script setup lang="ts">

const OFFERS = [
  'Экспертная поддержка в выборе ниши и товаров для торговли — мы сами продаём на площадках, готовы поделиться своим опытом в развитии и работе',
  'Товары по лучшим ценам — у нас собственное производство, также мы сотрудничаем со всеми крупными фабриками страны',
  'Полный комплекс работ с маркетплейсами, включая создание кабинета, разработку и создание карточек товаров, работу с поставками и аналитику по площадкам',
  'Работая с нами, вы можете на лучших условиях закупать товары на самых крупных фабриках',
  'Выстроенная система работы с заказами и логистикой',
  'Несколько складов с возможностью хранения и продажи',
  'Актуальный (трендовый) ассортимент продукции: мы как селлеры и производители знаем, что пользуется спросом на рынке',
  'Экспертность и возможность торговать на всех крупных маркетплейсах',
]

const FORMATS = [
  {
    title: 'Формат максимум',
    text: 'Открытие юрлица, полное ведение маркетплейсов: заведение кабинетов, '
      + 'создание карточек, управление продажами и сопутствующая работа. Вы выступаете '
      + 'в роли партнёра, платя фиксированную плату за ведение и процент с продаж. '
      + 'Вся работа на нас, вы оплачиваете аккаунтинг и роялти — в тариф уже включён '
      + 'полный комплекс действий по настройке и ведению кабинетов МП. Среднее время '
      + 'на запуск и раскрутку кабинетов 1–3 месяца, после средняя маржинальная '
      + 'прибыль товара 17%.',
  },
  {
    title: 'Формат оптиум',
    text: 'Ведение кабинетов за вас, закупка товара проводится через нас. При '
      + 'необходимости мы берём часть работы на себя — например, вы пользуетесь '
      + 'нашими складами для отгрузки либо мы создаём для вас контент.',
  },
  {
    title: 'Формат мини',
    text: 'Полное ведение и работа с кабинетами на вас, мы выступаем как партнёр '
      + 'в закупке товара.',
  },
]

const ECONOMICS = [
  { label: 'Объём вложения в товар', value: '4 537 882 ₽' },
  { label: 'Комиссия МП', value: '3 234 263 ₽' },
  { label: 'Наша комиссия в 2%', value: '184 821 ₽' },
  { label: 'Аккаунтинг в месяц', value: '25 000 ₽' },
  { label: 'Прибыль одного селлера', value: '796 919 ₽' },
]

const WHOLESALE = [
  { title: 'Мы предлагаем', items: ['Отсрочка платежа', 'Услуги логистики', 'Контент на выгодных условиях'] },
  { title: 'Оплата', items: ['Безналичный расчёт', 'Отсрочка платежа для постоянных партнёров'] },
  { title: 'Доставка', items: ['Помогаем организовать логистику', 'Доставка любой ТК РФ', 'Самовывоз'] },
]

useSeoMeta({
  title: 'Сотрудничество и дизайн интерьера',
  description:
    'Условия сотрудничества с фабрикой LETTA: форматы работы на маркетплейсах, '
    + 'склады и логистика, оптовые поставки. Приглашаем дизайнеров, архитекторов '
    + 'и декораторов к взаимовыгодному сотрудничеству.',
})
</script>

<template>
  <div class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'Сотрудничество' },
      ]"
    />

    <TheContainer>
      <section id="designers" class="relative overflow-hidden rounded-sm scroll-mt-24">
        <NuxtImg
          src="/images/partners-long/partners-long-1.jpg"
          alt="Мебель LETTA в интерьере"
          :width="1200"
          :height="700"
          sizes="343px lg:1200px"
          loading="eager"
          fetchpriority="high"
          class="h-[420px] w-full object-cover lg:h-[700px]"
        />

        <div class="inset-x-8 bottom-8 rounded-sm bg-black/75 p-6 text-white lg:absolute lg:w-[676px] lg:p-13">
          <h1 class="text-[32px] leading-[38px] font-semibold lg:text-[52px] lg:leading-[60px]">
            Как начать сотрудничество
          </h1>
          <p class="mt-4 text-[16px] leading-6">
            Приглашаем к взаимовыгодному сотрудничеству креативных дизайнеров,
            архитекторов и декораторов — всех, кто сделал дизайн интерьера
            своим призванием
          </p>
        </div>
      </section>

      <section class="mt-12 flex flex-col gap-8 lg:mt-[72px] lg:gap-10" aria-labelledby="offer-title">
        <h2 id="offer-title" class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]">
          Наше предложение
        </h2>

        <ul class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <li
            v-for="(offer, index) in OFFERS"
            :key="offer"
            class="relative overflow-hidden rounded-sm bg-surface-muted px-8 pt-[90px] pb-13"
          >
            <span
              class="pointer-events-none absolute top-6 left-6 text-[140px] leading-[100px] font-semibold tracking-[-1.4px] text-ink/5 select-none"
              aria-hidden="true"
            >{{ index + 1 }}</span>

            <p class="relative text-[18px] leading-[26px] text-ink">
              {{ offer }}
            </p>
          </li>
        </ul>
      </section>

      <section class="mt-12 flex flex-col gap-8 lg:mt-[72px]" aria-labelledby="formats-title">
        <h2 id="formats-title" class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]">
          Формат сотрудничества
        </h2>

        <ul class="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          <li
            v-for="format in FORMATS"
            :key="format.title"
            class="flex flex-col gap-4 rounded-sm bg-surface-muted p-8"
          >
            <h3 class="text-[22px] leading-7 font-semibold text-ink lg:text-[26px] lg:leading-8">
              {{ format.title }}
            </h3>
            <p class="text-[18px] leading-[26px] text-ink">
              {{ format.text }}
            </p>
          </li>
        </ul>
      </section>
    </TheContainer>

    <section class="relative mt-12 overflow-hidden bg-[#202020] lg:mt-[72px]" aria-labelledby="warehouse-title">
      <NuxtImg
        src="/images/partners-long/partners-long-4.jpg"
        alt="Склад LETTA"
        :width="1920"
        :height="780"
        sizes="768px lg:1280px xl:1600px"
        densities="1"
        loading="lazy"
        class="absolute inset-0 size-full object-cover opacity-95"
      />

      <TheContainer class="relative py-16 lg:py-[102px]">
        <div class="rounded-sm bg-black/75 p-6 text-white lg:w-[676px] lg:p-13">
          <h2 id="warehouse-title" class="text-[32px] leading-[38px] font-semibold lg:text-[52px] lg:leading-[60px]">
            Склад и логистика
          </h2>
          <p class="mt-4 text-[16px] leading-6">
            У нас несколько складов, 2 из которых находятся в Пензе и Нижнем
            Новгороде. Мы предоставляем полный цикл — хранение, этикирование
            и отгрузка товаров по всем правилам МП по России и СНГ.
          </p>
        </div>
      </TheContainer>
    </section>

    <TheContainer>
      <div class="mt-12 lg:mt-[72px]">
        <WarehouseTerms />
      </div>

      <section class="mt-12 flex flex-col gap-8 lg:mt-[72px]" aria-labelledby="economics-title">
        <h2 id="economics-title" class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]">
          Экономика направления
        </h2>

        <div class="flex flex-col gap-8 rounded-sm bg-surface-muted p-8 lg:p-13">
          <div class="flex flex-col gap-5">
            <p class="max-w-[409px] text-[18px] leading-[26px] text-ink">
              Совокупный оборот, на который можно выйти при покупке полного
              перечня товаров
            </p>
            <p class="text-[32px] leading-10 font-semibold text-ink-faint lg:text-[40px]">
              4 537 882 ₽
            </p>
          </div>

          <dl class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div v-for="item in ECONOMICS" :key="item.label" class="flex flex-col gap-2">
              <dt class="text-[18px] leading-6 font-semibold text-ink lg:text-[24px] lg:leading-8">
                {{ item.label }}
              </dt>
              <dd class="text-[22px] leading-7 font-semibold text-brand lg:text-[28px] lg:leading-[34px]">
                {{ item.value }}
              </dd>
            </div>
          </dl>

          <ul class="flex flex-col gap-2 text-[18px] leading-[26px] text-ink-muted">
            <li>Целевая маржинальная прибыль с одного товара — 17,5% в месяц</li>
            <li>На создание и развитие кабинета требуется в среднем 1–3 месяца</li>
          </ul>

          <p class="text-[14px] leading-5 text-placeholder">
            Расчёт приведён для примера по конкретному товарному портфелю
            и не является публичной офертой или гарантией дохода.
          </p>
        </div>
      </section>

      <section class="mt-12 flex flex-col gap-8 lg:mt-[72px]" aria-labelledby="wholesale-title">
        <div class="flex flex-col gap-4">
          <h2 id="wholesale-title" class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]">
            Оптовым покупателям
          </h2>
          <p class="text-[18px] leading-[26px] text-ink">
            Группа компаний ЛЕТТА предлагает своим партнёрам выгодные условия
            сотрудничества, регулярные акции и скидки от объёма. В нашем
            ассортименте более 250 моделей мебели, для каждой доступны различные
            варианты цветовых исполнений.
          </p>
        </div>

        <ul class="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          <li
            v-for="block in WHOLESALE"
            :key="block.title"
            class="flex flex-col gap-4 rounded-sm border border-line p-8"
          >
            <h3 class="text-[22px] leading-7 font-semibold text-ink lg:text-[26px] lg:leading-8">
              {{ block.title }}
            </h3>
            <ul class="flex flex-col gap-2 text-[18px] leading-[26px] text-ink-muted">
              <li v-for="entry in block.items" :key="entry">
                {{ entry }}
              </li>
            </ul>
          </li>
        </ul>
      </section>

      <section
        class="relative mt-12 lg:mt-[72px] lg:grid lg:grid-cols-[790fr_513fr] lg:items-center"
        aria-labelledby="partners-form-title"
      >
        <NuxtImg
          src="/images/partners-long/partners-long-5.jpg"
          alt="Производство мебели LETTA"
          :width="790"
          :height="690"
          sizes="343px lg:790px"
          loading="lazy"
          class="h-[280px] w-full rounded-sm object-cover lg:h-[690px]"
        />

        <div class="-mt-8 mx-4 flex flex-col gap-6 rounded-sm bg-white p-6 shadow-card lg:-ml-[103px] lg:mt-0 lg:mr-0 lg:gap-10 lg:p-13">
          <h2 id="partners-form-title" class="text-[26px] leading-8 font-semibold text-ink lg:text-[34px] lg:leading-10">
            Получите на почту индивидуальные условия сотрудничества
          </h2>

          <LeadForm type="dealer" layout="stacked" rounded="xs" :extra-fields="['email']" />
        </div>
      </section>
    </TheContainer>
  </div>
</template>
