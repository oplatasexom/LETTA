<script setup lang="ts">
import type { components } from '#shared/types/api'

type Guide = components['schemas']['AssemblyGuide']

const SEARCH_FAILED = 'Не удалось выполнить поиск. Проверьте соединение и попробуйте ещё раз.'

const sku = ref('')
const status = ref<'idle' | 'loading' | 'found' | 'empty' | 'error'>('idle')
const guides = ref<Guide[]>([])
const errorText = ref(SEARCH_FAILED)

let searchId = 0

async function search() {
  const id = ++searchId
  const query = sku.value.trim()
  if (!query) {
    status.value = 'idle'
    return
  }

  status.value = 'loading'
  try {
    const result = await apiGet('/assembly-guides', { query: { sku: query }, retry: 0 })
    if (id !== searchId) return
    guides.value = result.items
    status.value = result.items.length ? 'found' : 'empty'
  } catch (error) {
    if (id !== searchId) return
    guides.value = []
    // На 429 и 503 сервер присылает текст для посетителя
    const { status: code, message } = normalizeApiError(error)
    errorText.value = code === 429 || code === 503 ? message : SEARCH_FAILED
    status.value = 'error'
  }
}

watch(sku, () => {
  searchId++
  status.value = 'idle'
  guides.value = []
}, { flush: 'sync' })

useSeoMeta({
  title: 'Схемы сборки мебели',
  description:
    'Скачайте инструкцию по сборке мебели LETTA по артикулу модуля. '
    + 'Если бумажная инструкция из комплекта фурнитуры потерялась или испорчена.',
})
</script>

<template>
  <div class="pb-[72px] lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'Схемы сборки' },
      ]"
    />

    <TheContainer>
      <div class="flex flex-col gap-8 lg:pt-4">
        <div class="flex flex-col gap-4 lg:gap-2">
          <h1 class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]">
            Схемы сборки
          </h1>
          <p class="max-w-[1200px] text-[16px] leading-6 text-ink-faint lg:leading-[26px]">
            Продукция Мебельной компании «LETTA» поставляется в разобранном виде:
            пакеты с деталями мебели и отдельный пакет «Комплект фурнитуры»,
            в котором находится инструкция по сборке мебели. В случае порчи,
            утраты, невозможности прочитать — инструкцию по сборке мебели
            вы можете скачать на этой странице. Для этого необходимо знать
            артикул того модуля, который Вы собираете.
          </p>
        </div>

        <form class="max-w-[708px]" novalidate @submit.prevent="search">
          <div class="flex flex-col gap-4 sm:flex-row sm:gap-2">
            <label
              class="flex h-[50px] min-w-0 cursor-text items-center gap-2.5 rounded-sm border bg-white px-4 transition-colors focus-within:ring-1 focus-within:ring-brand sm:flex-1"
              :class="status === 'empty' ? 'border-brand' : 'border-control focus-within:border-brand'"
            >
              <IconSearch class="size-5 shrink-0 text-line" />
              <input
                v-model="sku"
                type="search"
                maxlength="40"
                placeholder="Введите артикул"
                aria-label="Артикул модуля"
                :aria-invalid="status === 'empty' || undefined"
                aria-describedby="assembly-hint"
                class="w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-ink-faint outline-none placeholder:text-placeholder"
              >
            </label>

            <UiButton type="submit" :loading="status === 'loading'" class="min-h-[50px] shrink-0 px-6">
              Найти
            </UiButton>
          </div>

          <p id="assembly-hint" class="px-4 text-[12px] leading-4 not-empty:mt-2" aria-live="polite">
            <span v-if="status === 'empty'" class="text-brand">
              Артикул не найден. Проверьте номер на упаковке.
            </span>
            <span v-else-if="status === 'error'" class="text-brand">
              {{ errorText }}
            </span>
            <span v-else-if="status === 'found'" class="text-ink-muted">
              Найдено схем: {{ guides.length }}
            </span>
          </p>
        </form>

        <ul v-if="status === 'found'" class="flex flex-wrap gap-6">
          <li v-for="guide in guides" :key="guide.sku + guide.url">

            <a
              :href="guide.url"
              :download="`LETTA-${guide.sku}.pdf`"
              class="flex w-[261px] flex-col items-center gap-6 rounded-[3px] border border-brand/25 px-8 py-10 text-center transition-colors hover:border-brand"
            >
              <IconFile class="size-16 text-brand" />

              <span class="flex flex-col gap-1">
                <span class="flex items-center justify-center gap-2 text-[14px] leading-4 text-ink-faint">
                  <IconDownload class="size-4 shrink-0" />
                  Скачать схему сборки
                </span>
                <span class="text-[12px] leading-4 wrap-anywhere text-ink-muted">
                  Арт. {{ guide.sku }}
                </span>
              </span>
            </a>
          </li>
        </ul>
      </div>
    </TheContainer>
  </div>
</template>
