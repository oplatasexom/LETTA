<script setup lang="ts">

defineProps<{
  items: { year: string, text: string }[]
}>()
</script>

<template>
  <ol class="flex flex-col gap-8 lg:flex-row lg:flex-wrap lg:gap-x-[50px] lg:gap-y-12">
    <li
      v-for="(item, index) in items"
      :key="`${item.year}-${index}`"
      class="relative flex gap-5 lg:w-[200px] lg:flex-col lg:gap-1"
    >

      <span
        class="w-px shrink-0 bg-line lg:h-px lg:w-full"
        aria-hidden="true"
      />

      <span class="flex min-w-0 flex-col gap-1 lg:contents">
        <span class="text-[32px] leading-10 font-light text-ink lg:text-[42px] lg:leading-[52px]">
          {{ item.year }}
        </span>
        <span class="text-[16px] leading-6 text-placeholder">
          {{ item.text }}
        </span>
      </span>
    </li>
  </ol>
</template>
