<script setup lang="ts">
import { formatDateRu } from '#shared/utils/date'
import { PRIVACY_POLICY_VERSION } from '#shared/utils/privacy'

useSeoMeta({
  title: 'Политика обработки персональных данных',
  description: 'Условия обработки персональных данных пользователей сайта LETTA.',
})
</script>

<template>
  <TheContainer class="pt-12 pb-16 lg:pt-20 lg:pb-[102px]">
    <h1 class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]">
      Политика обработки персональных данных
    </h1>

    <p class="mt-3 text-[14px] leading-5 text-placeholder">
      Редакция от {{ formatDateRu(PRIVACY_POLICY_VERSION) }}
    </p>

    <div class="mt-8 max-w-[754px] text-[16px] leading-[26px] text-ink-muted lg:text-[18px] lg:leading-[28px]">
      <p class="rounded-sm border border-line bg-surface-muted p-4 text-ink">
        Текст политики готовится. Разместите здесь документ, согласованный
        с юристом: он должен соответствовать 152-ФЗ «О персональных данных»
        и перечислять цели обработки, состав данных, сроки хранения
        и порядок отзыва согласия.
      </p>

      <p class="mt-6">
        Через формы на сайте мы собираем имя и номер телефона — они нужны
        только для того, чтобы связаться с вами по оставленной заявке.
        По вопросам обработки данных пишите на
        <a href="mailto:info@letta.ru" class="text-brand underline underline-offset-2">info@letta.ru</a>.
      </p>
    </div>
  </TheContainer>
</template>
