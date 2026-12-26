<script setup lang="ts">
import type { components } from '#shared/types/api'

defineProps<{
  items: NonNullable<components['schemas']['Product']['attributes']>
  colors?: components['schemas']['ColorOption'][]
}>()
</script>

<template>
  <dl class="flex flex-col gap-4">
    <div v-for="item in items" :key="item.name" class="flex items-baseline gap-3">
      <dt class="min-w-0 wrap-anywhere text-[16px] leading-[22px] text-ink-muted">
        {{ item.name }}
      </dt>
      <span class="min-w-6 flex-1 translate-y-[-4px] border-b border-[#cecece]" aria-hidden="true" />
      <dd class="min-w-0 wrap-anywhere text-right text-[16px] leading-[22px] text-ink">
        {{ item.value }}
      </dd>
    </div>

    <div v-if="colors?.length" class="flex items-baseline gap-3">
      <dt class="min-w-0 wrap-anywhere text-[16px] leading-[22px] text-ink-muted">
        Цвет
      </dt>
      <span class="min-w-6 flex-1 translate-y-[-4px] border-b border-[#cecece]" aria-hidden="true" />
      <dd class="flex flex-wrap items-center justify-end gap-3">
        <span
          v-for="color in colors"
          :key="color.code"
          class="block size-[23px] rounded-full border border-black/10"
          :style="{ backgroundColor: color.hex }"
          :title="color.name"
          :aria-label="color.name"
          role="img"
        />
      </dd>
    </div>
  </dl>
</template>
