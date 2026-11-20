<script setup lang="ts">
import type { components } from '#shared/types/api'

const props = defineProps<{ items: components['schemas']['FaqItem'][] }>()

const answered = computed(() => props.items.flatMap(item =>
  item.answer ? [{ question: item.question, answer: item.answer }] : [],
))

if (import.meta.server && answered.value.length) {
  useSchemaOrg([
    defineWebPage({ '@type': 'FAQPage' }),
    ...answered.value.map(item => defineQuestion({ name: item.question, acceptedAnswer: item.answer })),
  ])
}

const open = ref<string | null>(null)
</script>

<template>
  <ul class="flex min-w-0 flex-1 flex-col gap-3">
    <li v-for="item in items" :key="item.id">
      <details
        class="group rounded-sm bg-surface-muted"
        :open="open === item.id"
        @toggle="open = ($event.target as HTMLDetailsElement).open ? item.id : null"
      >
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-6 rounded-sm px-6 py-5 text-[18px] leading-[24px] font-semibold text-ink marker:content-none lg:px-8 lg:py-6 lg:text-[20px] lg:leading-[28px]"
        >
          {{ item.question }}
          <IconChevronDown
            class="size-6 shrink-0 text-ink transition-transform duration-200 group-open:-rotate-180 group-open:text-brand motion-reduce:transition-none"
          />
        </summary>

        <p v-if="item.answer" class="-mt-1 px-6 pb-5 text-[16px] leading-[26px] text-ink-muted lg:-mt-2 lg:px-8 lg:pb-6">
          {{ item.answer }}
        </p>
        <p v-else class="-mt-1 px-6 pb-5 text-[16px] leading-[26px] text-placeholder lg:-mt-2 lg:px-8 lg:pb-6">
          Ответ готовится.
        </p>
      </details>
    </li>
  </ul>
</template>
