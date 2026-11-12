<script setup lang="ts">

import type { LeadType } from '#shared/schemas/lead'
import type { ModalName } from '~/composables/useModal'

const modal = useModal()

const CONTENT: Record<Exclude<ModalName, never>, { title: string, subtitle: string, type: LeadType }> = {
  'dealer': {
    title: 'Стать дилером',
    subtitle: 'Оставьте заявку, мы свяжемся с Вами для обсуждения деталей сотрудничества',
    type: 'dealer',
  },
  'price-list': {
    title: 'Получить оптовый прайс-лист',
    subtitle: 'Оставьте контакты — пришлём актуальный прайс и условия для партнёров',
    type: 'price_list',
  },
}

const current = computed(() => (modal.active.value ? CONTENT[modal.active.value] : null))

const subtitle = computed(() => {
  const name = modal.payload.value.productName
  return name && modal.active.value === 'price-list'
    ? `Пришлём актуальный прайс и условия для партнёров. Товар: ${name}`
    : current.value?.subtitle
})
</script>

<template>
  <UiModal :open="Boolean(current)" @close="modal.close()">
    <template #default="{ titleId }">
      <div v-if="current" class="flex flex-col gap-8">
        <div class="flex flex-col gap-4">
          <h2 :id="titleId" class="text-[24px] leading-[32px] font-semibold text-ink sm:text-[28px] sm:leading-[36px]">
            {{ current.title }}
          </h2>
          <p class="text-[16px] leading-[24px] text-ink">
            {{ subtitle }}
          </p>
        </div>

        <LeadForm
          :key="current.type"
          :type="current.type"
          :product-slug="modal.payload.value.productSlug"
          layout="stacked"
          rounded="xs"
        />
      </div>
    </template>
  </UiModal>
</template>
