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
  ogType: 'website',

  ogImage: '/og/default.jpg',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Интерьер с мебелью LETTA',
  twitterCard: 'summary_large_image',
})

useSchemaOrg([
  defineOrganization({
    name: 'LETTA',
    description: 'Производитель корпусной мебели: прихожие, спальни, гостиные, детская мебель.',
    logo: '/images/decor/hero-circle.webp',
    telephone: '+7 953 577 03 04',
    address: {
      addressCountry: 'RU',
      addressLocality: 'Нижний Новгород',
    },
  }),
  defineWebSite({ name: 'LETTA' }),
  defineWebPage(),
])
</script>

<template>
  <div>
    <HeroSection :slides="slides" />

    <div class="mt-10 lg:mt-[72px]">
      <PhotoMarquee :items="showcase" />
    </div>

    <div class="mt-8 lg:mt-[72px]">
      <AdvantagesSection />
    </div>

    <div class="mt-10 lg:mt-[72px]">
      <CategoriesSection />
    </div>

    <div class="mt-10 lg:mt-[72px]">
      <ReviewsSection />
    </div>

    <div class="mt-10 lg:mt-[102px]">
      <AboutSection />
    </div>

    <div class="mt-10 lg:mt-[102px]">
      <FaqSection />
    </div>

    <div class="mt-10 lg:mt-[102px]">
      <CooperationSection />
    </div>

    <div class="mt-10 lg:mt-[65px]">
      <SeoTextSection />
    </div>
  </div>
</template>
