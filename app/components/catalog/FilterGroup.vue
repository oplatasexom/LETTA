<script setup lang="ts">

defineProps<{
  title: string
  last?: boolean
}>()
</script>

<template>
  <fieldset class="min-w-0 border-0 p-0">
    <legend class="mb-4 text-[18px] leading-[22px] font-semibold text-ink">
      {{ title }}
    </legend>

    <slot />

    <div v-if="!last" class="mt-6 h-px bg-divider" />
  </fieldset>
</template>
