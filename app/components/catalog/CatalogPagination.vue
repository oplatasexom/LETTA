<script setup lang="ts">
const props = defineProps<{
  page: number
  totalPages: number
  hasMore: boolean
  loading?: boolean
  hrefFor: (page: number) => string
}>()

const emit = defineEmits<{ more: [], navigate: [page: number] }>()

const pages = computed(() => {
  const { page, totalPages } = props
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1)

  const around = new Set([1, totalPages, page, page - 1, page + 1])
  const visible = [...around].filter(value => value >= 1 && value <= totalPages).sort((a, b) => a - b)

  const result: (number | 'gap')[] = []
  for (const [index, value] of visible.entries()) {
    if (index > 0 && value - visible[index - 1]! > 1) result.push('gap')
    result.push(value)
  }
  return result
})

function go(event: MouseEvent, page: number) {
  event.preventDefault()
  emit('navigate', page)
}
</script>

<template>
  <div v-if="totalPages > 1 || hasMore" class="flex flex-col gap-6">
    <button
      v-if="hasMore"
      type="button"
      class="flex h-[52px] items-center justify-center gap-2.5 rounded-sm bg-surface-muted text-[16px] leading-5 text-brand-ink transition-colors hover:bg-divider disabled:opacity-60"
      :disabled="loading"
      @click="emit('more')"
    >
      <IconRefresh class="size-5" :class="loading ? 'animate-spin' : ''" />
      {{ loading ? 'Загружаем' : 'Показать еще' }}
    </button>

    <nav v-if="totalPages > 1" aria-label="Страницы каталога">
      <!-- у номеров кликабельна вся ячейка 41×42, как у текущей страницы; шаг между цифрами как в макете -->
      <ol class="flex flex-wrap items-center justify-center gap-x-2 gap-y-3">
        <li v-for="(item, index) in pages" :key="`${item}-${index}`">
          <span v-if="item === 'gap'" class="block min-w-[41px] text-center text-[16px] leading-5 text-ink" aria-hidden="true">…</span>

          <span
            v-else-if="item === page"
            class="grid h-[42px] min-w-[41px] place-items-center rounded-lg border border-brand px-4 text-[16px] leading-5 text-brand"
            aria-current="page"
          >{{ item }}</span>

          <a
            v-else
            :href="hrefFor(item)"
            class="grid h-[42px] min-w-[41px] place-items-center rounded-lg px-4 text-[16px] leading-5 text-ink transition-colors hover:text-brand"
            :aria-label="`Страница ${item}`"
            @click="go($event, item)"
          >{{ item }}</a>
        </li>

        <li v-if="page < totalPages">
          <a
            :href="hrefFor(page + 1)"
            class="grid h-[42px] w-[41px] place-items-center rounded-lg text-control transition-colors hover:text-brand"
            aria-label="Следующая страница"
            @click="go($event, page + 1)"
          >
            <IconChevronRight class="h-3 w-1.5" />
          </a>
        </li>
      </ol>
    </nav>
  </div>
</template>
