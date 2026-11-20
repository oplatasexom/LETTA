<script setup lang="ts">
useSeoMeta({
  title: 'Доставка и оплата',
  description:
    'Склады LETTA в Пензе и Нижнем Новгороде: хранение, этикирование и отгрузка '
    + 'по правилам маркетплейсов, работа по схеме FBS, доставка оптовых заказов '
    + 'транспортными компаниями по России и СНГ.',
})
</script>

<template>
  <div class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'Доставка и оплата' },
      ]"
    />

    <TheContainer>
      <h1 class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]">
        Доставка и оплата
      </h1>

      <NuxtImg
        src="/images/delivery/delivery-1.jpg"
        alt="Склад готовой продукции LETTA"
        :width="1200"
        :height="520"
        sizes="343px lg:1200px"
        loading="eager"
        fetchpriority="high"
        class="mt-8 h-[220px] w-full rounded-sm object-cover lg:h-[520px]"
      />

      <section class="mt-12 flex flex-col gap-13 lg:mt-[52px]" aria-labelledby="marketplaces-title">
        <div class="flex flex-col gap-6">
          <h2 id="marketplaces-title" class="text-[24px] leading-[30px] font-semibold text-ink lg:text-[28px] lg:leading-[34px]">
            Для формата маркетплейсов
          </h2>
          <p class="text-[18px] leading-7 text-ink lg:text-[20px] lg:leading-8">
            У нас несколько складов, 2 из которых находятся в Пензе и Нижнем
            Новгороде, мы предоставляем полный цикл — хранение, этикирование
            и отгрузка товаров по всем правилам МП по России и СНГ.
          </p>
        </div>

        <WarehouseTerms />

        <div class="flex flex-col gap-6">
          <h2 class="text-[24px] leading-[30px] font-semibold text-ink lg:text-[28px] lg:leading-[34px]">
            Для оптовых покупателей
          </h2>
          <p class="text-[18px] leading-7 text-ink lg:text-[20px] lg:leading-[26px]">
            Помогаем организовать логистику с доставкой любой ТК РФ или самовывозом.
          </p>
        </div>
      </section>

      <!-- Фотография с наехавшей карточкой формы: 790 + 513 − 103 = 1200 -->
      <section
        class="relative mt-12 lg:mt-[72px] lg:grid lg:grid-cols-[790fr_513fr] lg:items-center"
        aria-labelledby="delivery-form-title"
      >
        <NuxtImg
          src="/images/delivery/delivery-2.jpg"
          alt="Отгрузка мебели LETTA со склада"
          :width="790"
          :height="690"
          sizes="343px lg:790px"
          loading="lazy"
          class="h-[280px] w-full rounded-sm object-cover lg:h-[690px]"
        />

        <div class="relative -mt-8 mx-4 flex flex-col gap-6 rounded-sm bg-white p-6 shadow-card lg:-ml-[103px] lg:mt-0 lg:mr-0 lg:gap-10 lg:p-13">
          <h2 id="delivery-form-title" class="text-[26px] leading-8 font-semibold text-ink lg:text-[34px] lg:leading-10">
            Получите на почту индивидуальные условия сотрудничества
          </h2>

          <LeadForm type="dealer" layout="stacked" rounded="xs" :extra-fields="['email']" />
        </div>
      </section>
    </TheContainer>
  </div>
</template>
