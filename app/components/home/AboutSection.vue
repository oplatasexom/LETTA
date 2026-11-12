<script setup lang="ts">

const gallery = [
  { src: '/images/about/hero.jpg', alt: 'Форматно-раскроечный станок на производстве мебели LETTA' },
  { src: '/images/about/gallery-1.jpg', alt: 'Склад готовых деталей корпусной мебели' },
  { src: '/images/about/gallery-2.jpg', alt: 'Линия обработки плитных материалов' },
  { src: '/images/about/gallery-3.jpg', alt: 'Раскрой ЛДСП на производстве LETTA' },
  { src: '/images/about/gallery-4.jpg', alt: 'Кромкооблицовочный станок в работе' },
  { src: '/images/about/gallery-5.jpg', alt: 'Упаковка готовых изделий на складе' },
  { src: '/images/about/gallery-6.jpg', alt: 'Сотрудник фабрики за сборкой мебели' },
]

const activeIndex = ref(0)
const active = computed(() => gallery[activeIndex.value]!)
</script>

<template>
  <TheContainer as="section" aria-labelledby="about-title">
    <div class="flex flex-col gap-8 lg:gap-13">
      <div class="flex flex-col gap-4 lg:flex-row lg:gap-[72px]">
        <h2
          id="about-title"
          class="shrink-0 text-[28px] leading-[34px] font-semibold text-ink lg:w-[220px] lg:text-[40px] lg:leading-[48px]"
        >
          О нас
        </h2>
        <p class="text-[18px] leading-[26px] text-ink lg:text-[20px] lg:leading-[28px]">
          Мы создаем продукт, который сочетает в себе функциональность, эстетику
          и качество. Наша команда дизайнеров тщательно продумывает каждую деталь,
          чтобы покупатель радовался долгие годы. Создавая мебель, мы вдохновляемся
          самыми разными трендами и стилями в дизайне. Каждый ваш посетитель найдет
          в нашем ассортименте что-то индивидуальное для себя!
        </p>
      </div>

      <div class="flex flex-col gap-4 lg:gap-5">
        <NuxtImg
          :key="active.src"
          :src="active.src"
          :alt="active.alt"
          :width="1200"
          :height="674"
          sizes="343px lg:1200px"
          loading="lazy"
          class="aspect-[343/220] w-full rounded-sm bg-surface-muted object-cover lg:aspect-[1200/674]"
        />

        <ul class="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:gap-5">
          <li v-for="(shot, index) in gallery" :key="shot.src">
            <button
              type="button"
              class="block w-full overflow-hidden rounded-sm bg-surface-muted transition-opacity"
              :class="index === activeIndex ? 'ring-2 ring-brand' : 'opacity-80 hover:opacity-100'"
              :aria-label="`Показать: ${shot.alt}`"
              :aria-pressed="index === activeIndex"
              @click="activeIndex = index"
            >
              <NuxtImg
                :src="shot.src"
                alt=""
                aria-hidden="true"
                :width="184"
                :height="120"
                loading="lazy"
                class="aspect-[184/120] w-full object-cover"
              />
            </button>
          </li>
        </ul>
      </div>
    </div>
  </TheContainer>
</template>
