<script setup lang="ts">
const { data: slidesData } = await useApiData('/slides')
const { data: showcaseData } = await useApiData('/showcase')

const slides = computed(() => slidesData.value?.items ?? [])
const showcase = computed(() => showcaseData.value?.items ?? [])

useSeoMeta({
  title: 'Мебель российского производства оптом и в розницу',
  description:
    'LETTA — недорогая, качественная и практичная мебель собственного производства: '
    + '17 фабрик в России, 80 000 продаж ежемесячно, более 500 000 положительных отзывов. '
    + 'Станьте партнёром и получите прайс-лист.',
})
</script>

<template>
  <div class="pb-[52px] lg:pb-[102px]">
    <HeroSection :slides="slides" />

    <!-- всё ниже первого экрана гидратируется, когда до него доскроллят -->
    <div class="mt-10 lg:mt-[72px]">
      <LazyPhotoMarquee :items="showcase" hydrate-on-visible />
    </div>

    <div class="mt-8 lg:mt-[72px]">
      <LazyAdvantagesSection hydrate-on-visible />
    </div>

    <div class="mt-10 lg:mt-[72px]">
      <LazyCategoriesSection hydrate-on-visible />
    </div>

    <div class="mt-10 lg:mt-[72px]">
      <LazyReviewsSection hydrate-on-visible />
    </div>

    <div class="mt-10 lg:mt-[102px]">
      <LazyAboutSection hydrate-on-visible />
    </div>

    <div class="mt-10 lg:mt-[102px]">
      <LazyFaqSection hydrate-on-visible />
    </div>

    <div class="mt-10 lg:mt-[102px]">
      <LazyCooperationSection hydrate-on-visible />
    </div>

    <div class="mt-10 lg:mt-[65px]">
      <LazySeoTextSection hydrate-on-visible />
    </div>
  </div>
</template>
