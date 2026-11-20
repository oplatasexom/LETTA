<script setup lang="ts">
import { useId } from 'vue'
import { vMaska } from 'maska/vue'

const props = withDefaults(defineProps<{
  label: string
  placeholder?: string
  type?: 'text' | 'tel' | 'email'
  autocomplete?: string
  error?: string
  disabled?: boolean
  rounded?: 'xs' | 'sm'
  inputmode?: 'text' | 'tel' | 'email'
  /** Многострочное поле. Высота задаётся числом строк. */
  multiline?: boolean
  rows?: number

  maskOptions?: Record<string, unknown>
}>(), {
  type: 'text',
  rounded: 'sm',
  disabled: false,
  multiline: false,
  rows: 4,
  maskOptions: () => ({}),
})

const model = defineModel<string>({ required: true })

const uid = useId()
const inputId = `field-${uid}`
const errorId = `field-error-${uid}`

const fieldClass = computed(() => [
  'w-full border bg-white px-4 text-[16px] leading-[22px] text-ink outline-none transition-colors placeholder:text-placeholder focus:border-brand focus:ring-1 focus:ring-brand disabled:bg-surface-muted disabled:text-placeholder',
  props.multiline ? 'py-3 resize-y' : 'h-[46px] py-3 md:h-[50px] md:py-3.5',
  props.error ? 'border-brand' : 'border-control',
  props.rounded === 'xs' ? 'rounded-xs' : 'rounded-sm',
])
</script>

<template>
  <div>
    <label :for="inputId" class="sr-only">{{ label }}</label>

    <textarea
      v-if="multiline"
      :id="inputId"
      v-model="model"
      :rows="rows"
      :placeholder="placeholder ?? label"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? errorId : undefined"
      :class="fieldClass"
    />

    <input
      v-else
      :id="inputId"
      v-model="model"
      v-maska="maskOptions"
      :type="type"
      :inputmode="inputmode"
      :placeholder="placeholder ?? label"
      :autocomplete="autocomplete"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? errorId : undefined"
      :class="fieldClass"
    >

    <p v-if="error" :id="errorId" class="mt-1.5 text-[13px] leading-[18px] text-brand">
      {{ error }}
    </p>
  </div>
</template>
