<script setup lang="ts">
import type { LeadType } from '#shared/schemas/lead'
import { PHONE_MASK_OPTIONS } from '#shared/utils/phone'

const props = withDefaults(defineProps<{
  type: LeadType
  layout?: 'inline' | 'stacked'
  productSlug?: string
  rounded?: 'xs' | 'sm'

  extraFields?: ('email' | 'comment')[]
}>(), {
  layout: 'stacked',
  rounded: 'sm',
  extraFields: () => [],
})

const { values, honeypot, fieldErrors, formError, status, submit, reset }
  = useLeadSubmit(props.type, { productSlug: props.productSlug })

const isInline = computed(() => props.layout === 'inline')
const { data: settings } = useApiData('/site-settings')
const demo = computed(() => settings.value?.demoLeads)

const form = ref<HTMLFormElement | null>(null)
const success = ref<HTMLElement | null>(null)

// форма исчезает вместе с кнопкой, поэтому фокус переводим на сообщение: его же прочитает скринридер
async function onSubmit() {
  await submit()
  await nextTick()
  if (status.value === 'success') success.value?.focus()
  else if (status.value === 'error') form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

async function onReset() {
  reset()
  await nextTick()
  form.value?.querySelector<HTMLElement>('input')?.focus()
}
</script>

<template>
  <div>
    <div
      v-if="status === 'success'"
      ref="success"
      class="flex flex-col gap-2 outline-none"
      role="status"
      aria-live="polite"
      tabindex="-1"
    >
      <p class="text-[20px] leading-[28px] font-semibold text-ink">
        {{ demo ? 'Тестовая заявка сохранена' : 'Заявка отправлена' }}
      </p>
      <p class="text-[16px] leading-[24px] text-ink-muted">
        {{ demo ? 'Запись осталась в локальном журнале. Менеджер не получит уведомление.' : 'Мы свяжемся с вами в ближайшее рабочее время.' }}
      </p>
      <button
        type="button"
        class="mt-2 self-start text-[16px] leading-[22px] text-brand underline underline-offset-4 hover:no-underline"
        @click="onReset"
      >
        Отправить ещё одну
      </button>
    </div>

    <form v-else ref="form" novalidate @submit.prevent="onSubmit">
      <p v-if="demo" class="mb-3 text-[14px] leading-5 text-ink-muted">
        Демо. Используйте только вымышленные данные. Заявка сохранится локально.
      </p>
      <div :class="isInline ? 'flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-start' : 'flex flex-col gap-4'">
        <UiInput
          v-model="values.name"
          label="Ваше имя"
          autocomplete="name"
          :rounded="rounded"
          :error="fieldErrors.name"
          :disabled="status === 'submitting'"
          :class="isInline ? 'lg:flex-1' : ''"
        />

        <UiInput
          v-model="values.phone"
          label="Номер телефона"
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          :mask-options="PHONE_MASK_OPTIONS"
          :rounded="rounded"
          :error="fieldErrors.phone"
          :disabled="status === 'submitting'"
          :class="isInline ? 'lg:flex-1' : ''"
        />

        <UiInput
          v-if="extraFields.includes('email')"
          v-model="values.email"
          label="E-mail"
          type="email"
          inputmode="email"
          autocomplete="email"
          :rounded="rounded"
          :error="fieldErrors.email"
          :disabled="status === 'submitting'"
          :class="isInline ? 'lg:flex-1' : ''"
        />

        <UiInput
          v-if="extraFields.includes('comment')"
          v-model="values.comment"
          label="Комментарий"
          multiline
          :rows="4"
          :rounded="rounded"
          :error="fieldErrors.comment"
          :disabled="status === 'submitting'"
        />

        <div class="absolute left-[-9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label>
            Не заполняйте это поле
            <input v-model="honeypot" type="text" tabindex="-1" autocomplete="off">
          </label>
        </div>

        <!-- в строчной форме чекбокс визуально под полями, но в порядке фокуса — перед кнопкой -->
        <UiCheckbox
          v-model="values.consent"
          required
          :error="fieldErrors.consent"
          :disabled="status === 'submitting'"
          :class="isInline ? 'lg:order-last lg:basis-full' : ''"
        >
          <span class="text-[14px] text-ink-muted">
            Даю согласие на
            <NuxtLink to="/privacy" target="_blank" class="underline underline-offset-2 hover:text-ink">обработку персональных данных</NuxtLink>
          </span>
        </UiCheckbox>

        <UiButton
          type="submit"
          :rounded="rounded"
          :loading="status === 'submitting'"
          :block="!isInline"
          :class="isInline ? 'lg:shrink-0' : ''"
        >
          <span>{{ status === 'submitting' ? 'Отправляем' : 'Отправить' }}</span>
          <IconArrowRight v-if="status !== 'submitting'" class="size-[18px]" />
        </UiButton>
      </div>

      <p v-if="formError" class="mt-3 text-[14px] leading-[20px] text-brand" role="alert">
        {{ formError }}
      </p>
    </form>
  </div>
</template>
