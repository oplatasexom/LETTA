<script setup lang="ts">

defineProps<{ hasFilters: boolean }>()

const emit = defineEmits<{ reset: [] }>()
</script>

<template>
  <div class="flex flex-col items-center gap-4 rounded-sm bg-surface-muted px-6 py-16 text-center">
    <p class="text-[20px] leading-[26px] font-semibold text-ink">
      Ничего не нашлось
    </p>

    <p class="max-w-[420px] text-[16px] leading-6 text-ink-muted">
      <template v-if="hasFilters">
        По выбранным фильтрам товаров нет. Попробуйте снять часть условий —
        или запросите прайс-лист, в нём весь ассортимент.
      </template>
      <template v-else>
        В этом разделе пока нет товаров. Запросите прайс-лист — пришлём
        актуальный ассортимент и цены.
      </template>
    </p>

    <UiButton v-if="hasFilters" variant="secondary" @click="emit('reset')">
      Сбросить фильтры
    </UiButton>
  </div>
</template>
