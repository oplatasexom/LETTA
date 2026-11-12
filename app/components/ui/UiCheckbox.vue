<script setup lang="ts">

const model = defineModel<boolean>({ default: false })

withDefaults(defineProps<{
  label: string
  disabled?: boolean
}>(), {
  disabled: false,
})
</script>

<template>
  <label
    class="group flex items-center gap-[11px]"
    :class="disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'"
  >
    <input
      v-model="model"
      type="checkbox"
      :disabled="disabled"
      class="peer sr-only"
    >

    <span
      class="grid size-5 shrink-0 place-items-center rounded-[3px] border border-divider bg-white transition-colors peer-checked:border-check peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand"
      :class="disabled ? '' : 'group-hover:border-check'"
    >
      <IconCheck v-show="model" class="size-3 text-check" />
    </span>

    <span class="min-w-0 text-[16px] leading-5 text-ink-strong">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>
