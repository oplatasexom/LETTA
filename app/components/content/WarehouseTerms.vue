<script setup lang="ts">

const TERMS = [
  {
    id: 'storage',
    title: 'Стоимость хранения',
    text: 'Стоимость хранения 1-го паллета в день 30 рублей (стоимость хранения '
      + 'товара на WB 55 рублей в день за паллет по стандартному коэффициенту)',
  },
  {
    id: 'fbs',
    title: 'Отгрузки со склада продавца',
    text: 'Вы можете отгружать и торговать по схеме FBS (отгрузки со склада '
      + 'продавца), пользуясь услугами нашего склада',
  },
]
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="text-[18px] leading-7 text-ink lg:text-[20px] lg:leading-[26px]">
      Вы можете делать регулярные поставки с наших складов, вместе с нами
      на выгодных условиях
    </p>

    <!--
      В макете карточки стыкуются встык (зазор −1), чтобы общая граница была
      одной линией. Здесь это отрицательный отступ у второй карточки, а не
      наложение: линия не задваивается и при переносе ничего не съезжает.
    -->
    <ul class="flex flex-col lg:flex-row">
      <li
        v-for="(item, index) in TERMS"
        :key="item.id"
        class="flex flex-1 flex-col gap-8 border border-line p-8 lg:p-13"
        :class="index === 0
          ? 'rounded-t-sm lg:rounded-l-sm lg:rounded-tr-none'
          : '-mt-px rounded-b-sm lg:mt-0 lg:-ml-px lg:rounded-r-sm lg:rounded-bl-none'"
      >
        <IconSales v-if="item.id === 'storage'" class="size-[72px] shrink-0 text-line" />
        <IconFactory v-else class="size-[72px] shrink-0 text-line" />

        <div class="flex flex-col gap-4">
          <h3 class="text-[22px] leading-7 font-semibold text-ink lg:text-[28px] lg:leading-[34px]">
            {{ item.title }}
          </h3>
          <p class="text-[16px] leading-[22px] text-ink">
            {{ item.text }}
          </p>
        </div>
      </li>
    </ul>
  </div>
</template>
