<script setup lang="ts">
withDefaults(defineProps<{ label?: string }>(), {
  label: 'Загрузка',
})
</script>

<template>
  <span class="inline-flex items-center justify-center" role="status">
    <svg class="size-[1.125em] animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.5" class="opacity-25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
    </svg>
    <span class="sr-only">{{ label }}</span>
  </span>
</template>
