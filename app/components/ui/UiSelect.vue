<script setup lang="ts">

const model = defineModel<string | number>({ required: true })

defineProps<{
  options: readonly { value: string | number, label: string }[]
  label: string
}>()
</script>

<template>
  <div class="relative">
    <select
      v-model="model"
      :aria-label="label"
      class="h-10 w-full cursor-pointer appearance-none rounded-sm border border-divider bg-white py-2.5 pr-11 pl-4 text-[16px] leading-5 text-ink transition-colors hover:border-ink-muted"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>

    <IconChevronDown
      class="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-icon-muted"
    />
  </div>
</template>
