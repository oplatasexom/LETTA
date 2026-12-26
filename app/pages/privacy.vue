<script setup lang="ts">
import { formatDateRu } from '#shared/utils/date'
import { PRIVACY_POLICY_VERSION } from '#shared/utils/privacy'

const { data: settings } = await useApiData('/site-settings')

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
        Демонстрационная версия. Используйте только тестовые данные.
        Окончательная редакция политики пока не опубликована.
      </p>

      <p class="mt-6">
        Форма запрашивает имя и телефон для ответа на обращение. В некоторых формах
        также можно указать электронную почту и комментарий. При запросе прайса
        из карточки к заявке добавляются сведения о товаре.
      </p>
      <p class="mt-6">
        Сервер записывает заявку, время согласия, версию документа и доступные
        сведения об источнике перехода, включая адрес страницы, метки кампании и IP.
        В зависимости от настроек уведомления могут поступать менеджерам по почте и в Telegram.
      </p>
      <p v-if="settings?.email" class="mt-6">
        По вопросам обработки данных пишите на
        <a :href="`mailto:${settings.email}`" class="text-brand underline underline-offset-2">{{ settings.email }}</a>.
      </p>
    </div>
  </TheContainer>
</template>
