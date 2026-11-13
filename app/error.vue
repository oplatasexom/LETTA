<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => props.error.statusCode === 404)

useSeoMeta({
  title: () => (notFound.value ? 'Страница не найдена' : 'Не получилось открыть страницу'),
})
</script>

<template>
  <NuxtLayout>
    <TheContainer class="py-16 text-center lg:py-[120px]">
      <p class="text-[72px] leading-none font-semibold text-brand lg:text-[120px]">
        {{ error.statusCode }}
      </p>

      <h1 class="mt-6 text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]">
        {{ notFound ? 'Такой страницы нет' : 'Не получилось открыть страницу' }}
      </h1>

      <p class="mx-auto mt-4 max-w-[560px] text-[16px] leading-[26px] text-ink-muted lg:text-[18px] lg:leading-[28px]">
        {{ notFound
          ? 'Возможно, адрес изменился или страницу удалили. Вся мебель LETTA — в каталоге.'
          : 'Попробуйте обновить страницу через минуту. Если не помогло — позвоните нам.' }}
      </p>

      <!-- обычные ссылки, а не NuxtLink, полная загрузка заодно сбрасывает состояние ошибки -->
      <div class="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <UiButton href="/catalog">
          Перейти в каталог
          <IconArrowRight class="size-[18px]" />
        </UiButton>
        <UiButton href="/" variant="secondary">
          На главную
        </UiButton>
      </div>
    </TheContainer>
  </NuxtLayout>
</template>
