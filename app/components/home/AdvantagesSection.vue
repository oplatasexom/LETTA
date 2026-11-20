<script setup lang="ts">
import { IconFactory, IconFeedback, IconSales } from '#components'

const stats = [
  {
    icon: IconSales,
    value: '80 000',
    caption: 'Продаж мебели ежемесячно',
  },
  {
    icon: IconFactory,
    value: '17 фабрик',
    caption: 'В России: Нижний Новгород, Пенза, Брянск, Ижевск и др',
  },
  {
    icon: IconFeedback,
    value: '500 000+',
    caption: 'Положительных отзывов покупателей',
  },
]
</script>

<template>
  <TheContainer as="section" aria-labelledby="advantages-title">
    <!-- рядом с текстом цифрам хватает места только с xl, на lg они идут строкой под ним -->
    <div class="flex flex-col gap-13 lg:gap-10 xl:flex-row xl:gap-8">
      <div class="xl:w-[818px] xl:shrink-0">
        <h2
          id="advantages-title"
          class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]"
        >
          Мебель LETTA — продукт с высоким спросом
        </h2>

        <div class="mt-8 text-[18px] leading-[26px] text-ink lg:max-w-[754px] lg:text-[20px] lg:leading-[34px]">
          <p>
            С уходом ИКЕИ из России вопрос обустройства дома встал очень остро.
            Старые, необоснованно дорогие бренды не могут удовлетворить
            потребность в недорогой, но качественной и практичной мебели.
          </p>
          <!-- Отступ ровно в одну строку — как пустая строка в макете -->
          <p class="mt-[26px] lg:mt-[34px]">
            Поэтому мы запустили предложение для партнеров только в августе
            2024 года, поэтому вы можете стать самым первым представителем
            в своем городе!
          </p>
        </div>
      </div>

      <ul class="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:gap-8 xl:flex xl:min-w-0 xl:flex-1">
        <li
          v-for="(stat, index) in stats"
          :key="stat.value"
          class="flex gap-6"
          :class="index > 0 ? 'border-t border-divider pt-6 lg:border-0 lg:pt-0' : ''"
        >
          <component :is="stat.icon" class="size-[42px] shrink-0 text-brand" />
          <div class="flex flex-col gap-0.5">
            <p class="text-[34px] leading-[42px] font-semibold text-ink">
              {{ stat.value }}
            </p>
            <p class="text-[16px] leading-[22px] text-ink">
              {{ stat.caption }}
            </p>
          </div>
        </li>
      </ul>
    </div>
  </TheContainer>
</template>
