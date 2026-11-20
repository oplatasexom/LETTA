<script setup lang="ts">
import { formatKopecks, kopecksToRubles } from '#shared/utils/money'

const props = defineProps<{
  min: number
  max: number
  valueMin?: number
  valueMax?: number
}>()

const emit = defineEmits<{ change: [min: number | undefined, max: number | undefined] }>()

const STEP = 100

const boundMin = computed(() => kopecksToRubles(props.min))
const boundMax = computed(() => kopecksToRubles(props.max))

const from = ref(boundMin.value)
const to = ref(boundMax.value)

watchEffect(() => {
  from.value = props.valueMin !== undefined ? kopecksToRubles(props.valueMin) : boundMin.value
  to.value = props.valueMax !== undefined ? kopecksToRubles(props.valueMax) : boundMax.value
})

function clampFrom(value: number) {
  from.value = Math.min(Math.max(value, boundMin.value), to.value)
}
function clampTo(value: number) {
  to.value = Math.max(Math.min(value, boundMax.value), from.value)
}

function commit() {
  emit(
    'change',
    from.value > boundMin.value ? from.value * 100 : undefined,
    to.value < boundMax.value ? to.value * 100 : undefined,
  )
}

const span = computed(() => Math.max(1, boundMax.value - boundMin.value))
const percentFrom = computed(() => ((from.value - boundMin.value) / span.value) * 100)
const percentTo = computed(() => ((to.value - boundMin.value) / span.value) * 100)

/** Ползунок бессмысленен, когда в выдаче все товары по одной цене. */
const hasRange = computed(() => boundMax.value > boundMin.value)

function onInput(event: Event, side: 'from' | 'to') {
  const value = Number((event.target as HTMLInputElement).value)
  if (side === 'from') clampFrom(value)
  else clampTo(value)
}

function onFieldInput(event: Event, side: 'from' | 'to') {
  const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '')
  const value = digits ? Number(digits) : (side === 'from' ? boundMin.value : boundMax.value)
  if (side === 'from') clampFrom(value)
  else clampTo(value)
}

const thumbClass = 'pointer-events-none absolute inset-x-0 top-0 h-7 w-full appearance-none bg-transparent '
  + '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-7 [&::-webkit-slider-thumb]:appearance-none '
  + '[&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white '
  + '[&::-webkit-slider-thumb]:shadow-card [&::-webkit-slider-thumb]:active:cursor-grabbing '
  + '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-7 [&::-moz-range-thumb]:cursor-grab '
  + '[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white '
  + '[&::-moz-range-thumb]:shadow-card'
</script>

<template>
  <div class="flex flex-col gap-5">
    <div v-if="hasRange" class="relative h-7">
      <div class="absolute top-1/2 right-3.5 left-3.5 h-[3px] -translate-y-1/2 rounded-full bg-track" />
      <div
        class="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-brand"
        :style="{
          left: `calc(0.875rem + ${percentFrom}% - ${percentFrom / 100} * 1.75rem)`,
          right: `calc(0.875rem + ${100 - percentTo}% - ${(100 - percentTo) / 100} * 1.75rem)`,
        }"
      />

      <input
        :value="from"
        type="range"
        :min="boundMin"
        :max="boundMax"
        :step="STEP"
        :class="thumbClass"
        aria-label="Цена от"
        :aria-valuetext="formatKopecks(from * 100)"
        @input="onInput($event, 'from')"
        @change="commit"
      >
      <input
        :value="to"
        type="range"
        :min="boundMin"
        :max="boundMax"
        :step="STEP"
        :class="thumbClass"
        aria-label="Цена до"
        :aria-valuetext="formatKopecks(to * 100)"
        @input="onInput($event, 'to')"
        @change="commit"
      >
    </div>

    <div class="flex flex-col gap-2">
      <label
        v-for="side in (['from', 'to'] as const)"
        :key="side"
        class="flex h-[38px] items-center gap-1.5 rounded-sm border border-control px-2 text-[14px] leading-5 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand"
      >
        <span class="shrink-0 text-placeholder">{{ side === 'from' ? 'от' : 'до' }}</span>
        <input
          :value="side === 'from' ? from : to"
          type="text"
          inputmode="numeric"
          class="w-full min-w-0 bg-transparent text-ink-strong outline-none"
          :aria-label="side === 'from' ? 'Цена от, рублей' : 'Цена до, рублей'"
          @input="onFieldInput($event, side)"
          @change="commit"
          @keydown.enter.prevent="commit"
        >
        <span class="shrink-0 text-placeholder">₽</span>
      </label>
    </div>
  </div>
</template>
