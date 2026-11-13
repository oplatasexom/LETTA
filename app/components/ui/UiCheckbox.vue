<script setup lang="ts">
import { useId } from 'vue'

const model = defineModel<boolean>({ default: false })

withDefaults(defineProps<{
  label?: string
  disabled?: boolean
  required?: boolean
  error?: string
}>(), {
  disabled: false,
  required: false,
})

const errorId = `checkbox-error-${useId()}`
</script>

<template>
  <div>
    <label
      class="group flex items-start gap-[11px]"
      :class="disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'"
    >
      <input
        v-model="model"
        type="checkbox"
        :disabled="disabled"
        :required="required || undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        class="peer sr-only"
      >

      <span
        class="grid size-5 shrink-0 place-items-center rounded-[3px] border bg-white transition-colors peer-checked:border-check peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand"
        :class="[error ? 'border-brand' : 'border-divider', disabled ? '' : 'group-hover:border-check']"
      >
        <IconCheck v-show="model" class="size-3 text-check" />
      </span>

      <span class="min-w-0 text-[16px] leading-5 text-ink-strong">
        <slot>{{ label }}</slot>
      </span>
    </label>

    <p v-if="error" :id="errorId" class="mt-1.5 pl-[31px] text-[13px] leading-[18px] text-brand">
      {{ error }}
    </p>
  </div>
</template>
