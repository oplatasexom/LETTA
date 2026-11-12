<script setup lang="ts">
const MILESTONES = [
  { year: '2006', text: 'Основание мебельной фабрики «Приволжская»' },
  { year: '2007', text: 'Старт цикла массового производства мебели' },
  { year: '2013', text: 'Старт выпуска серийной продукции' },
  { year: '2014', text: 'Открыт участок по производству мягкой мебели' },
  { year: '2014', text: 'На базе мебельной фабрики создана группа компаний «ЛЕТТА»' },
  { year: '2022', text: 'К контрактной сети ГК «ЛЕТТА» подключены первые 15 фабрик' },
  { year: '2022', text: 'Запущен цех по созданию мебели на металлокаркасе' },
  { year: '2022', text: 'Построен склад готовой продукции площадью более 2000 квадратных метров' },
  { year: '2023', text: 'Сеть контрактных производств расширена до 31 фабрики' },
]

const CERTIFICATES = [
  { src: '/images/about/about-2.jpg', alt: 'Диплом мебельной фабрики LETTA', wide: true },
  { src: '/images/about/about-3.jpg', alt: 'Сертификат соответствия продукции LETTA', wide: false },
  { src: '/images/about/about-4.jpg', alt: 'Сертификат качества продукции LETTA', wide: false },
  { src: '/images/about/about-5.jpg', alt: 'Сертификат LETTA', wide: false },
]

useSeoMeta({
  title: 'О компании',
  description:
    'Группа компаний LETTA — производитель мебели с 2006 года: сеть из 31 контрактной '
    + 'фабрики по России, собственное производство корпусной мебели и мебели на металлокаркасе.',
})

useSchemaOrg([
  defineOrganization({
    name: 'LETTA',
    foundingDate: '2006',
    description: 'Группа компаний LETTA — производитель корпусной мебели, сеть контрактных производств по России.',
  }),
])
</script>

<template>
  <div class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'О нас' },
      ]"
    />

    <TheContainer>
      <section class="relative overflow-hidden rounded-sm" aria-labelledby="mission-title">
        <NuxtImg
          src="/images/about/about-1.jpg"
          alt="Производство мебели LETTA"
          :width="1200"
          :height="700"
          sizes="343px lg:1200px"
          loading="eager"
          fetchpriority="high"
          class="h-[420px] w-full object-cover lg:h-[700px]"
        />

        <div class="inset-x-8 bottom-8 rounded-sm bg-black/75 p-6 text-white lg:absolute lg:w-[676px] lg:p-13">
          <h2 id="mission-title" class="sr-only">
            Миссия компании
          </h2>
          <p class="text-[16px] leading-6">
            В мире, где всё больше людей стремятся к индивидуальности, компания
            «ЛЕТТА» видит свою миссию в том, чтобы помочь каждому выразить себя
            через окружающее пространство. Мы верим, что мебель должна приносить
            радость, быть продолжением вашего внутреннего мира и отражать ваш
            характер. Именно поэтому мы делаем счастливую мебель для каждого дома.
          </p>
        </div>
      </section>

      <section class="mt-12 lg:mt-[72px]" aria-labelledby="history-title">
        <div class="flex flex-col gap-4">
          <h1
            id="history-title"
            class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]"
          >
            История компании LETTA
          </h1>
          <p class="text-[18px] leading-7 text-ink lg:text-[20px] lg:leading-7">
            Группа компаний LETTA — производитель мебели с большим опытом и широким
            ассортиментом. Мы управляем сетью контрактных производств по всей России,
            имеем прочные связи со всеми российскими производителями сырья для
            производства мебели и ежегодно увеличиваем собственные объёмы.
          </p>
        </div>

        <div class="mt-10 lg:mt-[72px]">
          <CompanyTimeline :items="MILESTONES" />
        </div>
      </section>

      <section
        class="mt-12 flex flex-col gap-6 rounded-xs border-[12px] border-surface-muted px-6 py-8 lg:mt-[72px] lg:gap-8 lg:px-[102px] lg:pt-13 lg:pb-[72px]"
        aria-labelledby="certificates-title"
      >
        <h2 id="certificates-title" class="text-[22px] leading-8 font-semibold text-ink lg:text-[24px] lg:leading-[34px]">
          Дипломы и сертификаты
        </h2>

        <ul class="flex flex-wrap items-center justify-center gap-6 lg:gap-8">
          <li v-for="certificate in CERTIFICATES" :key="certificate.src">
            <NuxtImg
              :src="certificate.src"
              :alt="certificate.alt"
              :width="certificate.wide ? 227 : 160"
              :height="certificate.wide ? 160 : 227"
              loading="lazy"
              class="w-auto object-contain"
              :class="certificate.wide ? 'h-[160px]' : 'h-[227px]'"
            />
          </li>
        </ul>
      </section>

      <section
        class="relative mt-12 lg:mt-[102px] lg:grid lg:grid-cols-[790fr_513fr] lg:items-center"
        aria-labelledby="about-form-title"
      >
        <NuxtImg
          src="/images/about/about-6.jpg"
          alt="Цех мебельного производства LETTA"
          :width="790"
          :height="690"
          sizes="343px lg:790px"
          loading="lazy"
          class="h-[280px] w-full rounded-sm object-cover lg:h-[690px]"
        />

        <div class="-mt-8 mx-4 flex flex-col gap-6 rounded-sm bg-white p-6 shadow-card lg:-ml-[103px] lg:mt-0 lg:mr-0 lg:gap-10 lg:p-13">
          <h2 id="about-form-title" class="text-[26px] leading-8 font-semibold tracking-[-0.68px] text-ink lg:text-[34px] lg:leading-10">
            Свяжитесь с нами
          </h2>

          <LeadForm type="callback" layout="stacked" rounded="xs" />
        </div>
      </section>
    </TheContainer>
  </div>
</template>
