<script setup lang="ts">
defineProps<{ description: string }>()

const TABS = [
  { id: 'description', label: 'Описание' },
  { id: 'ordering', label: 'Как заказать' },
  { id: 'delivery', label: 'Доставка' },
] as const

type TabId = typeof TABS[number]['id']

const active = ref<TabId>('description')

// стрелки, Home и End по шаблону WAI-ARIA для вкладок: в порядке Tab только активная
function onKeydown(event: KeyboardEvent, index: number) {
  const last = TABS.length - 1
  const moves: Record<string, number> = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index === 0 ? last : index - 1,
    Home: 0,
    End: last,
  }
  const next = moves[event.key]
  if (next === undefined) return
  event.preventDefault()
  const tab = TABS[next]!
  active.value = tab.id
  document.getElementById(`tab-${tab.id}`)?.focus()
}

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
    <div role="tablist" aria-label="О товаре" class="flex flex-wrap gap-6 lg:gap-8">
      <button
        v-for="(tab, index) in TABS"
        :id="`tab-${tab.id}`"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="active === tab.id"
        :aria-controls="`tabpanel-${tab.id}`"
        :tabindex="active === tab.id ? 0 : -1"
        class="-my-2 flex flex-col gap-[3px] py-2 text-[14px] leading-[22px] font-semibold tracking-[0.28px] uppercase transition-colors"
        :class="active === tab.id ? 'text-brand' : 'text-ink hover:text-brand'"
        @click="active = tab.id"
        @keydown="onKeydown($event, index)"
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
      :aria-labelledby="`tab-${tab.id}`"
      tabindex="0"
      :hidden="active !== tab.id"
    >
      <p class="text-[16px] leading-6 text-ink-strong">
        {{ tab.id === 'description' ? description : CONTENT[tab.id as Exclude<TabId, 'description'>] }}
      </p>
    </div>
  </div>
</template>
