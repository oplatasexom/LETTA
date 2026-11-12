<script setup lang="ts">

defineProps<{ description: string }>()

const TABS = [
  { id: 'description', label: 'Описание' },
  { id: 'ordering', label: 'Как заказать' },
  { id: 'delivery', label: 'Доставка' },
] as const

type TabId = typeof TABS[number]['id']

const active = ref<TabId>('description')

const CONTENT: Record<Exclude<TabId, 'description'>, string> = {
  ordering: 'Розничный заказ оформляется на наших витринах маркетплейсов — '
    + 'там же видны наличие, сроки и итоговая цена. Оптовым покупателям '
    + 'и партнёрам мы отгружаем напрямую с производства: оставьте заявку '
    + 'на сайте, менеджер свяжется, уточнит объём и пришлёт прайс-лист '
    + 'с условиями для вашего региона.',
  delivery: 'Розничные заказы доставляют маркетплейсы — сроки и стоимость '
    + 'рассчитываются при оформлении. Оптовые отгрузки идут транспортными '
    + 'компаниями напрямую с производства; условия по вашему региону '
    + 'подскажет менеджер при подтверждении заказа.',
}
</script>

<template>
  <div class="flex flex-col gap-8">
    <div role="tablist" class="flex flex-wrap gap-6 lg:gap-8">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="active === tab.id"
        :aria-controls="`tabpanel-${tab.id}`"
        class="flex flex-col gap-[3px] pb-px text-[14px] leading-[22px] font-semibold tracking-[0.28px] uppercase transition-colors"
        :class="active === tab.id ? 'text-brand' : 'text-ink hover:text-brand'"
        @click="active = tab.id"
      >
        {{ tab.label }}
        <span
          class="h-px w-full transition-colors"
          :class="active === tab.id ? 'bg-brand/20' : 'bg-transparent'"
          aria-hidden="true"
        />
      </button>
    </div>

    <div
      v-for="tab in TABS"
      :id="`tabpanel-${tab.id}`"
      :key="tab.id"
      role="tabpanel"
      :hidden="active !== tab.id"
    >
      <p class="text-[16px] leading-6 text-ink-strong">
        {{ tab.id === 'description' ? description : CONTENT[tab.id as Exclude<TabId, 'description'>] }}
      </p>
    </div>
  </div>
</template>
