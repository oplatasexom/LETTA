<script setup lang="ts">
import type { components } from '#shared/types/api'

type Guide = components['schemas']['AssemblyGuide']

const SEARCH_FAILED = 'Не удалось выполнить поиск. Проверьте соединение и попробуйте ещё раз.'

const sku = ref('')
const status = ref<'idle' | 'loading' | 'found' | 'empty' | 'error'>('idle')
const guides = ref<Guide[]>([])
const errorText = ref(SEARCH_FAILED)

async function search() {
  const query = sku.value.trim()
  if (!query) {
    status.value = 'idle'
    return
  }

  status.value = 'loading'
  try {
    const result = await apiGet('/assembly-guides', { query: { sku: query } })
    guides.value = result.items
    status.value = result.items.length ? 'found' : 'empty'
  } catch (error) {
    guides.value = []
    // На 429 и 503 сервер присылает текст для посетителя
    const { status: code, message } = normalizeApiError(error)
    errorText.value = code === 429 || code === 503 ? message : SEARCH_FAILED
    status.value = 'error'
  }
}

watch(sku, () => {
  if (status.value !== 'idle') status.value = 'idle'
})

useSeoMeta({
  title: 'Схемы сборки мебели',
  description:
    'Скачайте инструкцию по сборке мебели LETTA по артикулу модуля. '
    + 'Если бумажная инструкция из комплекта фурнитуры потерялась или испорчена.',
})
</script>

<template>
  <div class="pb-16 lg:pb-[102px]">
    <CatalogBreadcrumbs
      :items="[
        { name: 'Главная', to: '/' },
        { name: 'Схемы сборки' },
      ]"
    />

    <TheContainer>
      <div class="flex flex-col gap-8">
        <div class="flex flex-col gap-2">
          <h1 class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[32px] lg:leading-[38px]">
            Схемы сборки
          </h1>
          <p class="max-w-[1200px] text-[16px] leading-[26px] text-ink-faint">
            Продукция Мебельной компании «LETTA» поставляется в разобранном виде:
            пакеты с деталями мебели и отдельный пакет «Комплект фурнитуры»,
            в котором находится инструкция по сборке мебели. В случае порчи,
            утраты, невозможности прочитать — инструкцию по сборке мебели
            вы можете скачать на этой странице. Для этого необходимо знать
            артикул того модуля, который Вы собираете.
          </p>
        </div>

        <form class="flex max-w-[708px] flex-col gap-2" novalidate @submit.prevent="search">
          <div class="flex gap-2">
            <label
              class="flex h-[50px] min-w-0 flex-1 cursor-text items-center gap-2.5 rounded-sm border bg-white px-4 transition-colors focus-within:ring-1 focus-within:ring-brand"
              :class="status === 'empty' ? 'border-brand' : 'border-control focus-within:border-brand'"
            >
              <IconSearch class="size-5 shrink-0 text-line" />
              <input
                v-model="sku"
                type="search"
                inputmode="numeric"
                placeholder="Введите артикул"
                aria-label="Артикул модуля"
                :aria-invalid="status === 'empty' || undefined"
                aria-describedby="assembly-hint"
                class="w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-ink-faint outline-none placeholder:text-placeholder"
              >
            </label>

            <UiButton type="submit" :loading="status === 'loading'" class="shrink-0 px-6">
              Найти
            </UiButton>
          </div>

          <p id="assembly-hint" class="min-h-4 px-4 text-[12px] leading-4" aria-live="polite">
            <span v-if="status === 'empty'" class="text-brand">
              Артикул не найден, убедитесь что ввели его корректно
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
                <span class="text-[12px] leading-4 text-ink-muted">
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
